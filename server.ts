import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FREE_VIDEO_SECONDS = 5;
const UNITS_PER_EXTRA_SECOND = 2;

function calculateVideoCost(durationSeconds: number): number {
  if (durationSeconds <= FREE_VIDEO_SECONDS) return 0;
  return (durationSeconds - FREE_VIDEO_SECONDS) * UNITS_PER_EXTRA_SECOND;
}

function getSharedGenBaseUrl(): string {
  const raw = (
    process.env.SHARED_GEN_URL ||
    process.env.FLUX_AI_URL ||
    'https://flux-ai-studio.onrender.com'
  ).trim();
  return raw.replace(/\/+$/, '');
}

async function callSharedGenServer<T>(
  endpointPath: string,
  payload: Record<string, unknown>,
  timeoutMs = 180_000
): Promise<T> {
  const baseUrl = getSharedGenBaseUrl();
  const normalizedPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  const targetUrl = `${baseUrl}${normalizedPath}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const apiKey = (process.env.SHARED_GEN_API_KEY || '').trim();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'marsam-studio-client',
    };
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
      headers['x-api-key'] = apiKey;
    }

    const res = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      throw new Error(
        `استجابة غير متوقعة من السيرفر المشترك (${res.status}) على ${targetUrl}: ${text.slice(0, 240)}`
      );
    }

    if (!res.ok) {
      const serverMsg =
        (typeof parsed.error === 'object' &&
          parsed.error !== null &&
          typeof (parsed.error as { message?: unknown }).message === 'string' &&
          (parsed.error as { message: string }).message) ||
        (typeof parsed.error === 'string' && parsed.error) ||
        (typeof parsed.message === 'string' && parsed.message) ||
        `فشل الطلب من السيرفر المشترك (${res.status}) على ${normalizedPath}.`;
      throw new Error(serverMsg);
    }

    return parsed as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(
        'انتهت مهلة الانتظار أثناء الاتصال بالسيرفر المشترك (قد يكون قيد الاستيقاظ على Render، أعد المحاولة بعد قليل).'
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

function formatSharedError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = raw.match(/\b(400|401|403|404|408|422|429|500|502|503|504)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 502;
  return {
    status: status >= 400 && status < 600 ? status : 502,
    message: raw || 'تعذر إتمام الطلب عبر السيرفر المشترك.',
  };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '80mb' }));

  // 1. Enhance Prompt (via Shared Server only)
  app.post('/api/prompt/enhance', async (req: Request, res: Response) => {
    try {
      const { prompt, target } = req.body as {
        prompt?: string;
        target?: 'image' | 'video' | 'edit';
      };
      if (!prompt || !prompt.trim()) {
        res.status(400).json({ error: 'يرجى كتابة وصف أولي لتحسينه.' });
        return;
      }

      const sharedData = await callSharedGenServer<{
        enhancedPrompt?: string;
        prompt?: string;
        text?: string;
      }>('/api/prompt/enhance', {
        prompt: prompt.trim(),
        target: target || 'image',
      });

      const out =
        sharedData.enhancedPrompt ||
        sharedData.prompt ||
        sharedData.text ||
        prompt.trim();

      res.json({ enhancedPrompt: String(out).trim() });
    } catch (err) {
      const formatted = formatSharedError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Text-to-Image Generation (via Shared Server only)
  app.post('/api/image/generate', async (req: Request, res: Response) => {
    try {
      const {
        prompt,
        aspectRatio = '16:9',
        quality = 'standard',
        stylePrompt = '',
      } = req.body as {
        prompt?: string;
        aspectRatio?: string;
        quality?: 'standard' | '1K' | '2K' | '4K';
        stylePrompt?: string;
      };

      if (!prompt || !prompt.trim()) {
        res.status(400).json({ error: 'يرجى كتابة وصف الصورة المطلوبة.' });
        return;
      }

      const sharedData = await callSharedGenServer<{
        imageUrl?: string;
        url?: string;
        image?: string;
        mimeType?: string;
        note?: string;
        modelUsed?: string;
      }>('/api/image/generate', {
        prompt: prompt.trim(),
        aspectRatio,
        quality,
        stylePrompt,
      });

      const resolvedUrl =
        sharedData.imageUrl || sharedData.url || sharedData.image || '';

      if (!resolvedUrl) {
        res.status(502).json({
          error:
            sharedData.note ||
            'لم يُرجع السيرفر المشترك رابط أو بيانات صورة صالحة.',
        });
        return;
      }

      res.json({
        imageUrl: resolvedUrl,
        mimeType: sharedData.mimeType || 'image/png',
        note: sharedData.note || '',
        modelUsed: sharedData.modelUsed || 'shared-flux-ai-studio',
        aspectRatio,
        quality,
      });
    } catch (err) {
      const formatted = formatSharedError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Image Editing / Upscale (via Shared Server only)
  app.post('/api/image/edit', async (req: Request, res: Response) => {
    try {
      const {
        imageBase64,
        mimeType: providedMime,
        prompt = '',
        maskBase64,
        quality = 'standard',
        mode = 'edit',
      } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        prompt?: string;
        maskBase64?: string;
        quality?: 'standard' | '1K' | '2K' | '4K';
        mode?: 'edit' | 'upscale';
      };

      if (!imageBase64) {
        res.status(400).json({ error: 'يرجى رفع صورة أو اختيارها من المعرض أولاً.' });
        return;
      }

      if (mode !== 'upscale' && !prompt.trim()) {
        res.status(400).json({ error: 'يرجى كتابة تعليمات التعديل المطلوبة.' });
        return;
      }

      const sharedData = await callSharedGenServer<{
        imageUrl?: string;
        url?: string;
        image?: string;
        mimeType?: string;
        note?: string;
        modelUsed?: string;
      }>('/api/image/edit', {
        imageBase64,
        mimeType: providedMime,
        prompt: prompt.trim(),
        maskBase64,
        quality,
        mode,
      });

      const resolvedUrl =
        sharedData.imageUrl || sharedData.url || sharedData.image || '';

      if (!resolvedUrl) {
        res.status(502).json({
          error:
            sharedData.note ||
            'لم يُرجع السيرفر المشترك صورة معدّلة صالحة.',
        });
        return;
      }

      res.json({
        imageUrl: resolvedUrl,
        mimeType: sharedData.mimeType || 'image/png',
        note: sharedData.note || '',
        modelUsed: sharedData.modelUsed || 'shared-flux-ai-studio',
      });
    } catch (err) {
      const formatted = formatSharedError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Text-to-Video & Image-to-Video Generation (via Shared Server only)
  app.post('/api/video/generate', async (req: Request, res: Response) => {
    try {
      const {
        mode = 'text-to-video',
        prompt,
        startImageBase64,
        startImageMimeType,
        endImageBase64,
        endImageMimeType,
        aspectRatio = '16:9',
        durationSeconds = 5,
        resolution = '720p',
      } = req.body as {
        mode?: 'text-to-video' | 'image-to-video';
        prompt?: string;
        startImageBase64?: string;
        startImageMimeType?: string;
        endImageBase64?: string;
        endImageMimeType?: string;
        aspectRatio?: '16:9' | '9:16';
        durationSeconds?: number;
        resolution?: '360p' | '720p' | '1080p';
      };

      const hasBothFrames = Boolean(startImageBase64 && endImageBase64);
      const maxDuration = hasBothFrames ? 10 : 15;
      const clampedDuration = Math.max(
        3,
        Math.min(maxDuration, Math.round(Number(durationSeconds) || 5))
      );

      if (mode === 'text-to-video' && (!prompt || !prompt.trim())) {
        res.status(400).json({ error: 'يرجى كتابة وصف مشهد الفيديو المطلوب.' });
        return;
      }
      if (mode === 'image-to-video' && !startImageBase64) {
        res.status(400).json({ error: 'يرجى رفع صورة البداية أو اختيارها من المعرض.' });
        return;
      }

      const sharedData = await callSharedGenServer<{
        videoDataUrl?: string;
        videoUrl?: string;
        url?: string;
        mimeType?: string;
        interactionId?: string;
        durationSeconds?: number;
        error?: string;
      }>('/api/video/generate', {
        mode,
        prompt: (prompt || '').trim(),
        startImageBase64,
        startImageMimeType,
        endImageBase64,
        endImageMimeType,
        aspectRatio,
        durationSeconds: clampedDuration,
        resolution,
      });

      const resolvedVideo =
        sharedData.videoDataUrl || sharedData.videoUrl || sharedData.url || '';

      if (!resolvedVideo) {
        res.status(502).json({
          error:
            sharedData.error ||
            'لم يُرجع السيرفر المشترك فيديو صالحاً.',
        });
        return;
      }

      res.json({
        videoDataUrl: resolvedVideo,
        mimeType: sharedData.mimeType || 'video/mp4',
        interactionId: sharedData.interactionId,
        durationSeconds: sharedData.durationSeconds || clampedDuration,
        aspectRatio,
        resolution,
        costUnits: calculateVideoCost(clampedDuration),
      });
    } catch (err) {
      const formatted = formatSharedError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. Video Editing & Video Extension (via Shared Server only)
  app.post('/api/video/edit', async (req: Request, res: Response) => {
    try {
      const {
        action = 'edit',
        prompt,
        previousInteractionId,
        videoBase64,
        videoMimeType = 'video/mp4',
        referenceImageBase64,
        referenceImageMimeType,
        durationSeconds = 5,
      } = req.body as {
        action?: 'edit' | 'extend';
        prompt?: string;
        previousInteractionId?: string;
        videoBase64?: string;
        videoMimeType?: string;
        referenceImageBase64?: string;
        referenceImageMimeType?: string;
        durationSeconds?: number;
      };

      if (!prompt || !prompt.trim()) {
        res.status(400).json({
          error:
            action === 'extend'
              ? 'يرجى وصف كيف تريد استمرار المشهد في التمديد.'
              : 'يرجى كتابة تعليمات تعديل الفيديو.',
        });
        return;
      }

      if (!previousInteractionId && !videoBase64) {
        res.status(400).json({ error: 'يرجى اختيار فيديو مولّد مسبقاً أو رفع ملف فيديو.' });
        return;
      }

      const clampedExtendDuration = Math.max(
        3,
        Math.min(10, Math.round(Number(durationSeconds) || 5))
      );

      const sharedData = await callSharedGenServer<{
        videoDataUrl?: string;
        videoUrl?: string;
        url?: string;
        mimeType?: string;
        interactionId?: string;
        durationSeconds?: number;
        error?: string;
      }>('/api/video/edit', {
        action,
        prompt: prompt.trim(),
        previousInteractionId,
        videoBase64,
        videoMimeType,
        referenceImageBase64,
        referenceImageMimeType,
        durationSeconds: clampedExtendDuration,
      });

      const resolvedVideo =
        sharedData.videoDataUrl || sharedData.videoUrl || sharedData.url || '';

      if (!resolvedVideo) {
        res.status(502).json({
          error:
            sharedData.error ||
            'لم يُرجع السيرفر المشترك فيديو معدّلاً أو ممدداً صالحاً.',
        });
        return;
      }

      res.json({
        videoDataUrl: resolvedVideo,
        mimeType: sharedData.mimeType || 'video/mp4',
        interactionId: sharedData.interactionId,
        durationSeconds:
          action === 'extend'
            ? sharedData.durationSeconds || clampedExtendDuration
            : undefined,
        costUnits:
          action === 'extend' ? calculateVideoCost(clampedExtendDuration) : 0,
      });
    } catch (err) {
      const formatted = formatSharedError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      ok: true,
      mode: 'shared-only',
      sharedGenUrl: getSharedGenBaseUrl(),
    });
  });

  // 6. Download complete valid ZIP archive of all project source files
  const sendSourceZip = (_req: Request, res: Response) => {
    try {
      const zipBuffer = buildProjectSourceZip(__dirname);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="marsam-studio-source.zip"'
      );
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(zipBuffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إنشاء الملف المضغوط.';
      res.status(500).json({ error: msg });
    }
  };
  app.get('/api/download-source', sendSourceZip);
  app.get('/marsam-studio-source.zip', sendSourceZip);

  // Serve Vite dev middleware in dev, or production static build on Cloud Run / start
  const distPath = path.resolve(__dirname, 'dist');
  const hasDistBuild = fs.existsSync(path.join(distPath, 'index.html'));
  const isDevScript = process.env.npm_lifecycle_event === 'dev';
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (!isDevScript && hasDistBuild);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Marsam Studio server running on http://0.0.0.0:${PORT} (mode=${isProd ? 'production' : 'development'}, shared=${getSharedGenBaseUrl()})`
    );
  });
}

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildProjectSourceZip(rootDir: string): Buffer {
  const excludedDirs = new Set(['node_modules', 'dist', '.git', '.aistudio', 'public']);
  const excludedFiles = new Set(['.env', 'bun.lock', 'marsam-studio-source.zip']);

  const entries: Array<{ name: string; data: Buffer }> = [];

  const walk = (currentDir: string) => {
    const items = fs.readdirSync(currentDir, { withFileTypes: true });
    items.sort((a, b) => a.name.localeCompare(b.name));
    for (const item of items) {
      if (item.isDirectory()) {
        if (excludedDirs.has(item.name)) continue;
        walk(path.join(currentDir, item.name));
      } else if (item.isFile()) {
        if (excludedFiles.has(item.name) || item.name.endsWith('.zip')) continue;
        const fullPath = path.join(currentDir, item.name);
        const rel = path.relative(rootDir, fullPath).split(path.sep).join('/');
        entries.push({
          name: `marsam-studio/${rel}`,
          data: fs.readFileSync(fullPath),
        });
      }
    }
  };

  walk(rootDir);

  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const uncompressed = entry.data;
    const isPreCompressed = /\.(jpg|jpeg|png|webp|ico|mp4|webm)$/i.test(entry.name);
    const compressed = isPreCompressed ? uncompressed : zlib.deflateRawSync(uncompressed);
    const method = isPreCompressed ? 0 : 8;
    const checksum = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});