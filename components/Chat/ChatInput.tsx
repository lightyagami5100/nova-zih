import {
  IconArrowDown,
  IconArrowUp,
  IconChartAreaLine,
  IconDatabase,
  IconFileText,
  IconFileTypePdf,
  IconMicrophone,
  IconPaperclip,
  IconPlayerStop,
  IconRepeat,
  IconX,
} from '@tabler/icons-react';
import {
  ClipboardEvent,
  DragEvent,
  KeyboardEvent,
  MutableRefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as React from 'react';
import { useTranslation } from 'next-i18next';
import toast from 'react-hot-toast';

import { Message, MessageFileAttachment } from '@/types/chat';
import { Prompt } from '@/types/prompt';
import HomeContext from '@/pages/api/home/home.context';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { useSoundEffects } from '@/hooks/useSoundEffects';

import { PromptList } from './PromptList';
import { VariableModal } from './VariableModal';

interface Props {
  onSend: (message: Message, imagesBase64?: string[]) => void;
  onRegenerate: () => void;
  onScrollDownClick: () => void;
  stopConversationRef: MutableRefObject<boolean>;
  textareaRef: MutableRefObject<HTMLTextAreaElement | null>;
  showScrollDownButton: boolean;
}

interface PendingImage {
  name: string;
  dataUrl: string;
  base64: string;
}

export const ChatInput = ({
  onSend,
  onRegenerate,
  onScrollDownClick,
  stopConversationRef,
  textareaRef,
  showScrollDownButton,
}: Props) => {
  const { t } = useTranslation('chat');

  const {
    state: {
      selectedConversation,
      messageIsStreaming,
      prompts,
      financeContextEnabled,
      financialData,
      knowledgeDocs,
      ragEnabled,
      composerDraft,
    },
    dispatch: homeDispatch,
    setActiveView,
  } = useContext(HomeContext);

  const [content, setContent] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [showPromptList, setShowPromptList] = useState(false);
  const [activePromptIndex, setActivePromptIndex] = useState(0);
  const [promptInputValue, setPromptInputValue] = useState('');
  const [variables, setVariables] = useState<string[]>([]);
  const [isModalVisible, setIsModalVisible] = useState(false);

  const [attachedFile, setAttachedFile] = useState<MessageFileAttachment | null>(null);
  const [attachedImages, setAttachedImages] = useState<PendingImage[]>([]);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const promptListRef = useRef<HTMLUListElement | null>(null);

  const { playClick, playSend } = useSoundEffects();
  const { isListening, transcript, startListening, stopListening, resetTranscript } =
    useSpeechRecognition();

  useEffect(() => {
    if (composerDraft) {
      setContent(composerDraft);
      homeDispatch({ field: 'composerDraft', value: '' });
      setTimeout(() => textareaRef.current?.focus(), 20);
    }
  }, [composerDraft, homeDispatch, textareaRef]);

  useEffect(() => {
    if (transcript) {
      setContent((prev) => (prev ? prev + ' ' + transcript : transcript));
      resetTranscript();
    }
  }, [transcript, resetTranscript]);

  const toggleListening = () => {
    playClick();
    if (isListening) stopListening();
    else startListening();
  };

  const filteredPrompts = useMemo(
    () =>
      prompts.filter((prompt) =>
        prompt.name.toLowerCase().includes(promptInputValue.toLowerCase()),
      ),
    [prompts, promptInputValue],
  );

  const activeKnowledgeCount = useMemo(
    () => knowledgeDocs.filter((d) => d.active).length,
    [knowledgeDocs],
  );

  const processFile = useCallback(
    async (file: File) => {
      if (file.size > 25 * 1024 * 1024) {
        toast.error('File must be smaller than 25MB');
        return;
      }

      const lower = file.name.toLowerCase();

      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          setAttachedImages((prev) => [...prev, { name: file.name, dataUrl, base64 }]);
          if (
            selectedConversation?.model &&
            selectedConversation.model.supportsVision === false
          ) {
            toast(
              `${selectedConversation.model.name} may not support images — switch to a vision model like gemma3 or llava if needed.`,
              { icon: '🖼️' },
            );
          }
        };
        reader.readAsDataURL(file);
        return;
      }

      if (file.type.includes('pdf') || lower.endsWith('.pdf')) {
        setIsParsingFile(true);
        try {
          const buffer = await file.arrayBuffer();
          const res = await fetch('/api/parse-pdf', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/pdf',
              'x-file-name': encodeURIComponent(file.name),
            },
            body: buffer,
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err?.error || 'Failed to parse PDF');
          }
          const parsed = await res.json();
          setAttachedFile({
            name: file.name,
            size: file.size,
            type: file.type || 'application/pdf',
            metadata: {
              pages: parsed.pages,
              title: parsed.info?.title,
              author: parsed.info?.author,
              contentText: parsed.text,
              preview: (parsed.text || '').slice(0, 180),
              kind: 'pdf',
            },
          });
          toast.success(`Attached ${file.name} (${parsed.pages || '?'} pages)`);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : 'PDF parsing failed');
        } finally {
          setIsParsingFile(false);
        }
        return;
      }

      setIsParsingFile(true);
      try {
        const text = await file.text();
        const truncated =
          text.length > 40000
            ? text.slice(0, 40000) + '\n\n[Truncated at 40,000 characters]'
            : text;
        setAttachedFile({
          name: file.name,
          size: file.size,
          type: file.type || 'text/plain',
          metadata: {
            contentText: truncated,
            preview: truncated.slice(0, 180),
            kind: lower.endsWith('.md') ? 'markdown' : 'text',
          },
        });
        toast.success(`Attached ${file.name}`);
      } catch {
        toast.error('Could not read text file');
      } finally {
        setIsParsingFile(false);
      }
    },
    [selectedConversation?.model],
  );

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          processFile(file);
        }
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files || []);
    files.forEach((f) => processFile(f));
  };

  const updatePromptListVisibility = useCallback((text: string) => {
    const match = text.match(/\/\w*$/);
    if (match) {
      setShowPromptList(true);
      setPromptInputValue(match[0].slice(1));
    } else {
      setShowPromptList(false);
      setPromptInputValue('');
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setContent(value);
    updatePromptListVisibility(value);
  };

  const handleSend = () => {
    if (messageIsStreaming || isParsingFile) return;

    const trimmed = content.trim();
    if (!trimmed && !attachedFile && attachedImages.length === 0) {
      toast.error('Enter a message or attach a file');
      return;
    }

    const finalContent =
      trimmed ||
      (attachedFile
        ? `Please analyze the attached file (${attachedFile.name}).`
        : 'Analyze the attached image(s).');

    playSend();
    onSend(
      {
        role: 'user',
        content: finalContent,
        timestamp: Date.now(),
        ...(attachedFile ? { file: attachedFile } : {}),
        ...(attachedImages.length > 0
          ? { images: attachedImages.map((img) => img.dataUrl) }
          : {}),
      },
      attachedImages.length > 0 ? attachedImages.map((img) => img.base64) : undefined,
    );

    setContent('');
    setAttachedFile(null);
    setAttachedImages([]);

    if (window.innerWidth < 640 && textareaRef.current) {
      textareaRef.current.blur();
    }
  };

  const handleStopConversation = () => {
    stopConversationRef.current = true;
    setTimeout(() => {
      stopConversationRef.current = false;
    }, 800);
  };

  const parseVariables = (text: string) => {
    const regex = /{{(.*?)}}/g;
    const found: string[] = [];
    let match;
    while ((match = regex.exec(text)) !== null) {
      found.push(match[1]);
    }
    return found;
  };

  const handlePromptSelect = (prompt: Prompt) => {
    const parsedVariables = parseVariables(prompt.content);
    setVariables(parsedVariables);
    if (parsedVariables.length > 0) {
      setIsModalVisible(true);
    } else {
      setContent((prev) => prev.replace(/\/\w*$/, prompt.content));
      updatePromptListVisibility(prompt.content);
    }
  };

  const handleInitModal = () => {
    const selectedPrompt = filteredPrompts[activePromptIndex];
    if (selectedPrompt) {
      setContent((prev) => prev.replace(/\/\w*$/, selectedPrompt.content));
      handlePromptSelect(selectedPrompt);
    }
    setShowPromptList(false);
  };

  const handleSubmitVariables = (updatedVariables: string[]) => {
    const newContent = content.replace(/{{(.*?)}}/g, (_m, variable) => {
      const index = variables.indexOf(variable);
      return updatedVariables[index] || '';
    });
    setContent(newContent);
    textareaRef.current?.focus();
  };

  const isMobile = () => {
    if (typeof window === 'undefined') return false;
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent,
    );
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (showPromptList) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActivePromptIndex((prev) =>
          prev < filteredPrompts.length - 1 ? prev + 1 : 0,
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActivePromptIndex((prev) =>
          prev > 0 ? prev - 1 : Math.max(filteredPrompts.length - 1, 0),
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleInitModal();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setShowPromptList(false);
      }
      return;
    }

    if (e.key === 'Enter' && !isTyping && !isMobile() && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      setContent('');
    } else if (e.key === 'Escape') {
      e.preventDefault();
      textareaRef.current?.blur();
    } else if (e.key === 'ArrowUp' && !content && !messageIsStreaming) {
      const lastUser = selectedConversation?.messages
        .slice()
        .reverse()
        .find((m) => m.role === 'user');
      if (lastUser) {
        setContent(lastUser.content);
      }
    }
  };

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'inherit';
      const nextHeight = Math.min(textareaRef.current.scrollHeight, 220);
      textareaRef.current.style.height = `${nextHeight}px`;
      textareaRef.current.style.overflowY =
        textareaRef.current.scrollHeight > 220 ? 'auto' : 'hidden';
    }
  }, [content, textareaRef]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        promptListRef.current &&
        !promptListRef.current.contains(e.target as Node)
      ) {
        setShowPromptList(false);
      }
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  const approxTokens = Math.ceil(content.length / 4);

  return (
    <div className="pointer-events-none absolute bottom-16 sm:bottom-5 left-0 right-0 z-20 px-4">
      <div className="pointer-events-auto mx-auto flex max-w-3xl flex-col items-center relative">
        <div className="mb-2.5 flex items-center gap-2">
          {messageIsStreaming && (
            <button
              type="button"
              className="liquid-pill flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium text-rose-500 dark:text-rose-300"
              onClick={handleStopConversation}
            >
              <IconPlayerStop size={14} />
              <span>{t('Stop Generating') || 'Stop generating'}</span>
            </button>
          )}

          {!messageIsStreaming &&
            selectedConversation &&
            selectedConversation.messages.length > 0 && (
              <button
                type="button"
                className="liquid-pill flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-200"
                onClick={onRegenerate}
              >
                <IconRepeat size={13} />
                <span>Regenerate</span>
              </button>
            )}

          {showScrollDownButton && (
            <button
              type="button"
              aria-label="Scroll to bottom"
              onClick={onScrollDownClick}
              className="liquid-pill flex h-8 w-8 items-center justify-center rounded-full text-slate-700 dark:text-zinc-200"
            >
              <IconArrowDown size={15} />
            </button>
          )}
        </div>

        {showPromptList && filteredPrompts.length > 0 && (
          <div className="w-full mb-2">
            <PromptList
              activePromptIndex={activePromptIndex}
              prompts={filteredPrompts}
              onSelect={handleInitModal}
              onMouseOver={setActivePromptIndex}
              promptListRef={promptListRef}
            />
          </div>
        )}

        <div
          onDrop={handleDrop}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          className={`liquid-glass-elevated w-full rounded-[28px] p-2.5 pl-4 pr-3 transition-all duration-200 ${
            isDragging ? 'ring-2 ring-apple-blue scale-[1.01]' : ''
          }`}
        >
          {(attachedFile || attachedImages.length > 0 || isParsingFile) && (
            <div className="mb-2 flex flex-wrap items-center gap-2 border-b border-black/5 dark:border-white/10 pb-2">
              {isParsingFile && (
                <span className="rounded-full bg-apple-blue/15 px-3 py-1 text-xs font-medium text-apple-blue animate-pulse">
                  Reading attachment...
                </span>
              )}

              {attachedFile && (
                <div className="inline-flex items-center gap-2 rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.04] dark:bg-white/[0.06] px-3 py-1 text-xs">
                  {attachedFile.metadata?.kind === 'pdf' ? (
                    <IconFileTypePdf size={15} className="text-rose-500" />
                  ) : (
                    <IconFileText size={15} className="text-apple-blue" />
                  )}
                  <span className="max-w-[180px] truncate font-medium">
                    {attachedFile.name}
                  </span>
                  {attachedFile.metadata?.pages && (
                    <span className="text-slate-500 dark:text-zinc-400">
                      {attachedFile.metadata.pages}p
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label="Remove attachment"
                    onClick={() => setAttachedFile(null)}
                    className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                  >
                    <IconX size={13} />
                  </button>
                </div>
              )}

              {attachedImages.map((img, idx) => (
                <div
                  key={idx}
                  className="relative inline-flex items-center gap-2 rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.04] dark:bg-white/[0.06] p-1 pr-2 text-xs"
                >
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="h-8 w-8 rounded-xl object-cover"
                  />
                  <span className="max-w-[110px] truncate">{img.name}</span>
                  <button
                    type="button"
                    aria-label="Remove image"
                    onClick={() =>
                      setAttachedImages((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                  >
                    <IconX size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            ref={textareaRef}
            className="w-full resize-none border-0 bg-transparent py-1.5 text-sm leading-relaxed text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none"
            placeholder="Ask NOVA anything, say 'I spent $14 on coffee' to log expenses, or type /..."
            value={content}
            rows={1}
            onCompositionStart={() => setIsTyping(true)}
            onCompositionEnd={() => setIsTyping(false)}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
          />

          <div className="mt-1.5 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md,.markdown,.csv,.json,.ts,.tsx,.js,.py,image/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) processFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Attach PDF, text, or image"
                aria-label="Attach file"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              >
                <IconPaperclip size={17} stroke={1.8} />
              </button>

              <button
                type="button"
                onClick={() =>
                  homeDispatch({
                    field: 'financeContextEnabled',
                    value: !financeContextEnabled,
                  })
                }
                title="Include live Wealth & Cash Flow ledger and agent actions"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                  financeContextEnabled
                    ? 'glass-tile-bronze text-amber-900 dark:text-amber-200'
                    : 'bg-black/5 dark:bg-white/[0.06] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <IconChartAreaLine size={14} stroke={1.8} />
                <span className="hidden xs:inline">Finance</span>
                {financeContextEnabled && financialData.length > 0 && (
                  <span className="opacity-75 tabular-nums">({financialData.length})</span>
                )}
              </button>

              {activeKnowledgeCount > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    homeDispatch({ field: 'ragEnabled', value: !ragEnabled })
                  }
                  title="Toggle local BM25 Knowledge Base retrieval"
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                    ragEnabled
                      ? 'glass-tile-sage text-emerald-900 dark:text-emerald-200'
                      : 'bg-black/5 dark:bg-white/[0.06] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <IconDatabase size={14} stroke={1.8} />
                  <span className="hidden sm:inline">RAG ({activeKnowledgeCount})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveView('knowledge')}
                  title="Upload study PDFs or notes to Knowledge Base"
                  className="hidden sm:inline-flex items-center gap-1 rounded-full bg-black/5 dark:bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  <IconDatabase size={13} />
                  <span>+ Docs</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleListening}
                title={isListening ? 'Stop voice dictation' : 'Start voice dictation'}
                aria-label="Voice dictation"
                className={`flex h-8 w-8 items-center justify-center rounded-full transition-all ${
                  isListening
                    ? 'bg-rose-500 text-white animate-pulse'
                    : 'text-slate-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                <IconMicrophone size={17} stroke={1.8} />
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              {content.length > 0 && (
                <span className="hidden sm:inline text-[11px] font-mono text-slate-400 dark:text-zinc-500 tabular-nums">
                  ~{approxTokens} tok
                </span>
              )}

              {messageIsStreaming ? (
                <button
                  type="button"
                  onClick={handleStopConversation}
                  aria-label="Stop generation"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-500 text-white shadow-glass-sm hover:bg-rose-600 transition-all"
                >
                  <IconPlayerStop size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={
                    isParsingFile ||
                    (!content.trim() && !attachedFile && attachedImages.length === 0)
                  }
                  aria-label="Send message"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-apple-blue text-white shadow-glass-sm hover:bg-apple-blueHover disabled:opacity-35 transition-all active:scale-95"
                >
                  <IconArrowUp size={17} stroke={2.2} />
                </button>
              )}
            </div>
          </div>
        </div>

        {isModalVisible && filteredPrompts[activePromptIndex] && (
          <VariableModal
            prompt={filteredPrompts[activePromptIndex]}
            variables={variables}
            onSubmit={handleSubmitVariables}
            onClose={() => setIsModalVisible(false)}
          />
        )}
      </div>
    </div>
  );
};
