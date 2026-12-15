import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpCircle,
  Brush,
  Download,
  Eraser,
  Film,
  FlipHorizontal2,
  Loader2,
  RotateCcw,
  RotateCw,
  Sliders,
  Upload,
  Wand2,
} from 'lucide-react';
import { SHOWCASE_ASSETS } from '../lib/showcase';
import { fileToDataUrl, imageUrlToBase64 } from '../lib/storage';
import {
  DEFAULT_IMAGE_ADJUSTMENTS,
  ImageAdjustments,
  ImageQuality,
  MediaAsset,
} from '../lib/types';

interface ImageEditorPanelProps {
  initialAsset: MediaAsset | null;
  availableImages: MediaAsset[];
  onAssetCreated: (asset: MediaAsset) => void;
  onSendToVideo: (asset: MediaAsset) => void;
}

type EditorMode = 'ai-edit' | 'adjust';

export const ImageEditorPanel: React.FC<ImageEditorPanelProps> = ({
  initialAsset,
  availableImages,
  onAssetCreated,
  onSendToVideo,
}) => {
  const [editorMode, setEditorMode] = useState<EditorMode>('ai-edit');
  const [sourceUrl, setSourceUrl] = useState<string>(
    initialAsset?.url || SHOWCASE_ASSETS[0].url
  );
  const [sourceMime, setSourceMime] = useState<string>(
    initialAsset?.mimeType || 'image/jpeg'
  );
  const [editedUrl, setEditedUrl] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);

  // AI edit state
  const [editPrompt, setEditPrompt] = useState('');
  const [quality, setQuality] = useState<ImageQuality>('standard');
  const [maskEnabled, setMaskEnabled] = useState(false);
  const [brushSize, setBrushSize] = useState(32);
  const [hasMaskStrokes, setHasMaskStrokes] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingLabel, setProcessingLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Direct canvas adjustments
  const [adj, setAdj] = useState<ImageAdjustments>(DEFAULT_IMAGE_ADJUSTMENTS);

  // Mask drawing canvas refs
  const imgRef = useRef<HTMLImageElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    if (initialAsset && initialAsset.kind === 'image') {
      setSourceUrl(initialAsset.url);
      setSourceMime(initialAsset.mimeType || 'image/png');
      setEditedUrl(null);
      setShowOriginal(false);
      setAdj(DEFAULT_IMAGE_ADJUSTMENTS);
      clearMask();
    }
  }, [initialAsset]);

  const activeDisplayUrl = showOriginal ? sourceUrl : editedUrl || sourceUrl;

  const syncMaskCanvasSize = () => {
    const img = imgRef.current;
    const canvas = maskCanvasRef.current;
    if (!img || !canvas) return;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      if (canvas.width !== img.naturalWidth || canvas.height !== img.naturalHeight) {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
      }
    }
  };

  const clearMask = () => {
    const canvas = maskCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasMaskStrokes(false);
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = maskCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      scale: (scaleX + scaleY) / 2,
    };
  };

  const drawBrushDot = (x: number, y: number, scale: number) => {
    const canvas = maskCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = 'rgba(229, 169, 59, 0.72)';
    ctx.beginPath();
    ctx.arc(x, y, (brushSize * scale) / 2, 0, Math.PI * 2);
    ctx.fill();
    setHasMaskStrokes(true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!maskEnabled || editorMode !== 'ai-edit') return;
    syncMaskCanvasSize();
    isDrawingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    if (pt) drawBrushDot(pt.x, pt.y, pt.scale);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !maskEnabled) return;
    const pt = getCanvasPoint(e);
    if (pt) drawBrushDot(pt.x, pt.y, pt.scale);
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const buildBinaryMaskBase64 = (): string | undefined => {
    if (!maskEnabled || !hasMaskStrokes || !maskCanvasRef.current) return undefined;
    const src = maskCanvasRef.current;
    const out = document.createElement('canvas');
    out.width = src.width;
    out.height = src.height;
    const outCtx = out.getContext('2d');
    const srcCtx = src.getContext('2d');
    if (!outCtx || !srcCtx) return undefined;

    // Fill black (preserve)
    outCtx.fillStyle = '#000000';
    outCtx.fillRect(0, 0, out.width, out.height);

    const srcData = srcCtx.getImageData(0, 0, src.width, src.height);
    const outData = outCtx.getImageData(0, 0, out.width, out.height);
    for (let i = 0; i < srcData.data.length; i += 4) {
      if (srcData.data[i + 3] > 20) {
        outData.data[i] = 255;
        outData.data[i + 1] = 255;
        outData.data[i + 2] = 255;
        outData.data[i + 3] = 255;
      }
    }
    outCtx.putImageData(outData, 0, 0);
    return out.toDataURL('image/png');
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      setSourceUrl(dataUrl);
      setSourceMime(file.type || 'image/png');
      setEditedUrl(null);
      setShowOriginal(false);
      setAdj(DEFAULT_IMAGE_ADJUSTMENTS);
      clearMask();
      setError(null);
    } catch {
      setError('تعذر قراءة ملف الصورة المحدد.');
    }
  };

  const handleAiEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPrompt.trim() || isProcessing) return;

    setIsProcessing(true);
    setProcessingLabel(
      maskEnabled && hasMaskStrokes
        ? 'جارٍ تعديل المنطقة المحددة بالذكاء الاصطناعي...'
        : 'جارٍ تطبيق التعديل بالذكاء الاصطناعي...'
    );
    setError(null);

    try {
      const baseImage = await imageUrlToBase64(editedUrl || sourceUrl);
      const maskBase64 = buildBinaryMaskBase64();

      const res = await fetch('/api/image/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: baseImage.dataUrl,
          mimeType: baseImage.mimeType || sourceMime,
          prompt: editPrompt.trim(),
          maskBase64,
          quality,
          mode: 'edit',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تنفيذ التعديل.');

      setEditedUrl(data.imageUrl);
      setShowOriginal(false);
      clearMask();

      const newAsset: MediaAsset = {
        id: `edit_${Date.now()}`,
        kind: 'image',
        url: data.imageUrl,
        mimeType: data.mimeType || 'image/png',
        prompt: editPrompt.trim(),
        sourceMode: 'image-edit',
        createdAt: Date.now(),
        quality: quality === 'standard' ? 'معدّلة' : quality,
      };
      onAssetCreated(newAsset);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء تعديل الصورة.');
    } finally {
      setIsProcessing(false);
      setProcessingLabel('');
    }
  };

  const handleUpscale = async (targetSize: '2K' | '4K') => {
    if (isProcessing) return;
    setIsProcessing(true);
    setProcessingLabel(`جارٍ رفع دقة الصورة إلى ${targetSize}...`);
    setError(null);
    try {
      const baseImage = await imageUrlToBase64(editedUrl || sourceUrl);
      const res = await fetch('/api/image/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: baseImage.dataUrl,
          mimeType: baseImage.mimeType || sourceMime,
          quality: targetSize,
          mode: 'upscale',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر رفع دقة الصورة.');

      setEditedUrl(data.imageUrl);
      setShowOriginal(false);
      onAssetCreated({
        id: `upscale_${Date.now()}`,
        kind: 'image',
        url: data.imageUrl,
        mimeType: data.mimeType || 'image/png',
        prompt: `رفع دقة الصورة إلى ${targetSize}`,
        sourceMode: 'image-edit',
        createdAt: Date.now(),
        quality: targetSize,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر رفع دقة الصورة.');
    } finally {
      setIsProcessing(false);
      setProcessingLabel('');
    }
  };

  const buildFilterCss = (a: ImageAdjustments) => {
    return `brightness(${a.brightness}%) contrast(${a.contrast}%) saturate(${a.saturation}%) sepia(${a.warmth}%) blur(${a.blur}px)`;
  };

  const handleApplyStudioAdjustments = async () => {
    const imgEl = imgRef.current;
    if (!imgEl) return;

    const canvas = document.createElement('canvas');
    const rad = (adj.rotation * Math.PI) / 180;
    const swapDims = Math.abs(adj.rotation % 180) === 90;
    const w = imgEl.naturalWidth || 1024;
    const h = imgEl.naturalHeight || 1024;
    canvas.width = swapDims ? h : w;
    canvas.height = swapDims ? w : h;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.filter = buildFilterCss(adj);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(rad);
    ctx.scale(adj.flipX ? -1 : 1, 1);
    ctx.drawImage(imgEl, -w / 2, -h / 2, w, h);

    const bakedUrl = canvas.toDataURL('image/png');
    setEditedUrl(bakedUrl);
    setAdj(DEFAULT_IMAGE_ADJUSTMENTS);
    setShowOriginal(false);

    onAssetCreated({
      id: `adj_${Date.now()}`,
      kind: 'image',
      url: bakedUrl,
      mimeType: 'image/png',
      prompt: 'تعديل لوني وضوئي من استوديو التحرير',
      sourceMode: 'image-edit',
      createdAt: Date.now(),
      quality: 'تعديل استوديو',
    });
  };

  const handleDownloadCurrent = () => {
    const link = document.createElement('a');
    link.href = activeDisplayUrl;
    link.download = `marsam-edited-${Date.now()}.png`;
    link.click();
  };

  const quickPickImages = [
    ...availableImages.filter((a) => a.kind === 'image').slice(0, 6),
    ...SHOWCASE_ASSETS,
  ].slice(0, 8);

  const previewTransformStyle: React.CSSProperties =
    editorMode === 'adjust'
      ? {
          filter: buildFilterCss(adj),
          transform: `rotate(${adj.rotation}deg) scaleX(${adj.flipX ? -1 : 1})`,
        }
      : {};

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Controls Column */}
      <div className="lg:col-span-5 xl:col-span-4 bg-[#131317] border border-[#26262F] rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-[#F5F5F7]">تحرير وتعديل الصور</h1>
            <p className="text-xs text-[#A1A1AA] mt-1">
              تعديل ذكي بالنص أو تحديد المنطقة، بالإضافة لضبط الألوان ورفع الدقة
            </p>
          </div>
        </div>

        {/* Upload Button */}
        <label className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-lg border border-dashed border-[#3A3A47] hover:border-[#E5A93B] bg-[#0D0D10] text-xs font-medium text-[#D4D4D8] hover:text-[#F5F5F7] transition-colors cursor-pointer">
          <Upload className="w-4 h-4 text-[#E5A93B]" />
          <span>رفع صورة من جهازك للتعديل</span>
          <input
            type="file"
            accept="image/*"
            onChange={handleUploadFile}
            className="hidden"
          />
        </label>

        {/* Mode Segmented Control */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0A0A0C] border border-[#26262F]">
          <button
            type="button"
            onClick={() => setEditorMode('ai-edit')}
            className={`py-2 px-3 rounded-md text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
              editorMode === 'ai-edit'
                ? 'bg-[#1D1D24] text-[#F5F5F7]'
                : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>تعديل بالذكاء الاصطناعي</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditorMode('adjust');
              setMaskEnabled(false);
            }}
            className={`py-2 px-3 rounded-md text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
              editorMode === 'adjust'
                ? 'bg-[#1D1D24] text-[#F5F5F7]'
                : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>ضبط الألوان والتدوير</span>
          </button>
        </div>

        {editorMode === 'ai-edit' ? (
          <form onSubmit={handleAiEdit} className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="edit-prompt" className="text-sm font-medium text-[#F5F5F7] block">
                تعليمات التعديل
              </label>
              <textarea
                id="edit-prompt"
                rows={4}
                value={editPrompt}
                onChange={(e) => setEditPrompt(e.target.value)}
                placeholder="مثال: غيّر الإضاءة إلى ليل ممطر مع انعكاسات ذهبية دافئة، أو استبدل الخلفية بغابة ضبابية..."
                className="w-full rounded-lg bg-[#0A0A0C] border border-[#26262F] focus:border-[#E5A93B] focus:outline-none px-4 py-3 text-sm text-[#F5F5F7] placeholder:text-[#52525B] leading-relaxed resize-none"
              />
            </div>

            {/* Mask Brush Controls */}
            <div className="pt-4 border-t border-[#26262F] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#F5F5F7]">
                  تحديد منطقة محددة (قناع الفرشاة)
                </span>
                <button
                  type="button"
                  onClick={() => setMaskEnabled((v) => !v)}
                  className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-colors flex items-center gap-1.5 ${
                    maskEnabled
                      ? 'bg-[#1F1C14] border-[#E5A93B] text-[#E5A93B]'
                      : 'bg-[#0F0F13] border-[#26262F] text-[#A1A1AA] hover:text-[#F5F5F7]'
                  }`}
                >
                  <Brush className="w-3.5 h-3.5" />
                  <span>{maskEnabled ? 'الفرشاة مفعّلة' : 'تفعيل الفرشاة'}</span>
                </button>
              </div>

              {maskEnabled && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                    <span>حجم الفرشاة</span>
                    <span className="font-mono tabular-nums">{brushSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={90}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="w-full studio-slider"
                  />
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#A1A1AA]">
                    <span>ارسم على الجزء المراد تعديله فقط فوق الصورة</span>
                    {hasMaskStrokes && (
                      <button
                        type="button"
                        onClick={clearMask}
                        className="text-red-300 hover:text-red-200 flex items-center gap-1 shrink-0"
                      >
                        <Eraser className="w-3 h-3" />
                        <span>مسح التحديد</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Quality selector */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-[#A1A1AA] block">دقة الإخراج</span>
              <div className="grid grid-cols-4 gap-1.5">
                {(['standard', '1K', '2K', '4K'] as ImageQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuality(q)}
                    className={`py-1.5 rounded-lg border text-xs font-medium font-mono transition-colors ${
                      quality === q
                        ? 'bg-[#1F1C14] border-[#E5A93B] text-[#F5F5F7]'
                        : 'bg-[#0F0F13] border-[#26262F] text-[#A1A1AA] hover:text-[#F5F5F7]'
                    }`}
                  >
                    {q === 'standard' ? 'سريع' : q}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300 leading-relaxed">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={!editPrompt.trim() || isProcessing}
              className="w-full py-3 px-5 rounded-lg bg-[#E5A93B] text-[#0A0A0C] hover:bg-[#F0B84D] disabled:opacity-45 font-semibold text-sm transition-colors flex items-center justify-center gap-2"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{processingLabel || 'جارٍ التعديل...'}</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>
                    {maskEnabled && hasMaskStrokes
                      ? 'تطبيق التعديل على المنطقة المحددة'
                      : 'تطبيق التعديل بالذكاء الاصطناعي'}
                  </span>
                </>
              )}
            </button>

            {/* Quick Upscale Actions */}
            <div className="pt-4 border-t border-[#26262F] flex items-center justify-between gap-2">
              <span className="text-xs text-[#A1A1AA]">تحسين ورفع الدقة الفوري</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleUpscale('2K')}
                  className="px-3 py-1.5 rounded-lg bg-[#1D1D24] hover:bg-[#272731] disabled:opacity-45 text-xs font-medium text-[#F5F5F7] flex items-center gap-1"
                >
                  <ArrowUpCircle className="w-3.5 h-3.5 text-[#E5A93B]" />
                  <span className="font-mono">2K</span>
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleUpscale('4K')}
                  className="px-3 py-1.5 rounded-lg bg-[#1D1D24] hover:bg-[#272731] disabled:opacity-45 text-xs font-medium text-[#F5F5F7] flex items-center gap-1"
                >
                  <ArrowUpCircle className="w-3.5 h-3.5 text-[#E5A93B]" />
                  <span className="font-mono">4K</span>
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            {[
              { key: 'brightness' as const, label: 'السطوع', min: 40, max: 180, unit: '%' },
              { key: 'contrast' as const, label: 'التباين', min: 40, max: 180, unit: '%' },
              { key: 'saturation' as const, label: 'التشبع اللوني', min: 0, max: 200, unit: '%' },
              { key: 'warmth' as const, label: 'الدفء اللوني', min: 0, max: 80, unit: '%' },
              { key: 'blur' as const, label: 'النعومة / الضبابية', min: 0, max: 10, unit: 'px' },
            ].map((ctrl) => (
              <div key={ctrl.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#D4D4D8]">{ctrl.label}</span>
                  <span className="font-mono tabular-nums text-[#A1A1AA]">
                    {adj[ctrl.key]}
                    {ctrl.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={ctrl.min}
                  max={ctrl.max}
                  step={ctrl.key === 'blur' ? 0.5 : 1}
                  value={adj[ctrl.key]}
                  onChange={(e) =>
                    setAdj((prev) => ({ ...prev, [ctrl.key]: Number(e.target.value) }))
                  }
                  className="w-full studio-slider"
                />
              </div>
            ))}

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  setAdj((prev) => ({ ...prev, rotation: (prev.rotation + 90) % 360 }))
                }
                className="flex-1 py-2 px-3 rounded-lg bg-[#0F0F13] border border-[#26262F] hover:border-[#3A3A47] text-xs text-[#F5F5F7] flex items-center justify-center gap-1.5"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>تدوير 90°</span>
              </button>
              <button
                type="button"
                onClick={() => setAdj((prev) => ({ ...prev, flipX: !prev.flipX }))}
                className="flex-1 py-2 px-3 rounded-lg bg-[#0F0F13] border border-[#26262F] hover:border-[#3A3A47] text-xs text-[#F5F5F7] flex items-center justify-center gap-1.5"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                <span>قلب أفقي</span>
              </button>
              <button
                type="button"
                onClick={() => setAdj(DEFAULT_IMAGE_ADJUSTMENTS)}
                className="py-2 px-3 rounded-lg bg-[#0F0F13] border border-[#26262F] hover:border-[#3A3A47] text-xs text-[#A1A1AA] hover:text-[#F5F5F7]"
                aria-label="إعادة ضبط التعديلات"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleApplyStudioAdjustments}
              className="w-full py-3 px-5 rounded-lg bg-[#E5A93B] text-[#0A0A0C] hover:bg-[#F0B84D] font-semibold text-sm transition-colors"
            >
              تطبيق وحفظ التعديلات في المعرض
            </button>
          </div>
        )}
      </div>

      {/* Main Editor Canvas Stage */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-5">
        <div className="bg-[#131317] border border-[#26262F] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#26262F] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
              <span>مساحة التحرير</span>
              {editedUrl && (
                <>
                  <span aria-hidden="true">·</span>
                  <div className="inline-flex items-center p-0.5 rounded-md bg-[#0A0A0C] border border-[#26262F]">
                    <button
                      type="button"
                      onClick={() => setShowOriginal(false)}
                      className={`px-2.5 py-1 rounded text-xs transition-colors ${
                        !showOriginal
                          ? 'bg-[#1D1D24] text-[#F5F5F7]'
                          : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
                      }`}
                    >
                      المعدّلة
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowOriginal(true)}
                      className={`px-2.5 py-1 rounded text-xs transition-colors ${
                        showOriginal
                          ? 'bg-[#1D1D24] text-[#F5F5F7]'
                          : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
                      }`}
                    >
                      الأصلية
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onSendToVideo({
                    id: `from_edit_${Date.now()}`,
                    kind: 'image',
                    url: activeDisplayUrl,
                    mimeType: sourceMime,
                    prompt: editPrompt || 'صورة من استوديو التحرير',
                    sourceMode: 'image-edit',
                    createdAt: Date.now(),
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-[#1F1C14] border border-[#E5A93B]/60 hover:border-[#E5A93B] text-xs font-medium text-[#E5A93B] transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <Film className="w-3.5 h-3.5" />
                <span>تحويل إلى فيديو</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadCurrent}
                className="px-3 py-1.5 rounded-lg bg-[#1D1D24] hover:bg-[#272731] text-xs font-medium text-[#F5F5F7] transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تنزيل</span>
              </button>
            </div>
          </div>

          <div className="relative bg-[#08080A] min-h-[440px] max-h-[620px] flex items-center justify-center p-4 overflow-hidden">
            <div className="relative inline-block max-w-full max-h-[580px]">
              <img
                ref={imgRef}
                src={activeDisplayUrl}
                alt="الصورة قيد التحرير"
                crossOrigin="anonymous"
                referrerPolicy="no-referrer"
                onLoad={syncMaskCanvasSize}
                style={previewTransformStyle}
                className="max-w-full max-h-[580px] object-contain rounded-lg select-none transition-transform duration-150"
              />
              {editorMode === 'ai-edit' && maskEnabled && !showOriginal && (
                <canvas
                  ref={maskCanvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                  className="absolute inset-0 w-full h-full cursor-crosshair touch-none rounded-lg"
                />
              )}
            </div>

            {isProcessing && (
              <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3 p-6 text-center">
                <Loader2 className="w-7 h-7 text-[#E5A93B] animate-spin" />
                <div className="text-sm font-medium text-[#F5F5F7]">
                  {processingLabel || 'جارٍ معالجة الصورة...'}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Quick Image Switcher */}
        <div className="space-y-2.5">
          <div className="text-xs font-medium text-[#A1A1AA]">
            اختر صورة سريعة من المعرض أو العينات
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {quickPickImages.map((img) => {
              const selected = sourceUrl === img.url && !editedUrl;
              return (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    setSourceUrl(img.url);
                    setSourceMime(img.mimeType || 'image/jpeg');
                    setEditedUrl(null);
                    setShowOriginal(false);
                    setAdj(DEFAULT_IMAGE_ADJUSTMENTS);
                    clearMask();
                  }}
                  className={`aspect-square rounded-lg overflow-hidden border transition-colors ${
                    selected
                      ? 'border-[#E5A93B]'
                      : 'border-[#26262F] hover:border-[#52525B]'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={img.title || img.prompt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
