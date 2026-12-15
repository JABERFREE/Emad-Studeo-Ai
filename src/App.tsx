import { useEffect, useState } from 'react';
import { Download, Loader2, Music, Volume2, VolumeX } from 'lucide-react';
import { CreditsModal } from './components/CreditsModal';
import { GalleryView } from './components/GalleryView';
import { ImageEditorPanel } from './components/ImageEditorPanel';
import { TextToImagePanel } from './components/TextToImagePanel';
import { TopBar } from './components/TopBar';
import { VideoStudioPanel } from './components/VideoStudioPanel';
import { ambientMusic } from './lib/ambientMusic';
import {
  DAILY_FREE_UNITS,
  EIGHT_SECOND_VIDEO_UNITS,
  MAX_VIDEO_SECONDS,
  loadCreditLedger,
  loadUnitsBalance,
  saveCreditLedger,
  saveUnitsBalance,
} from './lib/credits';
import { AppLang, applyDocumentLanguage, loadSavedLang } from './lib/i18n';
import { deleteMediaAsset, loadSavedAssets, saveMediaAsset } from './lib/storage';
import { CreditPack, CreditTransaction, MediaAsset, StudioTab } from './lib/types';

export default function App() {
  const [lang, setLang] = useState<AppLang>(() => loadSavedLang());
  const [activeTab, setActiveTab] = useState<StudioTab>('text-to-image');
  const [assets, setAssets] = useState<MediaAsset[]>([]);

  // Active asset handoffs between tools
  const [editorImageAsset, setEditorImageAsset] = useState<MediaAsset | null>(null);
  const [videoStartImage, setVideoStartImage] = useState<MediaAsset | null>(null);
  const [videoEditTarget, setVideoEditTarget] = useState<MediaAsset | null>(null);

  // Credits & daily balance state
  const [unitsBalance, setUnitsBalance] = useState<number>(() => loadUnitsBalance());
  const [transactions, setTransactions] = useState<CreditTransaction[]>(() =>
    loadCreditLedger()
  );
  const [creditsModalOpen, setCreditsModalOpen] = useState(false);
  const [requiredUnitsHint, setRequiredUnitsHint] = useState<number | null>(null);

  // Piano & Saxophone ambient studio music
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicVolume, setMusicVolume] = useState(0.32);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);

  useEffect(() => {
    applyDocumentLanguage(lang);
  }, [lang]);

  useEffect(() => {
    void loadSavedAssets().then(setAssets);
    return () => {
      ambientMusic.stop();
    };
  }, []);

  const handleToggleLang = () => {
    setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
  };

  const handleAssetCreated = (asset: MediaAsset) => {
    setAssets((prev) => [asset, ...prev]);
    void saveMediaAsset(asset);
  };

  const handleDeleteAsset = (id: string) => {
    setAssets((prev) => prev.filter((item) => item.id !== id));
    void deleteMediaAsset(id);
  };

  const handleOpenCredits = (requiredUnits?: number) => {
    setRequiredUnitsHint(requiredUnits ?? null);
    setCreditsModalOpen(true);
  };

  const handlePurchasePack = (pack: CreditPack) => {
    setUnitsBalance((prevBalance) => {
      const nextBalance = prevBalance + pack.units;
      saveUnitsBalance(nextBalance);
      return nextBalance;
    });

    setTransactions((prevLedger) => {
      const tx: CreditTransaction = {
        id: `tx_${Date.now()}`,
        type: 'purchase',
        units: pack.units,
        label:
          lang === 'ar'
            ? `شراء ${pack.name} (${pack.priceLabel})`
            : `Purchase ${pack.name} (${pack.priceLabel})`,
        timestamp: Date.now(),
      };
      const nextLedger = [tx, ...prevLedger];
      saveCreditLedger(nextLedger);
      return nextLedger;
    });

    setRequiredUnitsHint(null);
  };

  const handleSpendUnits = (units: number, reason: string) => {
    if (units <= 0) return;

    setUnitsBalance((prevBalance) => {
      const nextBalance = Math.max(0, prevBalance - units);
      saveUnitsBalance(nextBalance);
      return nextBalance;
    });

    setTransactions((prevLedger) => {
      const tx: CreditTransaction = {
        id: `tx_${Date.now()}`,
        type: 'spend',
        units,
        label: reason,
        timestamp: Date.now(),
      };
      const nextLedger = [tx, ...prevLedger];
      saveCreditLedger(nextLedger);
      return nextLedger;
    });
  };

  const handleSendImageToEdit = (asset: MediaAsset) => {
    setEditorImageAsset(asset);
    setActiveTab('image-edit');
  };

  const handleSendImageToVideo = (asset: MediaAsset) => {
    setVideoStartImage(asset);
    setActiveTab('image-to-video');
  };

  const handleSendVideoToEdit = (asset: MediaAsset) => {
    setVideoEditTarget(asset);
    setActiveTab('video-edit');
  };

  const handleToggleMusic = () => {
    const playing = ambientMusic.toggle();
    setMusicPlaying(playing);
  };

  const handleVolumeChange = (v: number) => {
    setMusicVolume(v);
    ambientMusic.setVolume(v);
  };

  const savedImages = assets.filter((a) => a.kind === 'image');
  const savedVideos = assets.filter((a) => a.kind === 'video');

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-[#F5F5F7] flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        unitsBalance={unitsBalance}
        onOpenCredits={() => handleOpenCredits()}
        lang={lang}
        onToggleLang={handleToggleLang}
      />

      {/* Quiet Studio Utility Strip: Pricing Policy + Piano & Saxophone Ambient Audio */}
      <div className="border-b border-[#1A1A22] bg-[#0D0D10]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="text-[#A1A1AA] flex flex-wrap items-center gap-2 tabular-nums">
            <span>
              {lang === 'ar'
                ? 'توليد الصور وتحريرها متاح مباشرة'
                : 'Image generation & editing available directly'}
            </span>
            <span aria-hidden="true" className="text-[#3F3F46]">
              ·
            </span>
            <span className="text-[#D4D4D8]">
              {lang === 'ar'
                ? `رصيد يومي ${DAILY_FREE_UNITS} وحدة · فيديو حتى ${MAX_VIDEO_SECONDS} ثوانٍ (${EIGHT_SECOND_VIDEO_UNITS} وحدات)`
                : `${DAILY_FREE_UNITS} daily units · Video up to ${MAX_VIDEO_SECONDS}s (${EIGHT_SECOND_VIDEO_UNITS} units)`}
            </span>
          </div>

          {/* Piano & Saxophone Studio Soundtrack Control */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleToggleMusic}
              className={`flex items-center gap-2 px-3 py-1 rounded-md border text-xs transition-colors whitespace-nowrap ${
                musicPlaying
                  ? 'bg-[#1F1C14] border-[#E5A93B]/60 text-[#E5A93B]'
                  : 'bg-[#131317] border-[#26262F] text-[#A1A1AA] hover:text-[#F5F5F7]'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span>
                {lang === 'ar'
                  ? musicPlaying
                    ? 'إيقاف موسيقى البيانو والسكسفون'
                    : 'موسيقى بيانو وسكسفون'
                  : musicPlaying
                    ? 'Stop Piano & Saxophone'
                    : 'Piano & Saxophone'}
              </span>
            </button>

            {musicPlaying && (
              <div className="hidden sm:flex items-center gap-2">
                {musicVolume === 0 ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#71717A]" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#E5A93B]" />
                )}
                <input
                  type="range"
                  min={0}
                  max={0.8}
                  step={0.05}
                  value={musicVolume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  aria-label={lang === 'ar' ? 'مستوى صوت الموسيقى' : 'Music volume'}
                  className="w-20 studio-slider"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Studio Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'text-to-image' && (
          <TextToImagePanel
            onAssetCreated={handleAssetCreated}
            onSendToEdit={handleSendImageToEdit}
            onSendToVideo={handleSendImageToVideo}
          />
        )}

        {activeTab === 'image-edit' && (
          <ImageEditorPanel
            initialAsset={editorImageAsset}
            availableImages={savedImages}
            onAssetCreated={handleAssetCreated}
            onSendToVideo={handleSendImageToVideo}
          />
        )}

        {(activeTab === 'text-to-video' ||
          activeTab === 'image-to-video' ||
          activeTab === 'video-edit') && (
          <VideoStudioPanel
            mode={activeTab}
            onChangeMode={setActiveTab}
            initialStartImage={videoStartImage}
            initialVideoAsset={videoEditTarget}
            availableImages={savedImages}
            availableVideos={savedVideos}
            unitsBalance={unitsBalance}
            onSpendUnits={handleSpendUnits}
            onOpenCredits={(req) => handleOpenCredits(req)}
            onAssetCreated={handleAssetCreated}
          />
        )}

        {activeTab === 'gallery' && (
          <GalleryView
            assets={assets}
            onDeleteAsset={handleDeleteAsset}
            onEditImage={handleSendImageToEdit}
            onAnimateImage={handleSendImageToVideo}
            onEditVideo={handleSendVideoToEdit}
          />
        )}
      </main>

      {/* Quiet Studio Footer */}
      <footer className="border-t border-[#1A1A22] mt-auto">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#71717A]">
          <div>
            {lang === 'ar'
              ? 'مرسم — استوديو توليد وتحرير الصور والفيديو بالذكاء الاصطناعي'
              : 'Marsam — AI Image & Video Generation and Editing Studio'}
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('text-to-image')}
              className="hover:text-[#D4D4D8] transition-colors"
            >
              {lang === 'ar' ? 'توليد الصور' : 'Text to Image'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('text-to-video')}
              className="hover:text-[#D4D4D8] transition-colors"
            >
              {lang === 'ar' ? 'توليد الفيديو' : 'Text to Video'}
            </button>
            <button
              type="button"
              onClick={() => handleOpenCredits()}
              className="hover:text-[#D4D4D8] transition-colors"
            >
              {lang === 'ar' ? 'شراء الوحدات' : 'Buy Units'}
            </button>
            <button
              type="button"
              disabled={downloadingZip}
              onClick={async () => {
                if (downloadingZip) return;
                setDownloadingZip(true);
                setZipError(null);
                try {
                  const res = await fetch('/api/download-source');
                  if (!res.ok) {
                    throw new Error(
                      lang === 'ar'
                        ? 'تعذر تحميل الملف المضغوط من الخادم.'
                        : 'Failed to download archive from server.'
                    );
                  }
                  const buffer = await res.arrayBuffer();
                  const bytes = new Uint8Array(buffer);
                  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
                    throw new Error(
                      lang === 'ar'
                        ? 'الملف المستلم غير صالح كأرشيف ZIP.'
                        : 'Received file is not a valid ZIP archive.'
                    );
                  }
                  const blob = new Blob([buffer], { type: 'application/zip' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'marsam-studio-source.zip';
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
                } catch (err) {
                  setZipError(
                    err instanceof Error
                      ? err.message
                      : lang === 'ar'
                        ? 'تعذر تنزيل الملف المضغوط.'
                        : 'Failed to download ZIP file.'
                  );
                } finally {
                  setDownloadingZip(false);
                }
              }}
              className="text-[#E5A93B] hover:text-[#F5D08A] disabled:opacity-50 font-medium transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
            >
              {downloadingZip ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {downloadingZip
                  ? lang === 'ar'
                    ? 'جارٍ تجهيز الملف...'
                    : 'Preparing archive...'
                  : lang === 'ar'
                    ? 'تنزيل جميع الأكواد (ZIP)'
                    : 'Download Source (ZIP)'}
              </span>
            </button>
          </div>
          {zipError && (
            <div className="w-full text-red-400 text-xs">{zipError}</div>
          )}
        </div>
      </footer>

      <CreditsModal
        isOpen={creditsModalOpen}
        onClose={() => {
          setCreditsModalOpen(false);
          setRequiredUnitsHint(null);
        }}
        unitsBalance={unitsBalance}
        transactions={transactions}
        requiredUnitsHint={requiredUnitsHint}
        onPurchasePack={handlePurchasePack}
      />
    </div>
  );
}