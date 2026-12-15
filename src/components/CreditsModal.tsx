import React, { useEffect, useState } from 'react';
import { Check, Coins, RefreshCw, X } from 'lucide-react';
import {
  CREDIT_PACKS,
  DAILY_FREE_UNITS,
  EIGHT_SECOND_VIDEO_UNITS,
  MAX_VIDEO_SECONDS,
  calculateVideoUnitsCost,
  formatSecondsLabel,
  formatUnitsLabel,
} from '../lib/credits';
import { AppLang } from '../lib/i18n';
import { CreditPack, CreditTransaction } from '../lib/types';

interface CreditsModalProps {
  lang?: AppLang;
  isOpen: boolean;
  onClose: () => void;
  unitsBalance: number;
  transactions: CreditTransaction[];
  requiredUnitsHint?: number | null;
  onPurchasePack: (pack: CreditPack) => void;
}

const PACK_TRANSLATIONS: Record<
  string,
  { arName?: string; enName?: string; arSubtitle?: string; enSubtitle?: string }
> = {
  starter: {
    arName: 'باقة البداية',
    enName: 'Starter Pack',
    arSubtitle: 'مثالية لتجربة المشاهد القصيرة وتحريك الصور',
    enSubtitle: 'Ideal for testing short scenes and animating images',
  },
  creator: {
    arName: 'باقة صانع المحتوى',
    enName: 'Creator Pack',
    arSubtitle: 'مصممة للمشاهد المتعددة والتمديد والتجارب اليومية',
    enSubtitle: 'Built for multi-scene renders, extensions, and daily runs',
  },
  studio: {
    arName: 'باقة الاستوديو',
    enName: 'Studio Pack',
    arSubtitle: 'رصيد موسّع للإنتاج المتواصل ومشاريع الفيديو الكاملة',
    enSubtitle: 'Extended balance for continuous production and full sequences',
  },
};

export const CreditsModal: React.FC<CreditsModalProps> = ({
  lang = 'ar',
  isOpen,
  onClose,
  unitsBalance,
  transactions,
  requiredUnitsHint,
  onPurchasePack,
}) => {
  const isAr = lang === 'ar';

  const [selectedPack, setSelectedPack] = useState<CreditPack>(
    () => CREDIT_PACKS[1] ?? CREDIT_PACKS[0]
  );
  const [justPurchased, setJustPurchased] = useState<string | null>(null);

  useEffect(() => {
    if (
      !CREDIT_PACKS.some((p) => p.id === selectedPack.id) &&
      CREDIT_PACKS.length > 0
    ) {
      setSelectedPack(CREDIT_PACKS[1] ?? CREDIT_PACKS[0]);
    }
  }, [selectedPack.id]);

  if (!isOpen) return null;

  const eightSecondCost = calculateVideoUnitsCost(MAX_VIDEO_SECONDS);
  const sixSecondCost = calculateVideoUnitsCost(6);
  const fiveSecondCost = calculateVideoUnitsCost(5);

  const formatUnitsText = (units: number) =>
    isAr
      ? formatUnitsLabel(units)
      : `${units} ${units === 1 ? 'unit' : 'units'}`;

  const formatDurationText = (sec: number) =>
    isAr ? formatSecondsLabel(sec) : `${sec}s`;

  const getPackName = (pack: CreditPack) => {
    const tr = PACK_TRANSLATIONS[pack.id];
    return isAr ? tr?.arName || pack.name : tr?.enName || pack.name;
  };

  const getPackSubtitle = (pack: CreditPack) => {
    const tr = PACK_TRANSLATIONS[pack.id];
    return isAr
      ? tr?.arSubtitle || pack.subtitle
      : tr?.enSubtitle || pack.subtitle;
  };

  const handleConfirmPurchase = () => {
    if (!selectedPack) return;
    const displayName = getPackName(selectedPack);
    onPurchasePack(selectedPack);
    setJustPurchased(displayName);
    window.setTimeout(() => {
      setJustPurchased(null);
    }, 2600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#131317] border border-[#26262F] rounded-xl text-[#F5F5F7]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#26262F]">
          <div>
            <h2
              id="credits-modal-title"
              className="text-xl font-bold text-[#F5F5F7]"
            >
              {isAr
                ? 'متجر الوحدات ورصيد التوليد'
                : 'Units Store & Generation Balance'}
            </h2>
            <p className="text-sm text-[#A1A1AA] mt-1 tabular-nums">
              {isAr ? (
                <>
                  رصيد يومي متجدد بـ {formatUnitsLabel(DAILY_FREE_UNITS)} · مدة
                  الفيديو حتى {formatSecondsLabel(MAX_VIDEO_SECONDS)} (كل{' '}
                  {MAX_VIDEO_SECONDS} ثوانٍ ={' '}
                  <span className="text-[#F5F5F7] font-medium">
                    {formatUnitsLabel(eightSecondCost)}
                  </span>
                  )
                </>
              ) : (
                <>
                  Daily free renewal of {DAILY_FREE_UNITS} units · Video up to{' '}
                  {MAX_VIDEO_SECONDS}s (every {MAX_VIDEO_SECONDS}s ={' '}
                  <span className="text-[#F5F5F7] font-medium">
                    {formatUnitsText(eightSecondCost)}
                  </span>
                  )
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق النافذة' : 'Close modal'}
            className="w-10 h-10 flex items-center justify-center rounded-lg text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#1D1D24] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Current Balance Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#26262F]">
            <div>
              <div className="text-xs text-[#A1A1AA] flex items-center gap-1.5">
                <span>{isAr ? 'رصيدك الحالي' : 'Current Balance'}</span>
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                  <RefreshCw className="w-3 h-3" />
                  {isAr
                    ? `يتجدد يومياً (${DAILY_FREE_UNITS} وحدة)`
                    : `Daily reset (${DAILY_FREE_UNITS} units)`}
                </span>
              </div>
              <div className="text-3xl font-bold text-[#F5F5F7] mt-1 tabular-nums flex items-baseline gap-2">
                <span>{unitsBalance}</span>
                <span className="text-sm font-normal text-[#A1A1AA]">
                  {isAr ? 'وحدة' : unitsBalance === 1 ? 'unit' : 'units'}
                </span>
              </div>
            </div>

            <div
              className={`text-xs text-[#A1A1AA] space-y-1 tabular-nums ${
                isAr ? 'text-right' : 'text-left'
              }`}
            >
              <div>
                {isAr
                  ? `تجديد يومي: ${DAILY_FREE_UNITS} وحدة كل يوم`
                  : `Daily free renewal: ${DAILY_FREE_UNITS} units/day`}
              </div>
              <div>
                {isAr
                  ? `5 ثوانٍ = ${fiveSecondCost} وحدات · 6 ثوانٍ = ${sixSecondCost} وحدات · ${MAX_VIDEO_SECONDS} ثوانٍ = ${EIGHT_SECOND_VIDEO_UNITS} وحدات`
                  : `5s = ${fiveSecondCost} units · 6s = ${sixSecondCost} units · ${MAX_VIDEO_SECONDS}s = ${EIGHT_SECOND_VIDEO_UNITS} units`}
              </div>
            </div>
          </div>

          {requiredUnitsHint && requiredUnitsHint > unitsBalance && (
            <div className="px-4 py-3 rounded-lg bg-[#E5A93B]/10 border border-[#E5A93B]/40 text-sm text-[#F5D08A]">
              {isAr ? (
                <>
                  تحتاج إلى{' '}
                  <strong className="tabular-nums font-semibold">
                    {formatUnitsLabel(requiredUnitsHint)}
                  </strong>{' '}
                  لهذه المدة (ينقصك{' '}
                  <strong className="tabular-nums font-semibold">
                    {formatUnitsLabel(requiredUnitsHint - unitsBalance)}
                  </strong>
                  ). اختر باقة أدناه لإضافة الرصيد فوراً.
                </>
              ) : (
                <>
                  You need{' '}
                  <strong className="tabular-nums font-semibold">
                    {formatUnitsText(requiredUnitsHint)}
                  </strong>{' '}
                  for this duration (
                  <strong className="tabular-nums font-semibold">
                    {formatUnitsText(requiredUnitsHint - unitsBalance)}
                  </strong>{' '}
                  short). Pick a pack below to top up immediately.
                </>
              )}
            </div>
          )}

          {justPurchased && (
            <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-sm text-emerald-300">
              <Check className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? `تمت إضافة ${justPurchased} إلى رصيدك بنجاح. يمكنك التوليد الآن.`
                  : `${justPurchased} was added to your balance. You can generate now.`}
              </span>
            </div>
          )}

          {/* Pack Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {CREDIT_PACKS.map((pack) => {
              const isSelected = selectedPack?.id === pack.id;
              const eightSecVideosCount = Math.floor(
                pack.units / EIGHT_SECOND_VIDEO_UNITS
              );
              const packTitle = getPackName(pack);
              const packDesc = getPackSubtitle(pack);
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => setSelectedPack(pack)}
                  className={`p-5 rounded-xl border transition-colors flex flex-col justify-between gap-4 ${
                    isAr ? 'text-right' : 'text-left'
                  } ${
                    isSelected
                      ? 'bg-[#1B1A16] border-[#E5A93B]'
                      : 'bg-[#0F0F13] border-[#26262F] hover:border-[#3A3A47]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-semibold text-[#F5F5F7]">
                        {packTitle}
                      </span>
                      {pack.featured && (
                        <span className="text-xs font-medium text-[#E5A93B] whitespace-nowrap">
                          {isAr ? 'الأكثر طلباً' : 'Most Popular'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#A1A1AA] mt-1.5 leading-relaxed">
                      {packDesc}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#26262F] space-y-1">
                    <div className="flex items-baseline justify-between">
                      <span className="text-2xl font-bold text-[#F5F5F7] tabular-nums">
                        {pack.units}{' '}
                        <span className="text-xs font-normal text-[#A1A1AA]">
                          {isAr ? 'وحدة' : 'units'}
                        </span>
                      </span>
                      <span className="text-base font-semibold text-[#E5A93B] font-mono tabular-nums">
                        {pack.priceLabel}
                      </span>
                    </div>
                    <div className="text-xs text-[#A1A1AA] tabular-nums">
                      {isAr
                        ? `يكفي حتى ${eightSecVideosCount} مقاطع بمدة ${formatDurationText(MAX_VIDEO_SECONDS)}`
                        : `Up to ${eightSecVideosCount} clips at ${MAX_VIDEO_SECONDS}s`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Checkout Action Bar */}
          {selectedPack && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="text-xs text-[#A1A1AA]">
                {isAr ? 'الباقة المختارة:' : 'Selected pack:'}{' '}
                <span className="text-[#F5F5F7] font-medium">
                  {getPackName(selectedPack)} ({formatUnitsText(selectedPack.units)} ·{' '}
                  {selectedPack.priceLabel})
                </span>
              </div>
              <button
                type="button"
                onClick={handleConfirmPurchase}
                className="px-6 py-2.5 rounded-lg bg-[#E5A93B] text-[#0A0A0C] hover:bg-[#F0B84D] font-semibold text-sm transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Coins className="w-4 h-4" />
                <span>
                  {isAr
                    ? `إتمام شراء ${selectedPack.units} وحدة`
                    : `Buy ${selectedPack.units} Units`}
                </span>
              </button>
            </div>
          )}

          {/* Transaction Ledger */}
          {transactions.length > 0 && (
            <div className="pt-5 border-t border-[#26262F]">
              <h3 className="text-sm font-semibold text-[#F5F5F7] mb-3">
                {isAr ? 'سجل الوحدات' : 'Units History'}
              </h3>
              <div className="divide-y divide-[#1F1F27] max-h-44 overflow-y-auto">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="py-2.5 flex items-center justify-between gap-4 text-xs"
                  >
                    <div className="text-[#D4D4D8] truncate">{tx.label}</div>
                    <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums">
                      <span className="text-[#71717A]">
                        {new Date(tx.timestamp).toLocaleTimeString(
                          isAr ? 'ar-EG' : 'en-US',
                          {
                            hour: '2-digit',
                            minute: '2-digit',
                          }
                        )}
                      </span>
                      <span
                        className={
                          tx.type === 'purchase'
                            ? 'text-emerald-400 font-medium'
                            : 'text-[#E5A93B] font-medium'
                        }
                      >
                        {tx.type === 'purchase' ? `+${tx.units}` : `-${tx.units}`}
                      </span>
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