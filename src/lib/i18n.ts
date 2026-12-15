export type AppLang = 'ar' | 'en';

const LANG_KEY = 'marsam_lang_v1';

export function loadSavedLang(): AppLang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'en' ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}

export function applyDocumentLanguage(lang: AppLang): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore storage errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }
}

export const UI_TEXT = {
  ar: {
    brand: 'مرسم',
    navTextToImage: 'كتابة لصورة',
    navImageEdit: 'تحرير الصور',
    navTextToVideo: 'كتابة لفيديو',
    navImageToVideo: 'صورة لفيديو',
    navGallery: 'المعرض',
    buyUnits: 'شراء وحدات',
    langToggleLabel: 'English',
    dailyRenewal: 'يتجدد يومياً',
    maxDurationNote: 'الحد الأقصى للفيديو 8 ثوانٍ (12 وحدة)',
  },
  en: {
    brand: 'Marsam',
    navTextToImage: 'Text to Image',
    navImageEdit: 'Image Edit',
    navTextToVideo: 'Text to Video',
    navImageToVideo: 'Image to Video',
    navGallery: 'Gallery',
    buyUnits: 'Buy Units',
    langToggleLabel: 'العربية',
    dailyRenewal: 'Renews daily',
    maxDurationNote: 'Max video duration 8s (12 units)',
  },
} as const;