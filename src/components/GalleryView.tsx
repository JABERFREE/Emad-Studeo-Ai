import React, { useMemo, useState } from 'react';
import {
  Download,
  Film,
  Search,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import { formatSecondsLabel } from '../lib/credits';
import { SHOWCASE_ASSETS } from '../lib/showcase';
import { MediaAsset } from '../lib/types';

interface GalleryViewProps {
  assets: MediaAsset[];
  onDeleteAsset: (id: string) => void;
  onEditImage: (asset: MediaAsset) => void;
  onAnimateImage: (asset: MediaAsset) => void;
  onEditVideo: (asset: MediaAsset) => void;
}

export const GalleryView: React.FC<GalleryViewProps> = ({
  assets,
  onDeleteAsset,
  onEditImage,
  onAnimateImage,
  onEditVideo,
}) => {
  const [filter, setFilter] = useState<'all' | 'image' | 'video'>('all');
  const [query, setQuery] = useState('');
  const [lightboxAsset, setLightboxAsset] = useState<MediaAsset | null>(null);

  const combinedAssets = useMemo(() => {
    const all = [...assets, ...SHOWCASE_ASSETS];
    return all.filter((item) => {
      if (filter !== 'all' && item.kind !== filter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const inPrompt = item.prompt.toLowerCase().includes(q);
        const inTitle = (item.title || '').toLowerCase().includes(q);
        return inPrompt || inTitle;
      }
      return true;
    });
  }, [assets, filter, query]);

  const handleDownload = (asset: MediaAsset) => {
    const link = document.createElement('a');
    link.href = asset.url;
    link.download = `marsam-${asset.kind}-${asset.id}.${asset.kind === 'video' ? 'mp4' : 'png'}`;
    link.click();
  };

  return (
    <div className="space-y-6">
      {/* Gallery Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#26262F]">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F5F7]">معرض الأعمال</h1>
          <p className="text-xs text-[#A1A1AA] mt-1 tabular-nums">
            {assets.length} عمل محفوظ محلياً · {SHOWCASE_ASSETS.length} عينات استوديو
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented Filter Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#131317] border border-[#26262F]">
            {[
              { id: 'all' as const, label: 'الكل' },
              { id: 'image' as const, label: 'الصور' },
              { id: 'video' as const, label: 'الفيديو' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-[#1D1D24] text-[#F5F5F7]'
                    : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#71717A] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث في الأوصاف..."
              className="w-56 pr-9 pl-3 py-2 rounded-lg bg-[#131317] border border-[#26262F] focus:border-[#E5A93B] focus:outline-none text-xs text-[#F5F5F7] placeholder:text-[#52525B]"
            />
          </div>
        </div>
      </div>

      {/* Grid */}
      {combinedAssets.length === 0 ? (
        <div className="py-20 text-center bg-[#131317] border border-[#26262F] rounded-xl space-y-2">
          <div className="text-sm font-medium text-[#F5F5F7]">لا توجد نتائج مطابقة</div>
          <p className="text-xs text-[#A1A1AA]">
            جرّب تغيير الفلتر أو إنشاء صورة أو فيديو جديد من الاستوديو
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {combinedAssets.map((item) => (
            <div
              key={item.id}
              className="group bg-[#131317] border border-[#26262F] rounded-xl overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => setLightboxAsset(item)}
                className="relative aspect-video bg-[#08080A] overflow-hidden text-right block w-full"
              >
                {item.kind === 'video' ? (
                  <video
                    src={item.url}
                    muted
                    loop
                    playsInline
                    onMouseEnter={(e) => {
                      void e.currentTarget.play();
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.pause();
                    }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={item.url}
                    alt={item.title || item.prompt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                )}
              </button>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="text-[11px] text-[#A1A1AA] flex items-center gap-1.5 tabular-nums">
                    <span>{item.kind === 'video' ? 'فيديو' : 'صورة'}</span>
                    {item.durationSeconds && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatSecondsLabel(item.durationSeconds)}</span>
                      </>
                    )}
                    {item.aspectRatio && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{item.aspectRatio}</span>
                      </>
                    )}
                    {item.isShowcase && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#E5A93B]">عينة استوديو</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-[#D4D4D8] line-clamp-2 leading-relaxed">
                    {item.title ? `${item.title} — ${item.prompt}` : item.prompt}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#1F1F27] text-xs">
                  <div className="flex items-center gap-3">
                    {item.kind === 'image' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditImage(item)}
                          className="text-[#D4D4D8] hover:text-[#F5F5F7] transition-colors"
                        >
                          تحرير
                        </button>
                        <button
                          type="button"
                          onClick={() => onAnimateImage(item)}
                          className="text-[#E5A93B] hover:text-[#F5D08A] font-medium transition-colors"
                        >
                          تحويل لفيديو
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onEditVideo(item)}
                        className="text-[#E5A93B] hover:text-[#F5D08A] font-medium transition-colors"
                      >
                        تعديل وتمديد
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDownload(item)}
                      aria-label="تنزيل"
                      className="p-1.5 rounded-md text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#1D1D24] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    {!item.isShowcase && (
                      <button
                        type="button"
                        onClick={() => onDeleteAsset(item.id)}
                        aria-label="حذف"
                        className="p-1.5 rounded-md text-[#A1A1AA] hover:text-red-400 hover:bg-[#1D1D24] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxAsset && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-5xl bg-[#131317] border border-[#26262F] rounded-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-[#26262F] flex items-center justify-between gap-4">
              <div className="text-xs text-[#A1A1AA] flex items-center gap-2 tabular-nums">
                <span>{lightboxAsset.kind === 'video' ? 'فيديو' : 'صورة'}</span>
                {lightboxAsset.durationSeconds && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{formatSecondsLabel(lightboxAsset.durationSeconds)}</span>
                  </>
                )}
                {lightboxAsset.aspectRatio && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{lightboxAsset.aspectRatio}</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightboxAsset(null)}
                aria-label="إغلاق المعاينة"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#1D1D24]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 bg-[#060608] flex items-center justify-center p-4 overflow-hidden min-h-[340px]">
              {lightboxAsset.kind === 'video' ? (
                <video
                  src={lightboxAsset.url}
                  controls
                  autoPlay
                  loop
                  className="max-w-full max-h-[66vh] object-contain"
                />
              ) : (
                <img
                  src={lightboxAsset.url}
                  alt={lightboxAsset.prompt}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-[66vh] object-contain"
                />
              )}
            </div>

            <div className="p-5 border-t border-[#26262F] flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-[#D4D4D8] max-w-2xl leading-relaxed">
                {lightboxAsset.prompt}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                {lightboxAsset.kind === 'image' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onEditImage(lightboxAsset);
                        setLightboxAsset(null);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-[#1D1D24] hover:bg-[#272731] text-xs font-medium text-[#F5F5F7] flex items-center gap-1.5"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>تحرير</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onAnimateImage(lightboxAsset);
                        setLightboxAsset(null);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-[#E5A93B] text-[#0A0A0C] hover:bg-[#F0B84D] text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>تحويل لفيديو</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onEditVideo(lightboxAsset);
                      setLightboxAsset(null);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#E5A93B] text-[#0A0A0C] hover:bg-[#F0B84D] text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>تعديل وتمديد</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDownload(lightboxAsset)}
                  className="px-3.5 py-2 rounded-lg bg-[#1D1D24] hover:bg-[#272731] text-xs font-medium text-[#F5F5F7] flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تنزيل</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
