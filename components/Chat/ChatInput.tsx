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
  IconPlus,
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
  const [showActionMenu, setShowActionMenu] = useState(false);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setShowActionMenu(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, []);

  return (
    <div className="pointer-events-none absolute bottom-[78px] sm:bottom-6 left-0 right-0 z-20 px-4 sm:px-6">
      <div className="pointer-events-auto mx-auto flex max-w-[820px] flex-col items-center relative">
        <div className="mb-3 flex items-center gap-2">
          {messageIsStreaming && (
            <button
              type="button"
              className="studio-pill flex items-center gap-2 rounded-full px-4 py-1.5 text-[12.5px] font-semibold text-rose-500 dark:text-rose-300"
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
                className="studio-pill flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12.5px] font-semibold hover:scale-[1.02] transition-transform"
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
              className="studio-pill flex h-9 w-9 items-center justify-center rounded-full"
            >
              <IconArrowDown size={16} />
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

        <div className="flex w-full items-end gap-2.5">
          {/* Detached Circular '+' Studio Action Button */}
          <div ref={actionMenuRef} className="relative shrink-0 pb-1">
            <button
              type="button"
              onClick={() => setShowActionMenu((v) => !v)}
              aria-label="Workspace actions & attachments"
              title="Attach files or toggle Finance / Study RAG"
              className={`studio-pill flex h-12 w-12 items-center justify-center rounded-full transition-all duration-200 hover:scale-105 ${
                showActionMenu
                  ? 'bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514] rotate-45'
                  : ''
              }`}
            >
              <IconPlus size={21} stroke={2.1} />
            </button>

            {showActionMenu && (
              <div className="studio-card absolute bottom-14 left-0 z-50 w-72 rounded-3xl p-2.5 shadow-studio-lg">
                <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5F5A54] dark:text-[#A69E94]">
                  Studio Attachments & Modes
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowActionMenu(false);
                    fileInputRef.current?.click();
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[13.5px] font-semibold hover:bg-black/[0.05] dark:hover:bg-white/[0.06]"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-black/[0.06] dark:bg-white/10">
                    <IconPaperclip size={16} />
                  </span>
                  <div className="min-w-0">
                    <div>Attach File or Image</div>
                    <div className="text-[11px] font-normal text-[#5F5A54] dark:text-[#A69E94]">
                      PDF, code, markdown, PNG/JPEG
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    homeDispatch({
                      field: 'financeContextEnabled',
                      value: !financeContextEnabled,
                    })
                  }
                  className="mt-1 flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-[13.5px] font-semibold hover:bg-black/[0.05] dark:hover:bg-white/[0.06]"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F48444]/20 text-[#F48444]">
                      <IconChartAreaLine size={16} />
                    </span>
                    <div>
                      <div>Wealth Agent</div>
                      <div className="text-[11px] font-normal text-[#5F5A54] dark:text-[#A69E94]">
                        {financialData.length} ledger entries
                      </div>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      financeContextEnabled
                        ? 'bg-[#F48444] text-[#161514]'
                        : 'bg-black/10 dark:bg-white/10 text-[#5F5A54] dark:text-[#A69E94]'
                    }`}
                  >
                    {financeContextEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (activeKnowledgeCount > 0) {
                      homeDispatch({ field: 'ragEnabled', value: !ragEnabled });
                    } else {
                      setShowActionMenu(false);
                      setActiveView('knowledge');
                    }
                  }}
                  className="mt-1 flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-[13.5px] font-semibold hover:bg-black/[0.05] dark:hover:bg-white/[0.06]"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8F042]/30 text-[#161514] dark:text-[#E8F042]">
                      <IconDatabase size={16} />
                    </span>
                    <div>
                      <div>Study Knowledge RAG</div>
                      <div className="text-[11px] font-normal text-[#5F5A54] dark:text-[#A69E94]">
                        {activeKnowledgeCount > 0
                          ? `${activeKnowledgeCount} indexed docs`
                          : 'Add PDFs or study notes'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      activeKnowledgeCount > 0 && ragEnabled
                        ? 'bg-[#E8F042] text-[#161514]'
                        : 'bg-black/10 dark:bg-white/10 text-[#5F5A54] dark:text-[#A69E94]'
                    }`}
                  >
                    {activeKnowledgeCount > 0 ? (ragEnabled ? 'ON' : 'OFF') : 'Open'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Floating Intelligence Pill Composer */}
          <div
            onDrop={handleDrop}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            className={`studio-card flex-1 rounded-[30px] px-3.5 py-2.5 shadow-studio-lg transition-all duration-200 ${
              isDragging ? 'ring-2 ring-[#F48444] scale-[1.01]' : ''
            }`}
          >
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

            {(attachedFile || attachedImages.length > 0 || isParsingFile) && (
              <div className="mb-2.5 flex flex-wrap items-center gap-2 border-b border-black/[0.07] dark:border-white/[0.08] pb-2.5">
                {isParsingFile && (
                  <span className="rounded-full bg-[#F48444]/15 px-3 py-1 text-xs font-semibold text-[#F48444] animate-pulse">
                    Reading attachment...
                  </span>
                )}

                {attachedFile && (
                  <div className="studio-card-subtle inline-flex items-center gap-2 rounded-2xl px-3 py-1.5 text-xs font-semibold">
                    {attachedFile.metadata?.kind === 'pdf' ? (
                      <IconFileTypePdf size={15} className="text-rose-500" />
                    ) : (
                      <IconFileText size={15} className="text-[#F48444]" />
                    )}
                    <span className="max-w-[180px] truncate">{attachedFile.name}</span>
                    {attachedFile.metadata?.pages && (
                      <span className="opacity-65">{attachedFile.metadata.pages}p</span>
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
                    className="studio-card-subtle relative inline-flex items-center gap-2 rounded-2xl p-1 pr-2 text-xs font-medium"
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

            <div className="flex items-end gap-2.5">
              {/* Chromatic Orb Anchor */}
              <div className="pb-1.5 pl-0.5 hidden xs:block">
                <div className="nova-orb h-7 w-7 flex items-center justify-center">
                  <div className="nova-orb-inner" />
                </div>
              </div>

              <textarea
                ref={textareaRef}
                className="flex-1 resize-none border-0 bg-transparent py-2 text-[15.5px] leading-relaxed placeholder-[#5F5A54]/75 dark:placeholder-[#A69E94]/70 focus:outline-none"
                placeholder="Ask anything... (or 'I spent $14 on coffee')"
                value={content}
                rows={1}
                onCompositionStart={() => setIsTyping(true)}
                onCompositionEnd={() => setIsTyping(false)}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
              />

              <div className="flex items-center gap-1.5 pb-0.5 shrink-0">
                {financeContextEnabled && (
                  <button
                    type="button"
                    onClick={() =>
                      homeDispatch({ field: 'financeContextEnabled', value: false })
                    }
                    title="Wealth Agent active (click to toggle)"
                    className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#F48444]/18 px-2.5 py-1 text-[11px] font-bold text-[#F48444]"
                  >
                    Wealth
                  </button>
                )}

                {activeKnowledgeCount > 0 && ragEnabled && (
                  <button
                    type="button"
                    onClick={() => homeDispatch({ field: 'ragEnabled', value: false })}
                    title="Study RAG active (click to toggle)"
                    className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#E8F042]/25 px-2.5 py-1 text-[11px] font-bold text-[#161514] dark:text-[#E8F042]"
                  >
                    RAG
                  </button>
                )}

                {content.length > 0 && (
                  <span className="hidden md:inline text-[11px] font-mono text-[#5F5A54] dark:text-[#A69E94] tabular-nums pr-1">
                    ~{approxTokens}t
                  </span>
                )}

                <button
                  type="button"
                  onClick={toggleListening}
                  title={isListening ? 'Stop voice dictation' : 'Voice dictation'}
                  aria-label="Voice dictation"
                  className={`flex h-9 w-9 items-center justify-center rounded-full transition-all ${
                    isListening
                      ? 'bg-rose-500 text-white animate-pulse'
                      : 'text-[#5F5A54] dark:text-[#A69E94] hover:bg-black/[0.06] dark:hover:bg-white/10'
                  }`}
                >
                  <IconMicrophone size={18} stroke={1.9} />
                </button>

                {messageIsStreaming ? (
                  <button
                    type="button"
                    onClick={handleStopConversation}
                    aria-label="Stop generation"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-500 text-white hover:bg-rose-600 transition-all"
                  >
                    <IconPlayerStop size={17} />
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
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514] hover:opacity-90 disabled:opacity-30 transition-all active:scale-95"
                  >
                    <IconArrowUp size={18} stroke={2.4} />
                  </button>
                )}
              </div>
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
