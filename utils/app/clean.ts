import { Conversation } from '@/types/chat';
import { OllamaModelID, OllamaModels } from '@/types/ollama';

import { DEFAULT_SYSTEM_PROMPT, DEFAULT_TEMPERATURE } from './const';

export const cleanSelectedConversation = (conversation: Conversation) => {
  let updatedConversation = { ...conversation };

  if (!updatedConversation.model) {
    updatedConversation.model = OllamaModels[OllamaModelID.DEFAULTMODEL];
  }

  if (updatedConversation.prompt === undefined || updatedConversation.prompt === null) {
    updatedConversation.prompt = DEFAULT_SYSTEM_PROMPT;
  }

  if (updatedConversation.temperature === undefined || updatedConversation.temperature === null) {
    updatedConversation.temperature = DEFAULT_TEMPERATURE;
  }

  if (updatedConversation.folderId === undefined) {
    updatedConversation.folderId = null;
  }

  if (!Array.isArray(updatedConversation.messages)) {
    updatedConversation.messages = [];
  }

  return updatedConversation;
};

export const cleanConversationHistory = (history: any[]): Conversation[] => {
  if (!Array.isArray(history)) {
    console.warn('history is not an array. Returning an empty array.');
    return [];
  }

  return history.reduce((acc: Conversation[], conversation) => {
    try {
      if (!conversation || typeof conversation !== 'object') {
        return acc;
      }

      const cleaned: Conversation = {
        ...conversation,
        model: conversation.model || OllamaModels[OllamaModelID.DEFAULTMODEL],
        prompt:
          conversation.prompt !== undefined && conversation.prompt !== null
            ? conversation.prompt
            : DEFAULT_SYSTEM_PROMPT,
        temperature:
          conversation.temperature !== undefined && conversation.temperature !== null
            ? conversation.temperature
            : DEFAULT_TEMPERATURE,
        folderId: conversation.folderId ?? null,
        messages: Array.isArray(conversation.messages) ? conversation.messages : [],
      };

      acc.push(cleaned);
      return acc;
    } catch (error) {
      console.warn(
        `error while cleaning conversations' history. Removing culprit`,
        error,
      );
    }
    return acc;
  }, []);
};
