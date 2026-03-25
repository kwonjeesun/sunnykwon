import { AppConfig, SavedPreset, ApiParameter } from '../types';
import { DEFAULT_CONFIG, DEFAULT_MAJOR_AGENCIES, DEFAULT_MAJOR_KEYWORDS, DEFAULT_EXCLUDED_KEYWORDS, DEFAULT_COMPANY_INFO, DEFAULT_COMPANY_URL } from '../constants';

const CONFIG_KEY = 'nara_api_config';
const PRESETS_KEY = 'nara_api_presets';
const BOOKMARKS_KEY = 'nara_api_bookmarks';
const SEARCH_SETTINGS_KEY = 'nara_api_search_settings'; // Auto-save (Last used)
const DEFAULT_SEARCH_KEY = 'nara_api_default_search';   // User-defined defaults
const WATCHED_AGENCIES_KEY = 'nara_api_watched_agencies';

// New Keys
const MAJOR_AGENCIES_KEY = 'nara_api_major_agencies';
const MAJOR_KEYWORDS_KEY = 'nara_api_major_keywords';
const EXCLUDED_KEYWORDS_KEY = 'nara_api_excluded_keywords';
const COMPANY_INFO_KEY = 'nara_api_company_info';
const COMPANY_URL_KEY = 'nara_api_company_url';

export const loadConfig = (): AppConfig => {
  try {
    const saved = localStorage.getItem(CONFIG_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      
      // Critical fix: If saved config has empty Gemini Key but Default has one (user provided), use default
      if (!parsed.geminiApiKey && DEFAULT_CONFIG.geminiApiKey) {
          parsed.geminiApiKey = DEFAULT_CONFIG.geminiApiKey;
      }

      return { ...DEFAULT_CONFIG, ...parsed };
    }
  } catch (e) {
    console.error('Failed to load config', e);
  }
  return DEFAULT_CONFIG;
};

export const saveConfig = (config: AppConfig) => {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
};

export const loadPresets = (): SavedPreset[] => {
  try {
    const saved = localStorage.getItem(PRESETS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return parsed.map((p: any) => ({
        ...p,
        endpointIds: p.endpointIds || (p.endpointId ? [p.endpointId] : [])
      }));
    }
  } catch (e) {
    console.error('Failed to load presets', e);
  }
  return [];
};

export const savePreset = (preset: SavedPreset) => {
  const current = loadPresets();
  const updated = [...current, preset];
  localStorage.setItem(PRESETS_KEY, JSON.stringify(updated));
  return updated;
};

export const deletePreset = (id: string) => {
  const current = loadPresets();
  const updated = current.filter(p => p.id !== id);
  localStorage.setItem(PRESETS_KEY, JSON.stringify(updated));
  return updated;
};

// --- Bookmarks ---

export const loadBookmarks = (): any[] => {
  try {
    const saved = localStorage.getItem(BOOKMARKS_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch (e) {
    console.error('Failed to load bookmarks', e);
    return [];
  }
};

export const toggleBookmark = (item: any, analysisResult?: any): any[] => {
  const bookmarks = loadBookmarks();
  
  // Strict check: Compare both bidNtceNo AND bidNtceOrd
  // Fallback to '00' for string comparison safety
  const index = bookmarks.findIndex(b => 
    b.bidNtceNo === item.bidNtceNo && 
    String(b.bidNtceOrd || '00') === String(item.bidNtceOrd || '00')
  );
  
  let newBookmarks;
  if (index >= 0) {
    newBookmarks = bookmarks.filter((_, i) => i !== index);
  } else {
    newBookmarks = [...bookmarks, { ...item, _analysis: analysisResult, bookmarkedAt: Date.now() }];
  }
  
  localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(newBookmarks));
  return newBookmarks;
};

// --- Search Settings (Auto Save / Last Used) ---

export const loadSearchSettings = () => {
  try {
    const saved = localStorage.getItem(SEARCH_SETTINGS_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch (e) {
    console.error('Failed to load search settings', e);
    return null;
  }
};

export const saveSearchSettings = (settings: { includeKeywords: string, excludeKeywords: string, demandInstitution?: string }) => {
  localStorage.setItem(SEARCH_SETTINGS_KEY, JSON.stringify(settings));
};

// --- Default Search Settings (User Defined) ---

export interface DefaultSearchSettings {
  defaultKeywords: string;
  defaultAgency: string;
  defaultExclude: string;
}

export const loadDefaultSearchSettings = (): DefaultSearchSettings | null => {
  try {
    const saved = localStorage.getItem(DEFAULT_SEARCH_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch (e) {
    console.error('Failed to load default search settings', e);
    return null;
  }
};

export const saveDefaultSearchSettings = (settings: DefaultSearchSettings) => {
  localStorage.setItem(DEFAULT_SEARCH_KEY, JSON.stringify(settings));
};

// --- Major Agencies & Keywords & Company Info ---

export const loadMajorAgencies = (): string[] => {
  try {
    const saved = localStorage.getItem(MAJOR_AGENCIES_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_MAJOR_AGENCIES;
  } catch (e) {
    return DEFAULT_MAJOR_AGENCIES;
  }
};

export const saveMajorAgencies = (agencies: string[]) => {
  localStorage.setItem(MAJOR_AGENCIES_KEY, JSON.stringify(agencies));
};

export const loadMajorKeywords = (): string[] => {
  try {
    const saved = localStorage.getItem(MAJOR_KEYWORDS_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_MAJOR_KEYWORDS;
  } catch (e) {
    return DEFAULT_MAJOR_KEYWORDS;
  }
};

export const saveMajorKeywords = (keywords: string[]) => {
  localStorage.setItem(MAJOR_KEYWORDS_KEY, JSON.stringify(keywords));
};

export const loadExcludedKeywords = (): string[] => {
  try {
    const saved = localStorage.getItem(EXCLUDED_KEYWORDS_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_EXCLUDED_KEYWORDS;
  } catch (e) {
    return DEFAULT_EXCLUDED_KEYWORDS;
  }
};

export const saveExcludedKeywords = (keywords: string[]) => {
  localStorage.setItem(EXCLUDED_KEYWORDS_KEY, JSON.stringify(keywords));
};

export const loadCompanyInfo = (): string => {
  try {
    const saved = localStorage.getItem(COMPANY_INFO_KEY);
    return saved || DEFAULT_COMPANY_INFO;
  } catch (e) {
    return DEFAULT_COMPANY_INFO;
  }
};

export const saveCompanyInfo = (info: string) => {
  localStorage.setItem(COMPANY_INFO_KEY, info);
};

export const loadCompanyUrl = (): string => {
  try {
    const saved = localStorage.getItem(COMPANY_URL_KEY);
    return saved || DEFAULT_COMPANY_URL;
  } catch (e) {
    return DEFAULT_COMPANY_URL;
  }
};

export const saveCompanyUrl = (url: string) => {
  localStorage.setItem(COMPANY_URL_KEY, url);
};