export type PresetMode = 'precise' | 'balanced' | 'creative';
export type ConnectionMode = 'server' | 'browser-local';

export interface Settings {
  theme: 'light' | 'dark';
  monthlyIncome?: number;
  monthlyBudget?: number;
  savingsGoalPercent?: number;
  currency?: string;
  longTermMemory?: string;
  ollamaHost?: string;
  connectionMode?: ConnectionMode;
  browserLocalHost?: string;
  defaultPreset?: PresetMode;
  soundEnabled?: boolean;
}
