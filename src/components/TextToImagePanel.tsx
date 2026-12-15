import React, { useState } from 'react';
import { Download, Film, Image as ImageIcon, Loader2, Sliders, Wand2 } from 'lucide-react';
import { AppLang } from '../lib/i18n';
import { IMAGE_STYLE_PRESETS, SHOWCASE_ASSETS } from '../lib/showcase';
import { ImageAspectRatio, ImageQuality, MediaAsset } from '../lib/types';

interface TextToImagePanelProps {
  lang?: AppLang;
  onAssetCreated: (asset: MediaAsset) => void;
  onSendToEdit: (asset: MediaAsset) => void;
  onSendToVideo: (asset: MediaAsset) => void;
}

const ASPECT_RATIO_ITEMS: Array<{
  id: ImageAspectRatio;
  arLabel: string;
  enLabel: string;
}> = [
  { id: '16:9', arLabel: '16:9 سينمائي', enLabel: '16:9 Cinema' },
  { id: '1:1', arLabel: '1:1 مربع', enLabel: '1:1 Square' },
  { id: '9:16', arLabel: '9:16 عمودي', enLabel: '9:16 Vertical' },
  { id: '4:3', arLabel: '4:3 فوتوغرافي', enLabel: '4:3 Photo' },
  { id: '3:4', arLabel: '3:4 بورتريه', enLabel: '3:4 Portrait' },
  { id: '21:9', arLabel: '21:9 عريض جداً', enLabel: '21:9 Ultrawide' },
];

const QUALITY_ITEMS: Array<{
  id: ImageQuality;
  label: string;
  arHint: string;
  enHint: string;
  arAssetLabel: string;
  enAssetLabel: string;
}> = [
  {
    id: 'standard',
    label: 'Fast',
    arHint: 'توليد فوري',
    enHint: 'Instant',
    arAssetLabel: 'قياسي',
    enAssetLabel: 'Standard',
  },
  {
    id: '1K',
    label: '1K',
    arHint: 'دقة عالية',
    enHint: 'High res',
    arAssetLabel: '1K',
    enAssetLabel: '1K',
  },
  {
    id: '2K',
    label: '2K',
    arHint: 'تفاصيل فائقة',
    enHint: 'Crisp detail',
    arAssetLabel: '2K',
    enAssetLabel: '2K',
  },
  {
    id: '4K',
    label: '4K',
    arHint: 'جودة طباعة',
    enHint: 'Print grade',
    arAssetLabel: '4K',
    enAssetLabel: '4K',
  },
];

const STYLE_LABELS: Record<string, { ar: string; en: string }> = {
  cinema: { ar: 'سينمائي 35 مم', en: '35mm Cinema' },
  natural: { ar: 'طبيعي حر', en: 'Natural Candid' },
  editorial: { ar: 'فوتوغرافي تحريري', en: 'Editorial Photo' },
  architectural: { ar: 'معماري فاخر', en: 'Luxury Arch' },
  fashion: { ar: 'رسم زيقي فني', en: 'Fashion Art' },
  '3d': { ar: 'تصميم ثلاثي الأبعاد', en: '3D Render' },
};

const SHOWCASE_TRANSLATIONS: Record<
  string,
  { arTitle?: string; enTitle?: string; arPrompt?: string; enPrompt?: string }
> = {
  'showcase-sandstone-pavilion': {
    arTitle: 'جناح الحجر الرملي عند الغروب',
    enTitle: 'Sandstone Pavilion at Sunset',
  },
  'showcase-saxophonist-portrait': {
    arTitle: 'بورتريه عازف السكسفون',
    enTitle: 'Saxophonist Portrait',
  },
};

export const TextToImagePanel: React.FC<TextToImagePanelProps> = ({
  lang = 'ar',
  onAssetCreated,
  onSendToEdit,
  onSendToVideo,
}) => {
  const isAr = lang === 'ar';

  const [prompt, setPrompt] = useState('');
  const [styleId, setStyleId] = useState('cinema');
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatio>('16:9');
  const [quality, setQuality] = useState<ImageQuality>('standard');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentResult, setCurrentResult] = useState<MediaAsset | null>(null);

  const selectedStyle =
    IMAGE_STYLE_PRESETS.find((s) => s.id === styleId) || IMAGE_STYLE_PRESETS[0];

  const getStyleLabel = (id: string, fallback: string) => {
    const mapped = STYLE_LABELS[id];
    if (!mapped) return fallback;
    return isAr ? mapped.ar : mapped.en;
  };

  const getShowcaseTitle = (item: MediaAsset) => {
    const tr = SHOWCASE_TRANSLATIONS[item.id];
    if (tr) {
      return isAr ? tr.arTitle || item.title : tr.enTitle || item.title;
    }
    return item.title;
  };

  const getShowcasePrompt = (item: MediaAsset) => {
    const tr = SHOWCASE_TRANSLATIONS[item.id];
    if (tr) {
      return isAr ? tr.arPrompt || item.prompt : tr.enPrompt || item.prompt;
    }
    return item.prompt;
  };

  const handleEnhance = async () => {
    if (!prompt.trim() || isEnhancing) return;
    setIsEnhancing(true);
    setError(null);
    try {
      const res = await fetch('/api/prompt/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, target: 'image' }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error ||
            (isAr ? 'تعذر تحسين الوصف.' : 'Failed to enhance prompt.')
        );
      }
      if (data.enhancedPrompt) setPrompt(data.enhancedPrompt);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر تحسين الوصف.'
            : 'Failed to enhance prompt.'
      );
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isGenerating) return;

    const qualityMeta =
      QUALITY_ITEMS.find((q) => q.id === quality) || QUALITY_ITEMS[0];

    setIsGenerating(true);
    setError(null);
    try {
      const res = await fetch('/api/image/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          aspectRatio,
          quality,
          stylePrompt: selectedStyle.prompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error ||
            (isAr ? 'تعذر توليد الصورة.' : 'Failed to generate image.')
        );
      }

      const asset: MediaAsset = {
        id: `img_${Date.now()}`,
        kind: 'image',
        url: data.imageUrl,
        mimeType: data.mimeType || 'image/png',
        prompt: prompt.trim(),
        sourceMode: 'text-to-image',
        createdAt: Date.now(),
        aspectRatio,
        quality: isAr ? qualityMeta.arAssetLabel : qualityMeta.enAssetLabel,
      };
      setCurrentResult(asset);
      onAssetCreated(asset);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'حدث خطأ أثناء توليد الصورة.'
            : 'An error occurred while generating the image.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = (asset: MediaAsset) => {
    const link = document.createElement('a');
    link.href = asset.url;
    link.download = `marsam-image-${asset.id}.png`;
    link.click();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Controls Column */}
      <form
        onSubmit={handleGenerate}
        className="lg:col-span-5 xl:col-span-4 bg-[#131317] border border-[#26262F] rounded-xl p-6 space-y-6"
      >
        <div>
          <h1 className="text-xl font-bold text-[#F5F5F7]">
            {isAr ? 'كتابة إلى صورة' : 'Text to Image'}
          </h1>
          <p className="text-xs text-[#A1A1AA] mt-1">
            {isAr
              ? 'حوّل أفكارك النصية إلى صور فائقة الدقة ثم عدّلها أو حرّكها إلى فيديو'
              : 'Turn text prompts into high-resolution images, then edit or animate them into video'}
          </p>
        </div>

        {/* Prompt Input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="t2i-prompt" className="text-sm font-medium text-[#F5F5F7]">
              {isAr ? 'وصف المشهد' : 'Scene Prompt'}
            </label>
            <button
              type="button"
              onClick={handleEnhance}
              disabled={!prompt.trim() || isEnhancing}
              className="text-xs text-[#E5A93B] hover:text-[#F5D08A] disabled:opacity-40 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              {isEnhancing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              <span>{isAr ? 'تحسين الوصف' : 'Enhance Prompt'}</span>
            </button>
          </div>
          <textarea
            id="t2i-prompt"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              isAr
                ? 'مثال: مقهى هادئ في حي قديم وقت المطر، ضوء مصابيح دافئ ينعكس على الشارع الحجري المبلل بعدسة 35 مم...'
                : 'Example: A quiet cafe in an old district at dusk, warm streetlamps reflecting on wet stone pavement, 35mm lens...'
            }
            className="w-full rounded-lg bg-[#0A0A0C] border border-[#26262F] focus:border-[#E5A93B] focus:outline-none px-4 py-3 text-sm text-[#F5F5F7] placeholder:text-[#52525B] leading-relaxed resize-none"
          />
        </div>

        {/* Style Presets */}
        <div className="space-y-2.5">
          <span className="block text-sm font-medium text-[#F5F5F7]">
            {isAr ? 'الأسلوب البصري' : 'Visual Style'}
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {IMAGE_STYLE_PRESETS.map((preset) => {
              const active = styleId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setStyleId(preset.id)}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors truncate ${
                    active
                      ? 'bg-[#1F1C14] border-[#E5A93B] text-[#F5F5F7]'
                      : 'bg-[#0F0F13] border-[#26262F] text-[#A1A1AA] hover:text-[#F5F5F7]'
                  }`}
                >
                  {getStyleLabel(preset.id, preset.label)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Aspect Ratio */}
        <div className="space-y-2.5">
          <span className="block text-sm font-medium text-[#F5F5F7]">
            {isAr ? 'أبعاد الصورة' : 'Aspect Ratio'}
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ASPECT_RATIO_ITEMS.map((ar) => {
              const active = aspectRatio === ar.id;
              return (
                <button
                  key={ar.id}
                  type="button"
                  onClick={() => setAspectRatio(ar.id)}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#1F1C14] border-[#E5A93B] text-[#F5F5F7]'
                      : 'bg-[#0F0F13] border-[#26262F] text-[#A1A1AA] hover:text-[#F5F5F7]'
                  }`}
                >
                  {isAr ? ar.arLabel : ar.enLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quality */}
        <div className="space-y-2.5">
          <span className="block text-sm font-medium text-[#F5F5F7]">
            {isAr ? 'الدقة والجودة' : 'Quality & Resolution'}
          </span>
          <div className="grid grid-cols-4 gap-2">
            {QUALITY_ITEMS.map((q) => {
              const active = quality === q.id;
              const displayCode =
                q.id === 'standard' ? (isAr ? 'سريع' : 'Fast') : q.label;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setQuality(q.id)}
                  className={`py-2 px-2 rounded-lg border text-xs font-medium transition-colors flex flex-col items-center gap-0.5 ${
                    active
                      ? 'bg-[#1F1C14] border-[#E5A93B] text-[#F5F5F7]'
                      : 'bg-[#0F0F13] border-[#26262F] text-[#A1A1AA] hover:text-[#F5F5F7]'
                  }`}
                >
                  <span className={q.id === 'standard' ? '' : 'font-mono'}>
                    {displayCode}
                  </span>
                  <span className="text-[10px] text-[#71717A]">
                    {isAr ? q.arHint : q.enHint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300 leading-relaxed">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={!prompt.trim() || isGenerating}
          className="w-full py-3 px-6 rounded-lg bg-[#E5A93B] text-[#0A0A0C] hover:bg-[#F0B84D] disabled:opacity-45 font-semibold text-sm transition-colors flex items-center justify-center gap-2"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>
                {isAr ? 'جارٍ توليد الصورة...' : 'Generating Image...'}
              </span>
            </>
          ) : (
            <>
              <ImageIcon className="w-4 h-4" />
              <span>{isAr ? 'توليد الصورة' : 'Generate Image'}</span>
            </>
          )}
        </button>
      </form>

      {/* Main Visual Stage */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-6">
        {currentResult ? (
          <div className="bg-[#131317] border border-[#26262F] rounded-xl overflow-hidden">
            <div className="bg-[#08080A] flex items-center justify-center min-h-[420px] max-h-[640px] p-4">
              <img
                src={currentResult.url}
                alt={currentResult.prompt}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[600px] object-contain rounded-lg"
              />
            </div>
            <div className="p-5 border-t border-[#26262F] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs text-[#A1A1AA] flex items-center gap-2 tabular-nums">
                  <span>{isAr ? 'كتابة إلى صورة' : 'Text to Image'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{currentResult.aspectRatio}</span>
                  <span aria-hidden="true">·</span>
                  <span>{currentResult.quality}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSendToEdit(currentResult)}
                    className="px-3.5 py-2 rounded-lg bg-[#1D1D24] hover:bg-[#272731] text-xs font-medium text-[#F5F5F7] transition-colors flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تحرير وتعديل' : 'Edit Image'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToVideo(currentResult)}
                    className="px-3.5 py-2 rounded-lg bg-[#1F1C14] border border-[#E5A93B]/60 hover:border-[#E5A93B] text-xs font-medium text-[#E5A93B] transition-colors flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تحويل إلى فيديو' : 'Animate to Video'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(currentResult)}
                    className="px-3.5 py-2 rounded-lg bg-[#1D1D24] hover:bg-[#272731] text-xs font-medium text-[#F5F5F7] transition-colors flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تنزيل' : 'Download'}</span>
                  </button>
                </div>
              </div>
              <p className="text-sm text-[#D4D4D8] leading-relaxed">{currentResult.prompt}</p>
            </div>
          </div>
        ) : (
          <div className="bg-[#131317] border border-[#26262F] rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#F5F5F7]">
                  {isAr ? 'نماذج إلهام من الاستوديو' : 'Studio Inspiration'}
                </h2>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  {isAr
                    ? 'اختر أي لقطة لاستخدام وصفها أو إرسالها مباشرة للتحرير والتحريك'
                    : 'Pick any shot to use its prompt or send it straight to editing and video motion'}
                </p>
              </div>
            </div>

            {isGenerating ? (
              <div className="aspect-video rounded-lg bg-[#0A0A0C] border border-[#26262F] flex flex-col items-center justify-center gap-3 text-center p-8">
                <Loader2 className="w-7 h-7 text-[#E5A93B] animate-spin" />
                <div className="text-sm font-medium text-[#F5F5F7]">
                  {isAr
                    ? 'جارٍ بناء المشهد وتوليد الصورة...'
                    : 'Composing scene and generating image...'}
                </div>
                <p className="text-xs text-[#A1A1AA] max-w-md">{prompt}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {SHOWCASE_ASSETS.map((item) => {
                  const titleText = getShowcaseTitle(item);
                  const promptText = getShowcasePrompt(item);
                  return (
                    <div
                      key={item.id}
                      className="group bg-[#0D0D10] border border-[#23232B] rounded-xl overflow-hidden flex flex-col"
                    >
                      <div className="relative aspect-video bg-[#08080A] overflow-hidden">
                        <img
                          src={item.url}
                          alt={titleText || promptText}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-[#F5F5F7]">
                            {titleText}
                          </div>
                          <p className="text-xs text-[#A1A1AA] mt-1 line-clamp-2 leading-relaxed">
                            {promptText}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 pt-2 border-t border-[#1D1D24] text-xs">
                          <button
                            type="button"
                            onClick={() => setPrompt(promptText)}
                            className="text-[#E5A93B] hover:text-[#F5D08A] font-medium whitespace-nowrap"
                          >
                            {isAr ? 'نسخ الوصف' : 'Use Prompt'}
                          </button>
                          <span aria-hidden="true" className="text-[#3F3F46]">
                            ·
                          </span>
                          <button
                            type="button"
                            onClick={() => onSendToEdit(item)}
                            className="text-[#D4D4D8] hover:text-[#F5F5F7] whitespace-nowrap"
                          >
                            {isAr ? 'تحرير' : 'Edit'}
                          </button>
                          <span aria-hidden="true" className="text-[#3F3F46]">
                            ·
                          </span>
                          <button
                            type="button"
                            onClick={() => onSendToVideo(item)}
                            className="text-[#D4D4D8] hover:text-[#F5F5F7] whitespace-nowrap"
                          >
                            {isAr ? 'تحريك لفيديو' : 'To Video'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};