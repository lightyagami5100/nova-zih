export interface OllamaModelDetails {
  format?: string;
  family?: string;
  families?: string[] | null;
  parameter_size?: string;
  quantization_level?: string;
}

export interface OllamaModel {
  id?: string;
  name: string;
  modified_at: Date | string;
  size: number;
  digest?: string;
  details?: OllamaModelDetails;
  isRunning?: boolean;
  supportsVision?: boolean;
  supportsReasoning?: boolean;
}

export interface OllamaRunningModel {
  name: string;
  sizeVram?: number;
  size?: number;
  expiresAt?: string;
}

export interface OllamaHealth {
  ok: boolean;
  version?: string;
  host: string;
  runningModels: OllamaRunningModel[];
  error?: string;
}

export interface OllamaModelDetail {
  license: string;
  modelfile: string;
  parameters: string;
  template: string;
  system: string;
  details?: OllamaModelDetails;
}

export enum OllamaModelID {
  DEFAULTMODEL = 'mistral:latest',
}

export const fallbackModelID = OllamaModelID.DEFAULTMODEL;

export const OllamaModels: Record<OllamaModelID, OllamaModel> = {
  [OllamaModelID.DEFAULTMODEL]: {
    id: 'mistral:latest',
    name: 'mistral:latest',
    modified_at: new Date(0).toISOString(),
    size: 16384,
  },
};
