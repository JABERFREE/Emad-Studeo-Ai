import React from 'react';
import { Globe } from 'lucide-react';
import { StudioTab } from '../lib/types';
import {
  DAILY_FREE_UNITS,
  EIGHT_SECOND_VIDEO_UNITS,
  MAX_VIDEO_SECONDS,
  formatUnitsLabel,
} from '../lib/credits';
import { AppLang, UI_TEXT } from '../lib/i18n';

interface TopBarProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  unitsBalance: number;
  onOpenCredits: () => void;
  lang: AppLang;
  onToggleLang: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  unitsBalance,
  onOpenCredits,
  lang,
  onToggleLang,
}) => {
  const t = UI_TEXT[lang];
  const effectiveActive = activeTab === 'video-edit' ? 'text-to-video' : activeTab;

  const navItems: Array<{ id: StudioTab; label: string }> = [
    { id: 'text-to-image', label: t.navTextToImage },
    { id: 'image-edit', label: t.navImageEdit },
    { id: 'text-to-video', label: t.navTextToVideo },
    { id: 'image-to-video', label: t.navImageToVideo },
    { id: 'gallery', label: t.navGallery },
  ];

  const balanceText =
    lang === 'ar'
      ? `${formatUnitsLabel(unitsBalance)} · ${t.buyUnits}`
      : `${unitsBalance} ${unitsBalance === 1 ? 'Unit' : 'Units'} · ${t.buyUnits}`;

  const creditsTooltip =
    lang === 'ar'
      ? `رصيدك الحالي: ${formatUnitsLabel(unitsBalance)} · يتجدد يومياً بـ ${DAILY_FREE_UNITS} وحدة · فيديو حتى ${MAX_VIDEO_SECONDS} ثوانٍ (${EIGHT_SECOND_VIDEO_UNITS} وحدات)`
      : `Balance: ${unitsBalance} units · ${DAILY_FREE_UNITS} daily units · Video up to ${MAX_VIDEO_SECONDS}s (${EIGHT_SECOND_VIDEO_UNITS} units)`;

  return (
    <header className="sticky top-0 z-40 bg-[#0A0A0C]/95 backdrop-blur-md border-b border-[#26262F]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onSelectTab('text-to-image')}
          className="font-display text-xl font-bold tracking-tight text-[#F5F5F7] hover:text-[#E5A93B] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B] rounded"
        >
          {t.brand}
        </button>

        {/* Desktop Nav */}
        <nav
          aria-label={lang === 'ar' ? 'أقسام الاستوديو' : 'Studio sections'}
          className="hidden md:flex items-center gap-6 lg:gap-8 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = effectiveActive === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B] rounded ${
                  isActive
                    ? 'text-[#F5F5F7]'
                    : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#E5A93B]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Language Switcher + Credits CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            aria-label={lang === 'ar' ? 'Switch language to English' : 'التبديل إلى اللغة العربية'}
            className="px-3 py-2 text-xs font-medium bg-[#131317] hover:bg-[#1D1D24] text-[#F5F5F7] border border-[#26262F] hover:border-[#3A3A47] transition-colors rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-[#E5A93B]" />
            <span>{t.langToggleLabel}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCredits}
            title={creditsTooltip}
            aria-label={creditsTooltip}
            className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#E5A93B] text-[#0A0A0C] hover:bg-[#F0B84D] transition-colors rounded-lg whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F5F7]"
          >
            {balanceText}
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      <nav
        aria-label={lang === 'ar' ? 'تنقل الجوال' : 'Mobile navigation'}
        className="flex md:hidden items-center gap-1 overflow-x-auto px-4 pb-2.5 pt-0.5 text-xs font-medium border-t border-[#1D1D24]"
      >
        {navItems.map((item) => {
          const isActive = effectiveActive === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-3 py-1.5 rounded-md whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-[#1D1D24] text-[#E5A93B]'
                  : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};