import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Film,
  ImagePlus,
  Loader2,
  Lock,
  PlusCircle,
  Sliders,
  Upload,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import {
  DAILY_FREE_UNITS,
  DEFAULT_VIDEO_SECONDS,
  EIGHT_SECOND_VIDEO_UNITS,
  MAX_VIDEO_SECONDS,
  calculateVideoUnitsCost,
  formatSecondsLabel,
  formatUnitsLabel,
} from '../lib/credits';
import { AppLang } from '../lib/i18n';
import { MOTION_PRESETS, SHOWCASE_ASSETS } from '../lib/showcase';
import { fileToDataUrl, imageUrlToBase64 } from '../lib/storage';
import { MediaAsset, VideoAspectRatio, VideoResolution } from '../lib/types';
import { DurationPricingControl } from './DurationPricingControl';

interface VideoStudioPanelProps {
  lang?: AppLang;
  mode: 'text-to-video' | 'image-to-video' | 'video-edit';
  onChangeMode: (mode: 'text-to-video' | 'image-to-video' | 'video-edit') => void;
  initialStartImage: MediaAsset | null;
  initialVideoAsset: MediaAsset | null;
  availableImages: MediaAsset[];
  availableVideos: MediaAsset[];
  unitsBalance: number;
  onSpendUnits: (units: number, reason: string) => void;
  onOpenCredits: (requiredUnits: number) => void;
  onAssetCreated: (asset: MediaAsset) => void;
}

const COLOR_GRADES = [
  { id: 'none', ar: 'طبيعي', en: 'Natural', css: 'none' },
  {
    id: 'warm',
    ar: 'سينمائي دافئ',
    en: 'Warm Cinema',
    css: 'contrast(1.08) saturate(1.12) sepia(0.16)',
  },
  { id: 'noir', ar: 'أبيض وأسود', en: 'Noir B&W', css: 'grayscale(1) contrast(1.22)' },
  {
    id: 'cool',
    ar: 'ليلي بارد',
    en: 'Cool Night',
    css: 'contrast(1.1) saturate(0.88) hue-rotate(-10deg)',
  },
];

const MOTION_TRANSLATIONS: Record<string, { ar: string; en: string }> = {
  'slow-push': { ar: 'زحف بطيء للأمام', en: 'Slow push-in' },
  'pan-sweep': { ar: 'حركة بانورامية ناعمة', en: 'Smooth pan sweep' },
  'aerial-drift': { ar: 'انسياب جوي هادئ', en: 'Gentle aerial drift' },
  'golden-light': { ar: 'إضاءة ذهبية متغيرة', en: 'Shifting golden light' },
};

const clampVideoSeconds = (sec: number): number =>
  Math.max(3, Math.min(MAX_VIDEO_SECONDS, sec));

export const VideoStudioPanel: React.FC<VideoStudioPanelProps> = ({
  lang = 'ar',
  mode,
  onChangeMode,
  initialStartImage,
  initialVideoAsset,
  availableImages,
  availableVideos,
  unitsBalance,
  onSpendUnits,
  onOpenCredits,
  onAssetCreated,
}) => {
  const isAr = lang === 'ar';

  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('16:9');
  const [resolution, setResolution] = useState<VideoResolution>('720p');
  const [duration, setDuration] = useState<number>(DEFAULT_VIDEO_SECONDS);

  // Image-to-video frames
  const [startFrameUrl, setStartFrameUrl] = useState<string>(
    initialStartImage?.url || ''
  );
  const [startFrameMime, setStartFrameMime] = useState<string>(
    initialStartImage?.mimeType || 'image/jpeg'
  );
  const [endFrameUrl, setEndFrameUrl] = useState<string>('');
  const [endFrameMime, setEndFrameMime] = useState<string>('image/jpeg');

  // Video edit / extend state
  const [videoEditAction, setVideoEditAction] = useState<'edit' | 'extend'>('edit');
  const [targetVideoAsset, setTargetVideoAsset] = useState<MediaAsset | null>(
    initialVideoAsset
  );
  const [uploadedVideoDataUrl, setUploadedVideoDataUrl] = useState<string>('');
  const [uploadedVideoMime, setUploadedVideoMime] = useState<string>('video/mp4');
  const [uploadedVideoName, setUploadedVideoName] = useState<string>('');
  const [extendDuration, setExtendDuration] = useState<number>(DEFAULT_VIDEO_SECONDS);

  // Generation progress & result
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [resultVideo, setResultVideo] = useState<MediaAsset | null>(initialVideoAsset);

  // Player controls
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [gradeId, setGradeId] = useState<string>('none');
  const videoElRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (initialStartImage && initialStartImage.kind === 'image') {
      setStartFrameUrl(initialStartImage.url);
      setStartFrameMime(initialStartImage.mimeType || 'image/jpeg');
    }
  }, [initialStartImage]);

  useEffect(() => {
    if (initialVideoAsset && initialVideoAsset.kind === 'video') {
      setTargetVideoAsset(initialVideoAsset);
      setResultVideo(initialVideoAsset);
      setUploadedVideoDataUrl('');
      setUploadedVideoName('');
    }
  }, [initialVideoAsset]);

  // Keep durations strictly within MAX_VIDEO_SECONDS (8s)
  useEffect(() => {
    if (duration > MAX_VIDEO_SECONDS) {
      setDuration(MAX_VIDEO_SECONDS);
    }
    if (extendDuration > MAX_VIDEO_SECONDS) {
      setExtendDuration(MAX_VIDEO_SECONDS);
    }
  }, [duration, extendDuration]);

  // Elapsed timer during video rendering
  useEffect(() => {
    if (!isGenerating) {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  // Sync playback rate
  useEffect(() => {
    if (videoElRef.current) {
      videoElRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, resultVideo]);

  const activeDuration = clampVideoSeconds(
    mode === 'video-edit' ? extendDuration : duration
  );
  const activeCost =
    mode === 'video-edit' && videoEditAction === 'edit'
      ? 0
      : calculateVideoUnitsCost(activeDuration);
  const needsCredits = activeCost > unitsBalance;

  const formatDurationText = (sec: number) =>
    isAr ? formatSecondsLabel(sec) : `${sec}s`;

  const formatUnitsText = (units: number) =>
    isAr
      ? formatUnitsLabel(units)
      : `${units} ${units === 1 ? 'unit' : 'units'}`;

  const handleEnhancePrompt = async () => {
    if (!prompt.trim() || isEnhancing) return;
    setIsEnhancing(true);
    setError(null);
    try {
      const res = await fetch('/api/prompt/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, target: 'video' }),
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

  const handleUploadFrame = async (
    e: React.ChangeEvent<HTMLInputElement>,
    slot: 'start' | 'end'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    if (slot === 'start') {
      setStartFrameUrl(dataUrl);
      setStartFrameMime(file.type || 'image/png');
    } else {
      setEndFrameUrl(dataUrl);
      setEndFrameMime(file.type || 'image/png');
    }
  };

  const handleUploadVideoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 45 * 1024 * 1024) {
      setError(
        isAr
          ? 'حجم ملف الفيديو كبير جداً (الحد الأقصى 45 ميجابايت).'
          : 'Video file size is too large (45 MB max).'
      );
      return;
    }
    const dataUrl = await fileToDataUrl(file);
    setUploadedVideoDataUrl(dataUrl);
    setUploadedVideoMime(file.type || 'video/mp4');
    setUploadedVideoName(file.name);
    setTargetVideoAsset(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGenerating) return;

    if (needsCredits) {
      onOpenCredits(activeCost);
      return;
    }

    setError(null);

    if (mode === 'video-edit') {
      if (!prompt.trim()) {
        setError(
          videoEditAction === 'extend'
            ? isAr
              ? 'يرجى كتابة وصف استمرار المشهد.'
              : 'Please enter how the scene should continue.'
            : isAr
              ? 'يرجى كتابة تعليمات تعديل الفيديو.'
              : 'Please enter video edit instructions.'
        );
        return;
      }
      if (
        !targetVideoAsset?.interactionId &&
        !uploadedVideoDataUrl &&
        !targetVideoAsset?.url
      ) {
        setError(
          isAr
            ? 'يرجى اختيار فيديو من المعرض أو رفع ملف فيديو للتعديل.'
            : 'Please select a video from the gallery or upload a video file to edit.'
        );
        return;
      }

      setIsGenerating(true);
      try {
        const res = await fetch('/api/video/edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: videoEditAction,
            prompt: prompt.trim(),
            previousInteractionId: uploadedVideoDataUrl
              ? undefined
              : targetVideoAsset?.interactionId,
            videoBase64:
              uploadedVideoDataUrl ||
              (!targetVideoAsset?.interactionId
                ? targetVideoAsset?.url
                : undefined),
            videoMimeType: uploadedVideoMime,
            durationSeconds:
              videoEditAction === 'extend' ? activeDuration : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data.error ||
              (isAr ? 'تعذر تنفيذ تعديل الفيديو.' : 'Failed to edit video.')
          );
        }

        if (activeCost > 0) {
          onSpendUnits(
            activeCost,
            isAr
              ? `تمديد فيديو (${formatSecondsLabel(activeDuration)})`
              : `Extend video (${activeDuration}s)`
          );
        }

        const newAsset: MediaAsset = {
          id: `vid_${Date.now()}`,
          kind: 'video',
          url: data.videoDataUrl,
          mimeType: data.mimeType || 'video/mp4',
          prompt: prompt.trim(),
          sourceMode: 'video-edit',
          createdAt: Date.now(),
          durationSeconds:
            data.durationSeconds || targetVideoAsset?.durationSeconds,
          aspectRatio: targetVideoAsset?.aspectRatio || aspectRatio,
          resolution: targetVideoAsset?.resolution || resolution,
          interactionId: data.interactionId,
          costUnits: activeCost,
        };
        setResultVideo(newAsset);
        setTargetVideoAsset(newAsset);
        onAssetCreated(newAsset);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : isAr
              ? 'حدث خطأ أثناء معالجة الفيديو.'
              : 'An error occurred while processing the video.'
        );
      } finally {
        setIsGenerating(false);
      }
      return;
    }

    // Text-to-Video or Image-to-Video
    if (mode === 'text-to-video' && !prompt.trim()) {
      setError(
        isAr
          ? 'يرجى كتابة وصف مشهد الفيديو المطلوب.'
          : 'Please enter a video scene prompt.'
      );
      return;
    }
    if (mode === 'image-to-video' && !startFrameUrl) {
      setError(
        isAr
          ? 'يرجى اختيار صورة البداية أو رفعها أولاً.'
          : 'Please select or upload a start frame first.'
      );
      return;
    }

    setIsGenerating(true);
    try {
      let startPayload: { dataUrl: string; mimeType: string } | undefined;
      let endPayload: { dataUrl: string; mimeType: string } | undefined;

      if (mode === 'image-to-video' && startFrameUrl) {
        startPayload = await imageUrlToBase64(startFrameUrl);
        if (endFrameUrl) {
          endPayload = await imageUrlToBase64(endFrameUrl);
        }
      }

      const res = await fetch('/api/video/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          prompt: prompt.trim(),
          startImageBase64: startPayload?.dataUrl,
          startImageMimeType: startPayload?.mimeType || startFrameMime,
          endImageBase64: endPayload?.dataUrl,
          endImageMimeType: endPayload?.mimeType || endFrameMime,
          aspectRatio,
          durationSeconds: activeDuration,
          resolution,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error ||
            (isAr ? 'تعذر توليد الفيديو.' : 'Failed to generate video.')
        );
      }

      if (activeCost > 0) {
        onSpendUnits(
          activeCost,
          isAr
            ? `${mode === 'text-to-video' ? 'كتابة إلى فيديو' : 'صورة إلى فيديو'} (${formatSecondsLabel(activeDuration)})`
            : `${mode === 'text-to-video' ? 'Text to Video' : 'Image to Video'} (${activeDuration}s)`
        );
      }

      const newAsset: MediaAsset = {
        id: `vid_${Date.now()}`,
        kind: 'video',
        url: data.videoDataUrl,
        mimeType: data.mimeType || 'video/mp4',
        prompt:
          prompt.trim() ||
          (isAr ? 'تحريك صورة إلى فيديو' : 'Animate image to video'),
        sourceMode: mode,
        createdAt: Date.now(),
        durationSeconds: data.durationSeconds || activeDuration,
        aspectRatio,
        resolution,
        interactionId: data.interactionId,
        costUnits: activeCost,
      };
      setResultVideo(newAsset);
      setTargetVideoAsset(newAsset);
      onAssetCreated(newAsset);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'حدث خطأ أثناء توليد الفيديو.'
            : 'An error occurred while generating the video.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadVideo = (asset: MediaAsset) => {
    const link = document.createElement('a');
    link.href = asset.url;
    link.download = `marsam-video-${asset.id}.mp4`;
    link.click();
  };

  const quickImages = [
    ...availableImages.filter((a) => a.kind === 'image').slice(0, 4),
    ...SHOWCASE_ASSETS,
  ].slice(0, 6);

  const selectedGrade =
    COLOR_GRADES.find((g) => g.id === gradeId) || COLOR_GRADES[0];

  const samples = [
    {
      title: isAr ? 'جناح صحراوي عند الغروب' : 'Desert Pavilion at Sunset',
      prompt: isAr
        ? 'لقطة سينمائية جوية بطيئة تنساب فوق جناح من الحجر الرملي في صحراء ذهبية وقت الغروب مع ظلال طويلة ورمال ناعمة تتحرك بفعل النسيم'
        : 'Slow cinematic aerial drift over a sandstone pavilion in a golden desert at sunset with long shadows and soft wind-blown sand',
      img: SHOWCASE_ASSETS[0],
    },
    {
      title: isAr ? 'أمواج البازلت والضباب' : 'Basalt Waves & Mist',
      prompt: isAr
        ? 'حركة بطيئة سينمائية لأمواج المحيط الداكنة وهي تتكسر فوق صخور البازلت وسط ضباب الفجر مع انسياب الكاميرا للأمام بهدوء'
        : 'Slow-motion cinematic dark ocean waves crashing against basalt rocks in morning mist with a calm forward camera glide',
      img: SHOWCASE_ASSETS[2],
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Controls Column */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 xl:col-span-4 bg-[#131317] border border-[#26262F] rounded-xl p-6 space-y-5"
      >
        <div>
          <h1 className="text-xl font-bold text-[#F5F5F7]">
            {mode === 'text-to-video'
              ? isAr
                ? 'كتابة إلى فيديو'
                : 'Text to Video'
              : mode === 'image-to-video'
                ? isAr
                  ? 'صورة إلى فيديو'
                  : 'Image to Video'
                : isAr
                  ? 'تحرير وتمديد الفيديو'
                  : 'Video Edit & Extend'}
          </h1>
          <p className="text-xs text-[#A1A1AA] mt-1 tabular-nums">
            {isAr
              ? `مدة حتى ${MAX_VIDEO_SECONDS} ثوانٍ (${EIGHT_SECOND_VIDEO_UNITS} وحدات) · رصيد يومي ${DAILY_FREE_UNITS} وحدة`
              : `Up to ${MAX_VIDEO_SECONDS}s (${EIGHT_SECOND_VIDEO_UNITS} units) · ${DAILY_FREE_UNITS} daily units`}
          </p>
        </div>

        {/* Video Mode Switcher */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0A0A0C] border border-[#26262F]">
          {[
            {
              id: 'text-to-video' as const,
              label: isAr ? 'نص لفيديو' : 'Text to Video',
            },
            {
              id: 'image-to-video' as const,
              label: isAr ? 'صورة لفيديو' : 'Image to Video',
            },
            {
              id: 'video-edit' as const,
              label: isAr ? 'تحرير وتمديد' : 'Edit & Extend',
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onChangeMode(item.id);
                setError(null);
              }}
              className={`py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                mode === item.id
                  ? 'bg-[#1D1D24] text-[#F5F5F7]'
                  : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Image-to-Video Frame Inputs */}
        {mode === 'image-to-video' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              {/* Start Frame */}
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#F5F5F7] block">
                  {isAr ? 'صورة البداية (مطلوب)' : 'Start Frame (Required)'}
                </span>
                {startFrameUrl ? (
                  <div className="relative aspect-video rounded-lg overflow-hidden border border-[#3A3A47] bg-[#0A0A0C]">
                    <img
                      src={startFrameUrl}
                      alt={isAr ? 'إطار البداية' : 'Start frame'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setStartFrameUrl('')}
                      aria-label={
                        isAr ? 'إزالة صورة البداية' : 'Remove start frame'
                      }
                      className="absolute top-1.5 left-1.5 w-6 h-6 rounded-md bg-black/75 text-white flex items-center justify-center hover:bg-black"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="aspect-video rounded-lg border border-dashed border-[#3A3A47] hover:border-[#E5A93B] bg-[#0D0D10] flex flex-col items-center justify-center gap-1.5 text-[11px] text-[#A1A1AA] hover:text-[#F5F5F7] cursor-pointer transition-colors">
                    <ImagePlus className="w-4 h-4 text-[#E5A93B]" />
                    <span>
                      {isAr ? 'رفع لقطة البداية' : 'Upload start frame'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadFrame(e, 'start')}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* Optional End Frame */}
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#A1A1AA] block">
                  {isAr ? 'صورة النهاية (اختياري)' : 'End Frame (Optional)'}
                </span>
                {endFrameUrl ? (
                  <div className="relative aspect-video rounded-lg overflow-hidden border border-[#3A3A47] bg-[#0A0A0C]">
                    <img
                      src={endFrameUrl}
                      alt={isAr ? 'إطار النهاية' : 'End frame'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setEndFrameUrl('')}
                      aria-label={
                        isAr ? 'إزالة صورة النهاية' : 'Remove end frame'
                      }
                      className="absolute top-1.5 left-1.5 w-6 h-6 rounded-md bg-black/75 text-white flex items-center justify-center hover:bg-black"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="aspect-video rounded-lg border border-dashed border-[#2A2A35] hover:border-[#E5A93B] bg-[#0D0D10] flex flex-col items-center justify-center gap-1.5 text-[11px] text-[#71717A] hover:text-[#D4D4D8] cursor-pointer transition-colors">
                    <PlusCircle className="w-4 h-4" />
                    <span>
                      {isAr ? 'إضافة لقطة نهاية' : 'Add end frame'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadFrame(e, 'end')}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Quick pick from showcase / gallery */}
            <div className="space-y-1.5">
              <span className="text-[11px] text-[#71717A] block">
                {isAr
                  ? 'أو اختر لقطة بداية سريعة:'
                  : 'Or pick a quick start frame:'}
              </span>
              <div className="grid grid-cols-6 gap-1.5">
                {quickImages.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => {
                      setStartFrameUrl(img.url);
                      setStartFrameMime(img.mimeType || 'image/jpeg');
                    }}
                    className={`aspect-square rounded-md overflow-hidden border transition-colors ${
                      startFrameUrl === img.url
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
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Video Edit / Extend Inputs */}
        {mode === 'video-edit' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setVideoEditAction('edit')}
                className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                  videoEditAction === 'edit'
                    ? 'bg-[#1F1C14] border-[#E5A93B] text-[#F5F5F7]'
                    : 'bg-[#0F0F13] border-[#26262F] text-[#A1A1AA]'
                }`}
              >
                {isAr ? 'تعديل المشهد' : 'Edit Scene'}
              </button>
              <button
                type="button"
                onClick={() => setVideoEditAction('extend')}
                className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                  videoEditAction === 'extend'
                    ? 'bg-[#1F1C14] border-[#E5A93B] text-[#F5F5F7]'
                    : 'bg-[#0F0F13] border-[#26262F] text-[#A1A1AA]'
                }`}
              >
                {isAr
                  ? `تمديد الفيديو (حتى ${MAX_VIDEO_SECONDS}ث)`
                  : `Extend Video (up to ${MAX_VIDEO_SECONDS}s)`}
              </button>
            </div>

            <label className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-lg border border-dashed border-[#3A3A47] hover:border-[#E5A93B] bg-[#0D0D10] text-xs font-medium text-[#D4D4D8] cursor-pointer">
              <Upload className="w-4 h-4 text-[#E5A93B]" />
              <span className="truncate">
                {uploadedVideoName
                  ? isAr
                    ? `ملف مرفوع: ${uploadedVideoName}`
                    : `Uploaded: ${uploadedVideoName}`
                  : targetVideoAsset
                    ? isAr
                      ? 'استخدام الفيديو الحالي (أو ارفع ملف MP4 آخر)'
                      : 'Using current video (or upload another MP4)'
                    : isAr
                      ? 'رفع ملف فيديو MP4 قصير للتعديل'
                      : 'Upload a short MP4 video to edit'}
              </span>
              <input
                type="file"
                accept="video/mp4,video/webm"
                onChange={handleUploadVideoFile}
                className="hidden"
              />
            </label>

            {availableVideos.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] text-[#71717A] block">
                  {isAr
                    ? 'أو اختر فيديو مولّد مسبقاً:'
                    : 'Or pick a previously generated video:'}
                </span>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {availableVideos.slice(0, 5).map((vid) => (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => {
                        setTargetVideoAsset(vid);
                        setResultVideo(vid);
                        setUploadedVideoDataUrl('');
                        setUploadedVideoName('');
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs whitespace-nowrap shrink-0 ${
                        targetVideoAsset?.id === vid.id && !uploadedVideoDataUrl
                          ? 'bg-[#1F1C14] border-[#E5A93B] text-[#F5F5F7]'
                          : 'bg-[#0F0F13] border-[#26262F] text-[#A1A1AA]'
                      }`}
                    >
                      {vid.prompt.slice(0, 22)}...
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Prompt Field */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="video-prompt"
              className="text-sm font-medium text-[#F5F5F7]"
            >
              {mode === 'text-to-video'
                ? isAr
                  ? 'وصف المشهد السينمائي'
                  : 'Cinematic Scene Prompt'
                : mode === 'image-to-video'
                  ? isAr
                    ? 'وصف الحركة والكاميرا'
                    : 'Motion & Camera Prompt'
                  : videoEditAction === 'extend'
                    ? isAr
                      ? 'كيف يستمر المشهد؟'
                      : 'How should the scene continue?'
                    : isAr
                      ? 'تعليمات تعديل الفيديو'
                      : 'Video Edit Instructions'}
            </label>
            <button
              type="button"
              onClick={handleEnhancePrompt}
              disabled={!prompt.trim() || isEnhancing}
              className="text-xs text-[#E5A93B] hover:text-[#F5D08A] disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
            id="video-prompt"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              mode === 'text-to-video'
                ? isAr
                  ? 'مثال: لقطة سينمائية بطيئة لعازف بيانو وسكسفون داخل قاعة خشبية دافئة مع خيوط ضوء ذهبية تتسلل من النافذة...'
                  : 'Example: Slow cinematic shot of a pianist and saxophonist inside a warm wooden hall with golden light beams...'
                : mode === 'image-to-video'
                  ? isAr
                    ? 'مثال: حركة كاميرا بطيئة للأمام مع تموّج الهواء وتغيّر خفيف في أشعة الشمس الذهبية...'
                    : 'Example: Slow forward camera push with gentle breeze and subtle golden sunlight shifts...'
                  : videoEditAction === 'extend'
                    ? isAr
                      ? 'مثال: تستمر الكاميرا بالتراجع ببطء لتكشف اتساع المكان بالكامل تحت سماء المساء...'
                      : 'Example: Camera slowly pulls back to reveal the wider space under the evening sky...'
                    : isAr
                      ? 'مثال: حوّل الأجواء إلى ليل ممطر مع إضاءة دافئة وانعكاسات على الأرضية...'
                      : 'Example: Shift mood to a rainy night with warm lights and ground reflections...'
            }
            className="w-full rounded-lg bg-[#0A0A0C] border border-[#26262F] focus:border-[#E5A93B] focus:outline-none px-4 py-3 text-sm text-[#F5F5F7] placeholder:text-[#52525B] leading-relaxed resize-none"
          />

          {/* Quick Camera Motion Presets */}
          {mode !== 'video-edit' && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {MOTION_PRESETS.map((preset) => {
                const tr = MOTION_TRANSLATIONS[preset.id];
                const label = tr ? (isAr ? tr.ar : tr.en) : preset.label;
                const snippet = isAr ? preset.text : tr?.en || preset.text;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setPrompt((prev) =>
                        prev.trim()
                          ? `${prev.trim()}${isAr ? '، ' : ', '}${snippet}`
                          : snippet
                      )
                    }
                    className="px-2.5 py-1 rounded-md bg-[#0F0F13] border border-[#26262F] hover:border-[#3A3A47] text-[11px] text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors"
                  >
                    + {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Duration & 8-Seconds Pricing Control */}
        {(mode !== 'video-edit' || videoEditAction === 'extend') && (
          <DurationPricingControl
            duration={activeDuration}
            minSeconds={3}
            maxSeconds={MAX_VIDEO_SECONDS}
            unitsBalance={unitsBalance}
            onChangeDuration={(sec) => {
              const clamped = clampVideoSeconds(sec);
              if (mode === 'video-edit') {
                setExtendDuration(clamped);
              } else {
                setDuration(clamped);
              }
            }}
            onOpenCredits={onOpenCredits}
          />
        )}

        {/* Aspect Ratio & Resolution for new video generation */}
        {mode !== 'video-edit' && (
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-[#A1A1AA] block">
                {isAr ? 'أبعاد الفيديو' : 'Aspect Ratio'}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['16:9', '9:16'] as VideoAspectRatio[]).map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    onClick={() => setAspectRatio(ar)}
                    className={`py-2 rounded-lg border text-xs font-mono transition-colors ${
                      aspectRatio === ar
                        ? 'bg-[#1F1C14] border-[#E5A93B] text-[#F5F5F7]'
                        : 'bg-[#0F0F13] border-[#26262F] text-[#A1A1AA]'
                    }`}
                  >
                    {ar}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-[#A1A1AA] block">
                {isAr ? 'الدقة' : 'Resolution'}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['720p', '1080p'] as VideoResolution[]).map((res) => (
                  <button
                    key={res}
                    type="button"
                    onClick={() => setResolution(res)}
                    className={`py-2 rounded-lg border text-xs font-mono transition-colors ${
                      resolution === res
                        ? 'bg-[#1F1C14] border-[#E5A93B] text-[#F5F5F7]'
                        : 'bg-[#0F0F13] border-[#26262F] text-[#A1A1AA]'
                    }`}
                  >
                    {res}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300 leading-relaxed">
            {error}
          </div>
        )}

        {/* Submit / Purchase Units CTA */}
        <button
          type="submit"
          disabled={isGenerating}
          className={`w-full py-3 px-6 rounded-lg font-semibold text-sm transition-colors flex items-center justify-center gap-2 ${
            needsCredits
              ? 'bg-[#1F1C14] border border-[#E5A93B] text-[#E5A93B] hover:bg-[#292419]'
              : 'bg-[#E5A93B] text-[#0A0A0C] hover:bg-[#F0B84D] disabled:opacity-45'
          }`}
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="tabular-nums">
                {isAr
                  ? `جارٍ إنتاج الفيديو (${elapsedSec}ث)...`
                  : `Rendering video (${elapsedSec}s)...`}
              </span>
            </>
          ) : needsCredits ? (
            <>
              <Lock className="w-4 h-4" />
              <span className="tabular-nums">
                {isAr
                  ? `شراء وحدات لتوليد ${formatSecondsLabel(activeDuration)} (${formatUnitsLabel(activeCost)})`
                  : `Buy units for ${formatDurationText(activeDuration)} (${formatUnitsText(activeCost)})`}
              </span>
            </>
          ) : (
            <>
              <Film className="w-4 h-4" />
              <span className="tabular-nums">
                {mode === 'video-edit'
                  ? videoEditAction === 'extend'
                    ? isAr
                      ? `تمديد الفيديو ${activeDuration}ث (${formatUnitsLabel(activeCost)})`
                      : `Extend Video ${activeDuration}s (${formatUnitsText(activeCost)})`
                    : isAr
                      ? 'تطبيق تعديل الفيديو'
                      : 'Apply Video Edit'
                  : isAr
                    ? `توليد الفيديو ${activeDuration}ث (${formatUnitsLabel(activeCost)})`
                    : `Generate Video ${activeDuration}s (${formatUnitsText(activeCost)})`}
              </span>
            </>
          )}
        </button>
      </form>

      {/* Main Cinema Preview Stage */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-5">
        <div className="bg-[#131317] border border-[#26262F] rounded-xl overflow-hidden">
          {isGenerating ? (
            <div className="aspect-video bg-[#08080A] flex flex-col items-center justify-center p-8 text-center gap-4">
              <Loader2 className="w-8 h-8 text-[#E5A93B] animate-spin" />
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-[#F5F5F7]">
                  {isAr
                    ? 'جارٍ توليد المشهد السينمائي بالذكاء الاصطناعي'
                    : 'Generating cinematic scene with AI'}
                </h2>
                <p className="text-xs text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
                  {isAr
                    ? 'يستغرق إنتاج الفيديو عادةً من 30 إلى 90 ثانية حسب المدة والدقة المختارة.'
                    : 'Video rendering typically takes 30 to 90 seconds depending on duration and resolution.'}
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-[#E5A93B]">
                {isAr
                  ? `الوقت المنقضي: ${elapsedSec} ثانية · المدة المطلوبة: ${activeDuration} ثوانٍ`
                  : `Elapsed: ${elapsedSec}s · Target duration: ${activeDuration}s`}
              </div>
            </div>
          ) : resultVideo ? (
            <>
              <div className="bg-[#060608] flex items-center justify-center min-h-[380px] max-h-[600px]">
                <video
                  ref={videoElRef}
                  key={resultVideo.url}
                  src={resultVideo.url}
                  controls
                  autoPlay
                  loop
                  playsInline
                  style={{ filter: selectedGrade.css }}
                  className="max-w-full max-h-[580px] w-full object-contain"
                />
              </div>

              {/* Cinema Player Toolbar */}
              <div className="p-5 border-t border-[#26262F] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs text-[#A1A1AA] flex flex-wrap items-center gap-2 tabular-nums">
                    <span>
                      {isAr ? 'فيديو مولّد' : 'Generated Video'}
                    </span>
                    {resultVideo.durationSeconds && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {formatDurationText(resultVideo.durationSeconds)}
                        </span>
                      </>
                    )}
                    {resultVideo.resolution && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          {resultVideo.resolution}
                        </span>
                      </>
                    )}
                    {resultVideo.aspectRatio && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          {resultVideo.aspectRatio}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        resultVideo.costUnits
                          ? 'text-[#E5A93B]'
                          : 'text-emerald-400'
                      }
                    >
                      {resultVideo.costUnits
                        ? formatUnitsText(resultVideo.costUnits)
                        : isAr
                          ? '0 وحدة'
                          : '0 units'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTargetVideoAsset(resultVideo);
                        setVideoEditAction('edit');
                        onChangeMode('video-edit');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#1D1D24] hover:bg-[#272731] text-xs font-medium text-[#F5F5F7] flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تعديل المشهد' : 'Edit Scene'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTargetVideoAsset(resultVideo);
                        setVideoEditAction('extend');
                        onChangeMode('video-edit');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#1F1C14] border border-[#E5A93B]/60 hover:border-[#E5A93B] text-xs font-medium text-[#E5A93B] flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تمديد الفيديو' : 'Extend Video'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadVideo(resultVideo)}
                      className="px-3 py-1.5 rounded-lg bg-[#1D1D24] hover:bg-[#272731] text-xs font-medium text-[#F5F5F7] flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تنزيل MP4' : 'Download MP4'}</span>
                    </button>
                  </div>
                </div>

                {/* Real-time Playback Speed & Color Grade Preview */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#1D1D24]">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#71717A]">
                      {isAr ? 'تدرّج الألوان:' : 'Color Grade:'}
                    </span>
                    <div className="flex items-center gap-1">
                      {COLOR_GRADES.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setGradeId(g.id)}
                          className={`px-2.5 py-1 rounded text-xs transition-colors ${
                            gradeId === g.id
                              ? 'bg-[#1D1D24] text-[#E5A93B]'
                              : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
                          }`}
                        >
                          {isAr ? g.ar : g.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums">
                    <span className="text-[#71717A] font-sans">
                      {isAr ? 'السرعة:' : 'Speed:'}
                    </span>
                    {[0.5, 1, 1.5].map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => setPlaybackRate(rate)}
                        className={`px-2 py-1 rounded transition-colors ${
                          playbackRate === rate
                            ? 'bg-[#1D1D24] text-[#F5F5F7]'
                            : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-sm text-[#D4D4D8] leading-relaxed">
                  {resultVideo.prompt}
                </p>
              </div>
            </>
          ) : (
            <div className="p-8 sm:p-10 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#26262F]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[#E5A93B] text-xs font-medium">
                    <Video className="w-4 h-4" />
                    <span>
                      {isAr
                        ? 'غرفة المونتاج وتوليد الفيديو'
                        : 'Video Studio & Editing Suite'}
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold text-[#F5F5F7]">
                    {isAr
                      ? `ولّد مقاطع حتى ${MAX_VIDEO_SECONDS} ثوانٍ، أو حرّك أي صورة ثابتة`
                      : `Generate clips up to ${MAX_VIDEO_SECONDS}s, or animate any still image`}
                  </h2>
                </div>
                <div className="text-xs text-[#A1A1AA] tabular-nums shrink-0">
                  {isAr
                    ? `رصيد يومي ${DAILY_FREE_UNITS} وحدة · ${MAX_VIDEO_SECONDS}ث = ${EIGHT_SECOND_VIDEO_UNITS} وحدات`
                    : `${DAILY_FREE_UNITS} daily units · ${MAX_VIDEO_SECONDS}s = ${EIGHT_SECOND_VIDEO_UNITS} units`}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {samples.map((sample) => (
                  <div
                    key={sample.title}
                    className="bg-[#0D0D10] border border-[#23232B] rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="aspect-video bg-[#08080A]">
                      <img
                        src={sample.img.url}
                        alt={sample.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 space-y-2.5">
                      <div className="text-sm font-semibold text-[#F5F5F7]">
                        {sample.title}
                      </div>
                      <p className="text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">
                        {sample.prompt}
                      </p>
                      <div className="flex items-center gap-3 pt-1 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            onChangeMode('text-to-video');
                            setPrompt(sample.prompt);
                          }}
                          className="text-[#E5A93B] hover:text-[#F5D08A] font-medium"
                        >
                          {isAr
                            ? 'استخدام كـ نص لفيديو'
                            : 'Use as Text to Video'}
                        </button>
                        <span aria-hidden="true" className="text-[#3F3F46]">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onChangeMode('image-to-video');
                            setStartFrameUrl(sample.img.url);
                            setStartFrameMime(sample.img.mimeType);
                            setPrompt(sample.prompt);
                          }}
                          className="text-[#D4D4D8] hover:text-[#F5F5F7]"
                        >
                          {isAr ? 'تحريك هذه الصورة' : 'Animate Image'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};