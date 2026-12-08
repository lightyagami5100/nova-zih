import { Settings } from '@/types/settings';

const STORAGE_KEY = 'settings';

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  currency: 'PKR ',
  ollamaHost: '',
  connectionMode: 'server',
  browserLocalHost: 'http://127.0.0.1:11434',
  defaultPreset: 'balanced',
  soundEnabled: true,
  savingsGoalPercent: 20,
};

export const getSettings = (): Settings => {
  const settings: Settings = { ...DEFAULT_SETTINGS };
  if (typeof window === 'undefined') {
    return settings;
  }
  const settingsJson = localStorage.getItem(STORAGE_KEY);
  if (settingsJson) {
    try {
      const savedSettings = JSON.parse(settingsJson) as Partial<Settings>;
      Object.assign(settings, savedSettings);
    } catch (e) {
      console.error('Failed to parse settings:', e);
    }
  }
  return settings;
};

export const saveSettings = (settings: Settings) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
};
