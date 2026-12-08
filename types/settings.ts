export type PresetMode = 'precise' | 'balanced' | 'creative';

export interface Settings {
  theme: 'light' | 'dark';
  monthlyIncome?: number;
  monthlyBudget?: number;
  savingsGoalPercent?: number;
  currency?: string;
  longTermMemory?: string;
  ollamaHost?: string;
  defaultPreset?: PresetMode;
  soundEnabled?: boolean;
}
