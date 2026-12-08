import { Conversation } from '@/types/chat';
import {
  ExportFormatV1,
  ExportFormatV2,
  ExportFormatV3,
  ExportFormatV4,
  ExportFormatV5,
  LatestExportFormat,
  SupportedExportFormats,
} from '@/types/export';
import { FolderInterface } from '@/types/folder';
import { Prompt } from '@/types/prompt';

import { cleanConversationHistory } from './clean';
import { DEFAULT_SETTINGS } from './settings';

export function isExportFormatV1(obj: any): obj is ExportFormatV1 {
  return Array.isArray(obj);
}

export function isExportFormatV2(obj: any): obj is ExportFormatV2 {
  return Boolean(obj) && !('version' in obj) && 'folders' in obj && 'history' in obj;
}

export function isExportFormatV3(obj: any): obj is ExportFormatV3 {
  return Boolean(obj) && obj.version === 3;
}

export function isExportFormatV4(obj: any): obj is ExportFormatV4 {
  return Boolean(obj) && obj.version === 4;
}

export function isExportFormatV5(obj: any): obj is ExportFormatV5 {
  return Boolean(obj) && obj.version === 5;
}

export const isLatestExportFormat = isExportFormatV5;

export function cleanData(data: SupportedExportFormats): LatestExportFormat {
  if (isExportFormatV1(data)) {
    return {
      version: 5,
      history: cleanConversationHistory(data),
      folders: [],
      prompts: [],
      financialData: [],
      settings: { theme: 'dark' },
    };
  }

  if (isExportFormatV2(data)) {
    return {
      version: 5,
      history: cleanConversationHistory(data.history || []),
      folders: (data.folders || []).map((chatFolder) => ({
        id: chatFolder.id.toString(),
        name: chatFolder.name,
        type: 'chat',
      })),
      prompts: [],
      financialData: [],
      settings: { theme: 'dark' },
    };
  }

  if (isExportFormatV3(data)) {
    return {
      ...data,
      history: cleanConversationHistory(data.history || []),
      version: 5,
      prompts: [],
      financialData: [],
      settings: { theme: 'dark' },
    };
  }

  if (isExportFormatV4(data)) {
    return {
      ...data,
      history: cleanConversationHistory(data.history || []),
      version: 5,
      financialData: [],
      settings: { theme: 'dark' },
    };
  }

  if (isExportFormatV5(data)) {
    return {
      ...data,
      history: cleanConversationHistory(data.history || []),
      folders: Array.isArray(data.folders) ? data.folders : [],
      prompts: Array.isArray(data.prompts) ? data.prompts : [],
      financialData: Array.isArray(data.financialData) ? data.financialData : [],
      settings: data.settings ? { ...DEFAULT_SETTINGS, ...data.settings } : { theme: 'dark' },
      ...(Array.isArray(data.budgets) ? { budgets: data.budgets } : {}),
      ...(Array.isArray(data.savingsGoals) ? { savingsGoals: data.savingsGoals } : {}),
      ...(Array.isArray(data.knowledgeDocs) ? { knowledgeDocs: data.knowledgeDocs } : {}),
    };
  }

  throw new Error('Unsupported data format');
}

function currentDate() {
  const date = new Date();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return `${month}-${day}`;
}

export const exportData = () => {
  if (typeof window === 'undefined') return;
  const parseKey = (key: string) => {
    const raw = localStorage.getItem(key);
    if (!raw) return undefined;
    try {
      return JSON.parse(raw);
    } catch {
      return undefined;
    }
  };

  const data: LatestExportFormat = {
    version: 5,
    history: parseKey('conversationHistory') || [],
    folders: parseKey('folders') || [],
    prompts: parseKey('prompts') || [],
    financialData: parseKey('financialData') || [],
    settings: parseKey('settings') || { theme: 'dark' },
    budgets: parseKey('novaBudgets') || [],
    savingsGoals: parseKey('novaSavingsGoals') || [],
    knowledgeDocs: parseKey('novaKnowledgeDocs') || [],
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = `nova_backup_${currentDate()}.json`;
  link.href = url;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const importData = (
  data: SupportedExportFormats,
): LatestExportFormat => {
  const {
    history,
    folders,
    prompts,
    financialData,
    settings,
    budgets,
    savingsGoals,
    knowledgeDocs,
  } = cleanData(data);

  const oldConversations = localStorage.getItem('conversationHistory');
  const oldConversationsParsed = oldConversations
    ? JSON.parse(oldConversations)
    : [];

  const newHistory: Conversation[] = [
    ...oldConversationsParsed,
    ...history,
  ].filter(
    (conversation, index, self) =>
      index === self.findIndex((c) => c.id === conversation.id),
  );
  localStorage.setItem('conversationHistory', JSON.stringify(newHistory));
  if (newHistory.length > 0) {
    localStorage.setItem(
      'selectedConversation',
      JSON.stringify(newHistory[newHistory.length - 1]),
    );
  } else {
    localStorage.removeItem('selectedConversation');
  }

  const oldFolders = localStorage.getItem('folders');
  const oldFoldersParsed = oldFolders ? JSON.parse(oldFolders) : [];
  const newFolders: FolderInterface[] = [
    ...oldFoldersParsed,
    ...folders,
  ].filter(
    (folder, index, self) =>
      index === self.findIndex((f) => f.id === folder.id),
  );
  localStorage.setItem('folders', JSON.stringify(newFolders));

  const oldPrompts = localStorage.getItem('prompts');
  const oldPromptsParsed = oldPrompts ? JSON.parse(oldPrompts) : [];
  const newPrompts: Prompt[] = [...oldPromptsParsed, ...prompts].filter(
    (prompt, index, self) =>
      index === self.findIndex((p) => p.id === prompt.id),
  );
  localStorage.setItem('prompts', JSON.stringify(newPrompts));

  if (financialData && financialData.length > 0) {
    localStorage.setItem('financialData', JSON.stringify(financialData));
  }

  if (budgets && budgets.length > 0) {
    localStorage.setItem('novaBudgets', JSON.stringify(budgets));
  }

  if (savingsGoals && savingsGoals.length > 0) {
    localStorage.setItem('novaSavingsGoals', JSON.stringify(savingsGoals));
  }

  if (knowledgeDocs && knowledgeDocs.length > 0) {
    localStorage.setItem('novaKnowledgeDocs', JSON.stringify(knowledgeDocs));
  }

  if (settings) {
    localStorage.setItem('settings', JSON.stringify(settings));
    if (settings.longTermMemory !== undefined) {
      localStorage.setItem('longTermMemory', settings.longTermMemory);
    }
  }

  return {
    version: 5,
    history: newHistory,
    folders: newFolders,
    prompts: newPrompts,
    financialData: financialData || [],
    settings: settings || { theme: 'dark' },
    budgets,
    savingsGoals,
    knowledgeDocs,
  };
};
