import { CreditPack, CreditTransaction } from './types';

export const MAX_VIDEO_SECONDS = 8;
export const DEFAULT_VIDEO_SECONDS = 8;
export const EIGHT_SECOND_VIDEO_UNITS = 12;
export const UNITS_PER_SECOND = EIGHT_SECOND_VIDEO_UNITS / MAX_VIDEO_SECONDS; // 1.5 وحدة/ثانية
export const DAILY_FREE_UNITS = 50;

export const CREDIT_PACKS: CreditPack[] = [
  {
    id: 'starter-200',
    name: 'باقة البداية (مستوحاة من Plus)',
    subtitle: '200 وحدة إضافية — تولّد حتى 16 فيديو بمدة 8 ثوانٍ',
    units: 200,
    priceLabel: '$4.99',
    extraSecondsEstimate: 133,
  },
  {
    id: 'studio-1000',
    name: 'باقة الاستوديو (مستوحاة من Pro)',
    subtitle: '1,000 وحدة إضافية — تولّد حتى 83 فيديو بمدة 8 ثوانٍ',
    units: 1000,
    priceLabel: '$19.99',
    extraSecondsEstimate: 666,
    featured: true,
  },
  {
    id: 'cinema-5000',
    name: 'باقة الإنتاج السينمائي (مستوحاة من Ultra)',
    subtitle: '5,000 وحدة إضافية — تولّد حتى 416 فيديو بمدة 8 ثوانٍ',
    units: 5000,
    priceLabel: '$69.99',
    extraSecondsEstimate: 3333,
  },
];

export function calculateVideoUnitsCost(durationSeconds: number): number {
  const clampedSeconds = Math.max(1, Math.min(MAX_VIDEO_SECONDS, durationSeconds));
  if (clampedSeconds === MAX_VIDEO_SECONDS) return EIGHT_SECOND_VIDEO_UNITS;
  return Math.max(1, Math.ceil(clampedSeconds * UNITS_PER_SECOND));
}

export function formatUnitsLabel(units: number): string {
  if (units === 0) return '0 وحدة';
  if (units === 1) return 'وحدة واحدة';
  if (units === 2) return 'وحدتان';
  if (units >= 3 && units <= 10) return `${units} وحدات`;
  return `${units} وحدة`;
}

export function formatSecondsLabel(seconds: number): string {
  if (seconds === 1) return 'ثانية واحدة';
  if (seconds === 2) return 'ثانيتان';
  if (seconds >= 3 && seconds <= 10) return `${seconds} ثوانٍ`;
  return `${seconds} ثانية`;
}

const BALANCE_KEY = 'marsam_units_balance_v1';
const LEDGER_KEY = 'marsam_units_ledger_v1';
const LAST_DAILY_RESET_KEY = 'marsam_daily_reset_date_v1';

function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function loadUnitsBalance(): number {
  try {
    const today = getTodayDateKey();
    const lastReset = localStorage.getItem(LAST_DAILY_RESET_KEY);
    const rawBalance = localStorage.getItem(BALANCE_KEY);
    const currentBalance =
      rawBalance !== null && Number.isFinite(Number(rawBalance)) && Number(rawBalance) >= 0
        ? Math.floor(Number(rawBalance))
        : 0;

    if (lastReset !== today) {
      const renewedBalance = Math.max(currentBalance, DAILY_FREE_UNITS);
      localStorage.setItem(LAST_DAILY_RESET_KEY, today);
      localStorage.setItem(BALANCE_KEY, String(renewedBalance));
      return renewedBalance;
    }

    return currentBalance;
  } catch {
    return DAILY_FREE_UNITS;
  }
}

export function saveUnitsBalance(balance: number): void {
  try {
    localStorage.setItem(LAST_DAILY_RESET_KEY, getTodayDateKey());
    localStorage.setItem(BALANCE_KEY, String(Math.max(0, Math.floor(balance))));
  } catch {
    // ignore storage quota errors
  }
}

export function loadCreditLedger(): CreditTransaction[] {
  try {
    const raw = localStorage.getItem(LEDGER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
export const FREE_VIDEO_SECONDS = MAX_VIDEO_SECONDS; // 8 ثوانٍ كحد أقصى
export const UNITS_PER_EXTRA_SECOND = UNITS_PER_SECOND; // 1.5 وحدة/ثانية (12 وحدة لـ 8 ثوانٍ)

export function saveCreditLedger(transactions: CreditTransaction[]): void {
  try {
    localStorage.setItem(LEDGER_KEY, JSON.stringify(transactions.slice(0, 40)));
  } catch {
    // ignore storage errors
  }
}