import React, { useEffect } from 'react';
import { Lock } from 'lucide-react';
import {
  EIGHT_SECOND_VIDEO_UNITS,
  MAX_VIDEO_SECONDS,
  UNITS_PER_SECOND,
  calculateVideoUnitsCost,
  formatSecondsLabel,
  formatUnitsLabel,
} from '../lib/credits';
import { AppLang } from '../lib/i18n';

interface DurationPricingControlProps {
  lang?: AppLang;
  duration: number;
  minSeconds?: number;
  maxSeconds?: number;
  unitsBalance: number;
  onChangeDuration: (seconds: number) => void;
  onOpenCredits: (requiredUnits: number) => void;
}

export const DurationPricingControl: React.FC<DurationPricingControlProps> = ({
  lang = 'ar',
  duration,
  minSeconds = 3,
  maxSeconds = MAX_VIDEO_SECONDS,
  unitsBalance,
  onChangeDuration,
  onOpenCredits,
}) => {
  const isAr = lang === 'ar';

  const effectiveMax = Math.min(maxSeconds, MAX_VIDEO_SECONDS);
  const effectiveMin = Math.min(minSeconds, effectiveMax);
  const clampedDuration = Math.max(
    effectiveMin,
    Math.min(effectiveMax, duration)
  );

  useEffect(() => {
    if (duration > effectiveMax) {
      onChangeDuration(effectiveMax);
    } else if (duration < effectiveMin) {
      onChangeDuration(effectiveMin);
    }
  }, [duration, effectiveMin, effectiveMax, onChangeDuration]);

  const cost = calculateVideoUnitsCost(clampedDuration);
  const insufficient = cost > unitsBalance;

  const presets = [3, 4, 5, 6, 7, 8].filter(
    (s) => s >= effectiveMin && s <= effectiveMax
  );

  const formatDurationText = (sec: number) =>
    isAr ? formatSecondsLabel(sec) : `${sec}s`;

  const formatUnitsText = (units: number) =>
    isAr
      ? formatUnitsLabel(units)
      : `${units} ${units === 1 ? 'unit' : 'units'}`;

  return (
    <div className="space-y-3 pt-4 border-t border-[#26262F]">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="video-duration-slider"
          className="text-sm font-medium text-[#F5F5F7]"
        >
          {isAr
            ? `مدة الفيديو (حتى ${effectiveMax} ثوانٍ)`
            : `Video Duration (up to ${effectiveMax}s)`}
        </label>
        <div className="text-xs tabular-nums flex items-center gap-2">
          <span className="font-semibold text-[#F5F5F7]">
            {formatDurationText(clampedDuration)}
          </span>
          <span aria-hidden="true" className="text-[#52525B]">
            ·
          </span>
          <span
            className={
              insufficient
                ? 'text-amber-400 font-medium'
                : 'text-[#E5A93B] font-medium'
            }
          >
            {formatUnitsText(cost)}
          </span>
        </div>
      </div>

      {/* Quick preset buttons */}
      <div className="grid grid-cols-6 gap-1.5">
        {presets.map((sec) => {
          const active = clampedDuration === sec;
          const secCost = calculateVideoUnitsCost(sec);
          return (
            <button
              key={sec}
              type="button"
              onClick={() => onChangeDuration(sec)}
              className={`py-2 px-1 rounded-lg border text-xs font-medium transition-colors tabular-nums flex flex-col items-center justify-center gap-0.5 ${
                active
                  ? 'bg-[#1F1C14] border-[#E5A93B] text-[#F5F5F7]'
                  : 'bg-[#0F0F13] border-[#26262F] text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-[#3A3A47]'
              }`}
            >
              <span>{isAr ? `${sec}ث` : `${sec}s`}</span>
              <span className="text-[10px] text-[#E5A93B]">
                {isAr ? `${secCost} و` : `${secCost}u`}
              </span>
            </button>
          );
        })}
      </div>

      {/* Fine slider */}
      <div className="space-y-1.5">
        <input
          id="video-duration-slider"
          type="range"
          min={effectiveMin}
          max={effectiveMax}
          step={1}
          value={clampedDuration}
          onChange={(e) => onChangeDuration(Number(e.target.value))}
          className="w-full studio-slider"
        />
        <div className="flex items-center justify-between text-[11px] text-[#71717A] tabular-nums">
          <span>
            {isAr ? `${effectiveMin} ثوانٍ` : `${effectiveMin}s`}
          </span>
          <span className="text-[#E5A93B]/90">
            {isAr
              ? `${effectiveMax} ثوانٍ = ${EIGHT_SECOND_VIDEO_UNITS} وحدات`
              : `${effectiveMax}s = ${EIGHT_SECOND_VIDEO_UNITS} units`}
          </span>
          <span>
            {isAr ? `${effectiveMax} ثوانٍ` : `${effectiveMax}s`}
          </span>
        </div>
      </div>

      {/* Transparent breakdown */}
      <div className="space-y-2">
        <p className="text-xs text-[#A1A1AA] leading-relaxed tabular-nums">
          {isAr ? (
            <>
              مدة {formatSecondsLabel(clampedDuration)} × {UNITS_PER_SECOND}{' '}
              وحدة/ثانية ={' '}
              <span className="text-[#F5F5F7] font-medium">
                {formatUnitsLabel(cost)}
              </span>{' '}
              (فيديو {effectiveMax} ثوانٍ يستهلك {EIGHT_SECOND_VIDEO_UNITS}{' '}
              وحدات).
            </>
          ) : (
            <>
              {clampedDuration}s × {UNITS_PER_SECOND} units/s ={' '}
              <span className="text-[#F5F5F7] font-medium">
                {formatUnitsText(cost)}
              </span>{' '}
              ({effectiveMax}s video uses {EIGHT_SECOND_VIDEO_UNITS} units).
            </>
          )}
        </p>
        {insufficient && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#E5A93B]/10 border border-[#E5A93B]/35 text-xs">
            <div className="flex items-center gap-2 text-[#F5D08A]">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular-nums">
                {isAr
                  ? `رصيدك الحالي (${formatUnitsLabel(unitsBalance)}) غير كافٍ لهذه المدة`
                  : `Current balance (${formatUnitsText(unitsBalance)}) is not enough for this duration`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenCredits(cost)}
              className="text-[#E5A93B] hover:text-[#F5D08A] font-semibold underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {isAr ? 'شراء وحدات' : 'Buy Units'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};