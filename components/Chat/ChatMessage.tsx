import {
  IconArrowBackUp,
  IconBook2,
  IconBrain,
  IconChartAreaLine,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconCopy,
  IconEdit,
  IconFileText,
  IconFileTypePdf,
  IconPlayerStop,
  IconRefresh,
  IconSparkles,
  IconThumbDown,
  IconThumbUp,
  IconTrash,
  IconVolume,
} from '@tabler/icons-react';
import { FC, memo, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'next-i18next';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';

import { updateConversation } from '@/utils/app/conversation';
import { extractNovaActions } from '@/utils/app/financeAgent';
import { Message } from '@/types/chat';
import HomeContext from '@/pages/api/home/home.context';
import { useTextToSpeech } from '@/hooks/useTextToSpeech';

import { CodeBlock } from '../Markdown/CodeBlock';
import { MemoizedReactMarkdown } from '../Markdown/MemoizedReactMarkdown';

export interface Props {
  message: Message;
  messageIndex: number;
  onEdit?: (editedMessage: Message) => void;
  onSend?: (message: Message) => void;
  onRegenerate?: () => void;
  onUndoAction?: (messageIndex: number, actionId: string) => void;
}

function splitThinkContent(rawContent: string, externalThinking?: string) {
  let thinking = externalThinking || '';
  let body = rawContent || '';

  const thinkMatch = body.match(/<think>([\s\S]*?)(<\/think>|$)/i);
  if (thinkMatch) {
    const inner = thinkMatch[1].trim();
    if (inner) {
      thinking = thinking ? `${thinking}\n${inner}` : inner;
    }
    body = body.replace(/<think>[\s\S]*?(<\/think>|$)/gi, '').trimStart();
  }

  const { cleanText } = extractNovaActions(body);
  return { thinking: thinking.trim(), body: cleanText };
}

function formatTime(ts?: number): string {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const ChatMessage: FC<Props> = memo(
  ({ message, messageIndex, onEdit, onSend, onRegenerate, onUndoAction }) => {
    const { t } = useTranslation('chat');
    const {
      state: { selectedConversation, conversations, messageIsStreaming },
      dispatch: homeDispatch,
      setActiveView,
    } = useContext(HomeContext);

    const [isEditing, setIsEditing] = useState(false);
    const [isTyping, setIsTyping] = useState(false);
    const [messageContent, setMessageContent] = useState(message.content);
    const [copied, setCopied] = useState(false);
    const [showThinking, setShowThinking] = useState(false);
    const [activeCitationIdx, setActiveCitationIdx] = useState<number | null>(null);

    const { isSpeaking, speak, cancel } = useTextToSpeech();
    const [isMessageSpeaking, setIsMessageSpeaking] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const isLastMessage =
      messageIndex === (selectedConversation?.messages.length ?? 0) - 1;
    const isActivelyStreaming = messageIsStreaming && isLastMessage;

    useEffect(() => {
      if (!isSpeaking) setIsMessageSpeaking(false);
    }, [isSpeaking]);

    useEffect(() => {
      setMessageContent(message.content);
    }, [message.content]);

    useEffect(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = 'inherit';
        textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
      }
    }, [isEditing]);

    const { thinking, body } = useMemo(
      () => splitThinkContent(message.content, message.thinking),
      [message.content, message.thinking],
    );

    const { cleanBody, suggestions } = useMemo(() => {
      const suggestionRegex = /\[SUGGESTION:\s*(.*?)\]/g;
      const found = Array.from(body.matchAll(suggestionRegex), (m) => m[1].trim()).filter(
        Boolean,
      );
      const stripped = body.split('[SUGGESTION:')[0];
      return { cleanBody: stripped, suggestions: found };
    }, [body]);

    const handleSpeak = () => {
      if (isMessageSpeaking) {
        cancel();
        setIsMessageSpeaking(false);
      } else {
        speak(cleanBody);
        setIsMessageSpeaking(true);
      }
    };

    const handleEditSubmit = () => {
      if (messageContent.trim().length > 0 && selectedConversation && onEdit) {
        onEdit({ ...message, content: messageContent });
      }
      setIsEditing(false);
    };

    const handleDeleteMessage = () => {
      if (!selectedConversation) return;
      const nextMessages = [...selectedConversation.messages];
      if (
        messageIndex < nextMessages.length - 1 &&
        nextMessages[messageIndex + 1]?.role === 'assistant' &&
        message.role === 'user'
      ) {
        nextMessages.splice(messageIndex, 2);
      } else {
        nextMessages.splice(messageIndex, 1);
      }
      const updated = { ...selectedConversation, messages: nextMessages };
      const { single, all } = updateConversation(updated, conversations);
      homeDispatch({ field: 'selectedConversation', value: single });
      homeDispatch({ field: 'conversations', value: all });
    };

    const handleRating = (rating: 'up' | 'down') => {
      if (!selectedConversation) return;
      const nextRating = message.rating === rating ? null : rating;
      const nextMessages = selectedConversation.messages.map((m, idx) =>
        idx === messageIndex ? { ...m, rating: nextRating } : m,
      );
      const updated = { ...selectedConversation, messages: nextMessages };
      const { single, all } = updateConversation(updated, conversations);
      homeDispatch({ field: 'selectedConversation', value: single });
      homeDispatch({ field: 'conversations', value: all });
    };

    const copyOnClick = () => {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(cleanBody || message.content).then(() => {
        setCopied(true);
        toast.success(t('Copied message') || 'Copied message');
        setTimeout(() => setCopied(false), 1800);
      });
    };

    if (message.role === 'user') {
      return (
        <div
          className="group mx-auto max-w-3xl px-4 mb-5 flex flex-col items-end animate-fade-in"
          style={{ overflowWrap: 'anywhere' }}
        >
          {isEditing ? (
            <div className="liquid-glass-elevated w-full rounded-3xl p-4">
              <textarea
                ref={textareaRef}
                className="w-full resize-none rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] p-3 text-sm text-slate-900 dark:text-white focus:border-apple-blue/60"
                value={messageContent}
                onChange={(e) => {
                  setMessageContent(e.target.value);
                  if (textareaRef.current) {
                    textareaRef.current.style.height = 'inherit';
                    textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isTyping && !e.shiftKey) {
                    e.preventDefault();
                    handleEditSubmit();
                  } else if (e.key === 'Escape') {
                    setMessageContent(message.content);
                    setIsEditing(false);
                  }
                }}
                onCompositionStart={() => setIsTyping(true)}
                onCompositionEnd={() => setIsTyping(false)}
              />
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  className="liquid-pill rounded-full px-4 py-1.5 text-xs font-medium"
                  onClick={() => {
                    setMessageContent(message.content);
                    setIsEditing(false);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="rounded-full bg-apple-blue hover:bg-apple-blueHover px-4 py-1.5 text-xs font-medium text-white shadow-glass-sm"
                  onClick={handleEditSubmit}
                  disabled={messageContent.trim().length === 0}
                >
                  Save & Resend
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-[85%] sm:max-w-[78%]">
              <div className="liquid-glass-elevated rounded-[24px] rounded-tr-[8px] px-4 py-3 text-sm leading-relaxed text-slate-900 dark:text-zinc-100">
                {message.images && message.images.length > 0 && (
                  <div className="mb-2.5 flex flex-wrap gap-2">
                    {message.images.map((img, i) => (
                      <img
                        key={i}
                        src={
                          img.startsWith('data:')
                            ? img
                            : `data:image/png;base64,${img}`
                        }
                        alt={`Attachment ${i + 1}`}
                        className="max-h-48 rounded-2xl border border-black/10 dark:border-white/15 object-cover"
                      />
                    ))}
                  </div>
                )}

                {message.file && (
                  <div className="mb-2 inline-flex items-center gap-2 rounded-2xl border border-black/10 dark:border-white/15 bg-black/[0.04] dark:bg-white/[0.06] px-3 py-1.5 text-xs">
                    {message.file.metadata?.kind === 'pdf' ? (
                      <IconFileTypePdf size={15} className="text-rose-500 shrink-0" />
                    ) : (
                      <IconFileText size={15} className="text-apple-blue shrink-0" />
                    )}
                    <span className="font-medium truncate max-w-[200px]">
                      {message.file.name}
                    </span>
                    {message.file.metadata?.pages && (
                      <span className="text-slate-500 dark:text-zinc-400">
                        {message.file.metadata.pages}p
                      </span>
                    )}
                  </div>
                )}

                <div className="whitespace-pre-wrap">{message.content}</div>
              </div>

              <div className="mt-1.5 flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                {message.timestamp && (
                  <span className="mr-1 text-[11px] text-slate-400 dark:text-zinc-500 tabular-nums">
                    {formatTime(message.timestamp)}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  title="Edit & resend"
                  className="rounded-full p-1.5 text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <IconEdit size={14} />
                </button>
                <button
                  type="button"
                  onClick={copyOnClick}
                  title="Copy"
                  className="rounded-full p-1.5 text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10"
                >
                  {copied ? (
                    <IconCheck size={14} className="text-emerald-500" />
                  ) : (
                    <IconCopy size={14} />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDeleteMessage}
                  title="Delete"
                  className="rounded-full p-1.5 text-slate-500 hover:text-rose-500 dark:text-zinc-400 dark:hover:text-rose-400 hover:bg-rose-500/10"
                >
                  <IconTrash size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        className="group mx-auto max-w-3xl px-4 mb-6 animate-fade-in"
        style={{ overflowWrap: 'anywhere' }}
      >
        <div className="liquid-glass rounded-3xl p-4 sm:p-5">
          {/* Header Meta */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-apple-blue/15 text-apple-blue">
                <IconSparkles size={15} stroke={1.8} />
              </span>
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                NOVA
              </span>
              {(message.model || selectedConversation?.model?.name) && (
                <span className="rounded-full bg-black/5 dark:bg-white/10 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:text-zinc-300">
                  {message.model || selectedConversation?.model?.name}
                </span>
              )}
              {message.timestamp && (
                <span className="text-[11px] text-slate-400 dark:text-zinc-500 tabular-nums">
                  {formatTime(message.timestamp)}
                </span>
              )}
            </div>

            {message.stats?.tokensPerSec && (
              <span className="rounded-full border border-black/5 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-2.5 py-0.5 font-mono text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                {message.stats.tokensPerSec} tok/s
              </span>
            )}
          </div>

          {/* Reasoning / Thinking Accordion */}
          {thinking && (
            <div className="mb-3 rounded-2xl border border-black/5 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowThinking((v) => !v)}
                className="flex w-full items-center justify-between px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
              >
                <span className="flex items-center gap-2">
                  <IconBrain
                    size={14}
                    className={`text-amber-500 ${
                      isActivelyStreaming && !cleanBody ? 'animate-pulse' : ''
                    }`}
                  />
                  <span>
                    {isActivelyStreaming && !cleanBody
                      ? 'Reasoning in progress...'
                      : 'Thought process'}
                  </span>
                </span>
                {showThinking ? (
                  <IconChevronDown size={14} />
                ) : (
                  <IconChevronRight size={14} />
                )}
              </button>
              {showThinking && (
                <div className="border-t border-black/5 dark:border-white/10 px-3.5 py-2.5 font-mono text-xs leading-relaxed text-slate-600 dark:text-zinc-400 whitespace-pre-wrap max-h-72 overflow-y-auto">
                  {thinking}
                </div>
              )}
            </div>
          )}

          {/* Message Body */}
          <div className="prose prose-slate dark:prose-invert max-w-none text-sm leading-relaxed">
            <MemoizedReactMarkdown
              remarkPlugins={[remarkGfm, remarkMath]}
              components={{
                code({ className, children, ...props }: any) {
                  const match = /language-(\w+)/.exec(className || '');
                  const inline = !match && !String(children).includes('\n');
                  const textValue = String(children).replace(/\n$/, '');

                  if (!inline) {
                    return (
                      <CodeBlock
                        language={(match && match[1]) || ''}
                        value={textValue}
                        {...props}
                      />
                    );
                  }

                  return (
                    <code
                      className="rounded-md bg-black/5 dark:bg-white/10 px-1.5 py-0.5 font-mono text-[0.85em] text-slate-900 dark:text-zinc-100"
                      {...props}
                    >
                      {children}
                    </code>
                  );
                },
                table({ children }) {
                  return (
                    <div className="my-3 overflow-x-auto rounded-2xl border border-black/10 dark:border-white/10">
                      <table className="min-w-full divide-y divide-black/10 dark:divide-white/10 text-left text-xs">
                        {children}
                      </table>
                    </div>
                  );
                },
                th({ children }) {
                  return (
                    <th className="bg-black/[0.04] dark:bg-white/[0.06] px-3 py-2 font-semibold">
                      {children}
                    </th>
                  );
                },
                td({ children }) {
                  return (
                    <td className="border-t border-black/5 dark:border-white/10 px-3 py-2">
                      {children}
                    </td>
                  );
                },
              }}
            >
              {`${cleanBody}${isActivelyStreaming ? ' ▍' : ''}`}
            </MemoizedReactMarkdown>
          </div>

          {/* Executed Financial Dashboard Action Receipt Cards */}
          {message.executedActions && message.executedActions.length > 0 && (
            <div className="mt-3.5 space-y-2">
              {message.executedActions.map((act) => (
                <div
                  key={act.id}
                  className={`rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                    act.undone
                      ? 'border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.03] opacity-60'
                      : act.txType === 'income'
                      ? 'glass-tile-sage'
                      : 'glass-tile-bronze'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <IconChartAreaLine size={15} className="shrink-0" />
                    <span className={`font-medium ${act.undone ? 'line-through' : ''}`}>
                      {act.summary}
                    </span>
                    {act.undone && (
                      <span className="rounded-full bg-black/10 dark:bg-white/10 px-2 py-0.5 text-[10px]">
                        Reverted
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!act.undone && onUndoAction && (
                      <button
                        type="button"
                        onClick={() => onUndoAction(messageIndex, act.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-black/10 dark:bg-white/15 hover:bg-black/20 dark:hover:bg-white/25 px-2.5 py-1 text-[11px] font-medium"
                      >
                        <IconArrowBackUp size={12} />
                        Undo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveView('finance')}
                      className="rounded-full bg-apple-blue text-white px-2.5 py-1 text-[11px] font-medium"
                    >
                      Open Wealth
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Retrieved Local RAG Citations */}
          {message.citations && message.citations.length > 0 && (
            <div className="mt-3.5 pt-2.5 border-t border-black/5 dark:border-white/10">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1.5">
                <IconBook2 size={13} />
                <span>Grounded Sources ({message.citations.length})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {message.citations.map((c, idx) => (
                  <button
                    key={`${c.docId}-${c.chunkIndex}`}
                    type="button"
                    onClick={() =>
                      setActiveCitationIdx(activeCitationIdx === idx ? null : idx)
                    }
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      activeCitationIdx === idx
                        ? 'bg-apple-blue text-white'
                        : 'bg-black/5 dark:bg-white/10 text-slate-700 dark:text-zinc-300 hover:bg-black/10 dark:hover:bg-white/15'
                    }`}
                  >
                    {c.docName} • #{c.chunkIndex} ({c.matchPercent}%)
                  </button>
                ))}
              </div>
              {activeCitationIdx !== null && message.citations[activeCitationIdx] && (
                <div className="mt-2 rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] p-3 text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
                  {message.citations[activeCitationIdx].excerpt}
                </div>
              )}
            </div>
          )}

          {/* Action Toolbar */}
          {!isActivelyStreaming && (
            <div className="mt-3 pt-2.5 border-t border-black/5 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={copyOnClick}
                  title="Copy response"
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  {copied ? (
                    <>
                      <IconCheck size={14} className="text-emerald-500" />
                      <span className="text-emerald-500">Copied</span>
                    </>
                  ) : (
                    <>
                      <IconCopy size={14} />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleSpeak}
                  title={isMessageSpeaking ? 'Stop speaking' : 'Read aloud'}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  {isMessageSpeaking ? (
                    <>
                      <IconPlayerStop size={14} className="text-apple-blue" />
                      <span className="text-apple-blue">Stop</span>
                    </>
                  ) : (
                    <>
                      <IconVolume size={14} />
                      <span>Listen</span>
                    </>
                  )}
                </button>

                {isLastMessage && onRegenerate && (
                  <button
                    type="button"
                    onClick={onRegenerate}
                    title="Regenerate response"
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                  >
                    <IconRefresh size={14} />
                    <span>Regenerate</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleRating('up')}
                  title="Helpful"
                  className={`rounded-full p-1.5 transition-colors ${
                    message.rating === 'up'
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : 'text-slate-400 hover:text-slate-900 dark:text-zinc-500 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <IconThumbUp size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => handleRating('down')}
                  title="Not helpful"
                  className={`rounded-full p-1.5 transition-colors ${
                    message.rating === 'down'
                      ? 'bg-rose-500/15 text-rose-500'
                      : 'text-slate-400 hover:text-slate-900 dark:text-zinc-500 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <IconThumbDown size={14} />
                </button>
                <button
                  type="button"
                  onClick={handleDeleteMessage}
                  title="Delete message"
                  className="rounded-full p-1.5 text-slate-400 hover:text-rose-500 dark:text-zinc-500 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                >
                  <IconTrash size={14} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Follow-up Suggestion Chips */}
        {suggestions.length > 0 && !isActivelyStreaming && (
          <div className="mt-2.5 flex flex-wrap gap-2 pl-1">
            {suggestions.map((suggestion, idx) => (
              <button
                key={idx}
                type="button"
                className="liquid-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-200"
                onClick={() => onSend?.({ role: 'user', content: suggestion })}
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  },
);
ChatMessage.displayName = 'ChatMessage';
