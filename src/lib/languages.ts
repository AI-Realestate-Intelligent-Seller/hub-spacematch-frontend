// Languages a Hub member can choose for Kohda to use with them. Same codes as the backend's shared/languages.ts.
export type LanguageOption = { code: string; name: string; native?: string };

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: "en", name: "English" },
  { code: "es", name: "Spanish", native: "Español" },
  { code: "pl", name: "Polish", native: "Polski" },
  { code: "zh", name: "Chinese", native: "中文" },
  { code: "ko", name: "Korean", native: "한국어" },
  { code: "ur", name: "Urdu", native: "اردو" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "ar", name: "Arabic", native: "العربية" },
  { code: "tl", name: "Tagalog", native: "Tagalog" },
  { code: "ru", name: "Russian", native: "Русский" },
  { code: "uk", name: "Ukrainian", native: "Українська" },
  { code: "vi", name: "Vietnamese", native: "Tiếng Việt" },
  { code: "fr", name: "French", native: "Français" },
  { code: "pt", name: "Portuguese", native: "Português" },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી" },
  { code: "it", name: "Italian", native: "Italiano" },
  { code: "el", name: "Greek", native: "Ελληνικά" },
  { code: "ja", name: "Japanese", native: "日本語" },
  { code: "de", name: "German", native: "Deutsch" },
];

export const DEFAULT_LANGUAGES = ["en"];
export const languageName = (code: string) => LANGUAGE_OPTIONS.find(l => l.code === code)?.name ?? code;
