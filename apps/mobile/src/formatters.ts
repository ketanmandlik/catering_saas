import type { SupportedLanguage } from '@caterly/contracts';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const LOCALE_MAP: Record<SupportedLanguage, string> = {
  en: 'en-IN',
  mr: 'mr-IN',
  hi: 'hi-IN',
};

const SHORT_MONTHS: Record<SupportedLanguage, readonly string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  mr: ['जाने', 'फेब्रु', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑग', 'सप्टें', 'ऑक्टो', 'नोव्हें', 'डिसें'],
  hi: ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुल', 'अग', 'सित', 'अक्टू', 'नवं', 'दिस'],
};

const FULL_MONTHS: Record<SupportedLanguage, readonly string[]> = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  mr: ['जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'],
  hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्तूबर', 'नवंबर', 'दिसंबर'],
};

const SHORT_WEEKDAYS: Record<SupportedLanguage, readonly string[]> = {
  en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  mr: ['र', 'सो', 'मं', 'बु', 'गु', 'शु', 'श'],
  hi: ['र', 'सो', 'मं', 'बु', 'गु', 'शु', 'श'],
};

function resolveLanguage(language: string): SupportedLanguage {
  if (language.startsWith('mr')) return 'mr';
  if (language.startsWith('hi')) return 'hi';
  return 'en';
}

function toLocale(language: string): string {
  return LOCALE_MAP[resolveLanguage(language)];
}

/**
 * Formats an ISO timestamp or Date in Indian Standard Time (UTC+05:30)
 * without relying on Hermes ICU timezone support (which throws RangeError on
 * some React Native builds when `timeZone: 'Asia/Kolkata'` is passed).
 */
export function formatIstDate(value: string | number | Date, language: string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const lang = resolveLanguage(language);
  const ist = new Date(date.getTime() + IST_OFFSET_MS);

  try {
    return new Intl.DateTimeFormat(toLocale(lang), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(ist);
  } catch {
    const day = ist.getUTCDate();
    const month = SHORT_MONTHS[lang][ist.getUTCMonth()];
    const year = ist.getUTCFullYear();
    return `${day} ${month} ${year}`;
  }
}

export function formatMonthYearUtc(utcMs: number, language: string): string {
  const date = new Date(utcMs);
  const lang = resolveLanguage(language);
  try {
    return new Intl.DateTimeFormat(toLocale(lang), {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  } catch {
    return `${FULL_MONTHS[lang][date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  }
}

export function formatWeekdayNarrowUtc(utcMs: number, language: string): string {
  const date = new Date(utcMs);
  const lang = resolveLanguage(language);
  try {
    return new Intl.DateTimeFormat(toLocale(lang), {
      weekday: 'narrow',
      timeZone: 'UTC',
    }).format(date);
  } catch {
    return SHORT_WEEKDAYS[lang][date.getUTCDay()];
  }
}

export function formatFullDateLabelUtc(utcMs: number, language: string): string {
  const date = new Date(utcMs);
  const lang = resolveLanguage(language);
  try {
    return new Intl.DateTimeFormat(toLocale(lang), {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  } catch {
    return `${date.getUTCDate()} ${FULL_MONTHS[lang][date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  }
}

export function formatNumber(value: number, language: string): string {
  try {
    return new Intl.NumberFormat(toLocale(language)).format(value);
  } catch {
    return String(value);
  }
}

/**
 * Formats integer paise into Indian Rupee display (e.g., ₹1,50,000.00)
 * with a deterministic pure-JS fallback if Hermes lacks Intl currency data.
 */
export function formatInrPaise(paise: number, language: string): string {
  const rupees = paise / 100;
  try {
    return new Intl.NumberFormat(toLocale(language), {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(rupees);
  } catch {
    const negative = paise < 0;
    const abs = Math.abs(Math.round(paise));
    const whole = Math.floor(abs / 100).toString();
    const frac = String(abs % 100).padStart(2, '0');
    const lastThree = whole.slice(-3);
    const rest = whole.slice(0, -3);
    const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${lastThree}` : lastThree;
    return `${negative ? '-' : ''}₹${grouped}.${frac}`;
  }
}
