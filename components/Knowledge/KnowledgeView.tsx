import {
  IconBook2,
  IconCards,
  IconDatabase,
  IconFileText,
  IconFileTypePdf,
  IconListCheck,
  IconNotebook,
  IconPlus,
  IconSearch,
  IconShieldLock,
  IconSparkles,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { DragEvent, FC, useContext, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { v4 as uuidv4 } from 'uuid';

import HomeContext from '@/pages/api/home/home.context';
import { DEFAULT_PERSONAS } from '@/types/persona';
import { KnowledgeDocument } from '@/types/rag';
import { chunkDocument, retrieveRelevantChunks } from '@/utils/app/localRag';

export const KnowledgeView: FC = () => {
  const {
    state: { knowledgeDocs, selectedConversation },
    dispatch: homeDispatch,
    handleUpdateConversation,
    setActiveView,
  } = useContext(HomeContext);

  const [isDragging, setIsDragging] = useState(false);
  const [isIngesting, setIsIngesting] = useState(false);
  const [testQuery, setTestQuery] = useState('');
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const persistDocs = (next: KnowledgeDocument[]) => {
    homeDispatch({ field: 'knowledgeDocs', value: next });
    localStorage.setItem('novaKnowledgeDocs', JSON.stringify(next));
  };

  const ingestTextDocument = (
    name: string,
    text: string,
    kind: KnowledgeDocument['kind'],
    size: number,
  ) => {
    const id = uuidv4();
    const chunks = chunkDocument(text, id, name);
    if (chunks.length === 0) {
      toast.error(`No readable text found in ${name}`);
      return;
    }
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    const doc: KnowledgeDocument = {
      id,
      name,
      kind,
      size,
      createdAt: Date.now(),
      active: true,
      wordCount,
      chunks,
    };
    persistDocs([doc, ...knowledgeDocs]);
    homeDispatch({ field: 'ragEnabled', value: true });
    toast.success(`Indexed ${name} (${chunks.length} chunks)`);
  };

  const handleFiles = async (files: File[]) => {
    for (const file of files) {
      const lower = file.name.toLowerCase();
      if (file.type.includes('pdf') || lower.endsWith('.pdf')) {
        setIsIngesting(true);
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
          if (!res.ok) throw new Error('Failed to parse PDF');
          const parsed = await res.json();
          ingestTextDocument(file.name, parsed.text || '', 'pdf', file.size);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : `Failed to index ${file.name}`);
        } finally {
          setIsIngesting(false);
        }
      } else {
        try {
          const text = await file.text();
          ingestTextDocument(
            file.name,
            text,
            lower.endsWith('.md') ? 'markdown' : 'text',
            file.size,
          );
        } catch {
          toast.error(`Could not read ${file.name}`);
        }
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) handleFiles(files);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteBody.trim()) {
      toast.error('Provide both a note title and content');
      return;
    }
    ingestTextDocument(
      noteTitle.trim(),
      noteBody.trim(),
      'note',
      new Blob([noteBody]).size,
    );
    setNoteTitle('');
    setNoteBody('');
    setShowNoteModal(false);
  };

  const toggleDocActive = (id: string) => {
    persistDocs(
      knowledgeDocs.map((d) => (d.id === id ? { ...d, active: !d.active } : d)),
    );
  };

  const deleteDoc = (id: string) => {
    persistDocs(knowledgeDocs.filter((d) => d.id !== id));
    toast.success('Document removed');
  };

  const launchStudyAction = (promptText: string) => {
    const studyPersona = DEFAULT_PERSONAS.find((p) => p.id === 'study');
    if (selectedConversation && studyPersona) {
      handleUpdateConversation(selectedConversation, {
        key: 'prompt',
        value: studyPersona.prompt,
      });
    }
    homeDispatch({ field: 'ragEnabled', value: true });
    homeDispatch({ field: 'composerDraft', value: promptText });
    setActiveView('chat');
  };

  const activeDocs = useMemo(
    () => knowledgeDocs.filter((d) => d.active),
    [knowledgeDocs],
  );

  const totalChunks = useMemo(
    () => activeDocs.reduce((sum, d) => sum + d.chunks.length, 0),
    [activeDocs],
  );

  const liveMatches = useMemo(() => {
    if (!testQuery.trim()) return [];
    return retrieveRelevantChunks(testQuery, knowledgeDocs, 4);
  }, [testQuery, knowledgeDocs]);

  return (
    <div className="flex-1 h-full overflow-y-auto px-5 sm:px-8 py-5 sm:py-7 pb-24 sm:pb-10">
      <div className="mx-auto max-w-[1220px] space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-[12px] font-bold uppercase tracking-widest text-[#F48444]">
              On-Device BM25 Document Intelligence
            </div>
            <h1 className="mt-1 text-3xl sm:text-[38px] font-bold tracking-[-0.025em] leading-tight">
              Knowledge Base &amp; Study Studio
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="studio-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-semibold text-emerald-700 dark:text-emerald-300">
              <IconShieldLock size={15} />
              <span>100% Local • {activeDocs.length} Docs / {totalChunks} Chunks</span>
            </span>

            <button
              type="button"
              onClick={() => setShowNoteModal(true)}
              className="studio-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold"
            >
              <IconPlus size={15} />
              <span>Paste Study Note</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.txt,.md,.markdown,.csv,.json"
              className="sr-only"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                if (files.length > 0) handleFiles(files);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514] px-4 py-2 text-[13px] font-bold transition-transform hover:scale-[1.02]"
            >
              <IconUpload size={15} />
              <span>Upload PDF / Notes</span>
            </button>
          </div>
        </div>

        {/* Upload Dropzone + Study Mode Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div
            onDrop={handleDrop}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onClick={() => fileInputRef.current?.click()}
            className={`studio-card-ink lg:col-span-5 cursor-pointer rounded-[30px] border-2 border-dashed p-7 flex flex-col items-center justify-center text-center transition-all ${
              isDragging
                ? 'border-[#E8F042] scale-[1.01]'
                : 'border-white/20 hover:border-[#E8F042]/70'
            }`}
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8F042] text-[#161514]">
              <IconDatabase size={26} stroke={1.8} />
            </div>
            <div className="text-lg font-bold text-[#FAF7F2]">
              {isIngesting
                ? 'Indexing document chunks...'
                : 'Drop lecture PDFs, syllabus, or notes'}
            </div>
            <p className="mt-2 text-[13.5px] text-white/70 max-w-xs leading-relaxed">
              Chunked and indexed locally in your browser using BM25 ranking — zero external vector cloud required.
            </p>
          </div>

          {/* Student Study Actions */}
          <div className="studio-card lg:col-span-7 rounded-[30px] p-6 sm:p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-lg font-bold tracking-tight">
                  Student Study Studio
                </h2>
                <span className="text-[12px] font-semibold text-[#5F5A54] dark:text-[#A69E94]">
                  Auto-activates Study Tutor + Citations
                </span>
              </div>
              <p className="text-[13.5px] text-[#5F5A54] dark:text-[#A69E94] mb-4">
                Turn indexed course material into interactive exam prep in one click.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    title: 'Generate 5-Question Quiz',
                    desc: 'Test active recall with answers & explanations',
                    icon: <IconListCheck size={17} />,
                    tile: 'studio-card-coral',
                    prompt:
                      'Using my indexed knowledge base documents, generate a 5-question multiple-choice quiz with an answer key and brief explanations citing each source.',
                  },
                  {
                    title: 'Create Study Flashcards',
                    desc: 'Front/back Q&A pairs for rapid memorization',
                    icon: <IconCards size={17} />,
                    tile: 'studio-card-citron',
                    prompt:
                      'Create 8 concise Q&A flashcards covering the most important concepts and definitions in my indexed knowledge base.',
                  },
                  {
                    title: 'Extract Formulas & Terms',
                    desc: 'High-yield cheat sheet before exams',
                    icon: <IconNotebook size={17} />,
                    tile: 'studio-card-subtle',
                    prompt:
                      'Extract a structured cheat sheet of all key terms, definitions, and core mechanisms from my indexed study documents.',
                  },
                  {
                    title: 'Explain Like I Am New',
                    desc: 'Intuitive breakdown with everyday analogies',
                    icon: <IconSparkles size={17} />,
                    tile: 'studio-card-subtle',
                    prompt:
                      'Summarize the core topics in my indexed study notes in plain, intuitive language with real-world analogies.',
                  },
                ].map((act) => (
                  <button
                    key={act.title}
                    type="button"
                    onClick={() => launchStudyAction(act.prompt)}
                    className={`${act.tile} rounded-2xl p-4 text-left transition-all hover:-translate-y-0.5`}
                  >
                    <div className="flex items-center gap-2 text-[14px] font-bold">
                      {act.icon}
                      <span>{act.title}</span>
                    </div>
                    <div className="mt-1.5 text-[12.5px] opacity-80 leading-snug">
                      {act.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live Retrieval Inspector */}
        <div className="liquid-glass rounded-3xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Live Retrieval Simulator
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Preview the exact document chunks NOVA injects into the LLM for any query.
              </p>
            </div>
            <div className="relative flex items-center w-full sm:w-80">
              <IconSearch
                size={14}
                className="pointer-events-none absolute left-3 text-slate-400"
              />
              <input
                type="text"
                value={testQuery}
                onChange={(e) => setTestQuery(e.target.value)}
                placeholder="Test retrieval query (e.g. page table TLB)..."
                className="w-full rounded-full border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] py-2 pl-8 pr-4 text-xs text-slate-900 dark:text-white placeholder-slate-400"
              />
            </div>
          </div>

          {testQuery.trim() && (
            <div className="mt-3 space-y-2">
              {liveMatches.length === 0 ? (
                <div className="rounded-2xl bg-black/[0.03] dark:bg-white/[0.03] p-4 text-xs text-slate-500 dark:text-zinc-400 text-center">
                  No matching chunks found in active documents for &ldquo;{testQuery}&rdquo;.
                </div>
              ) : (
                liveMatches.map((m) => (
                  <div
                    key={`${m.docId}-${m.chunkIndex}`}
                    className="rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {m.docName} • Chunk #{m.chunkIndex}
                      </span>
                      <span className="rounded-full bg-[#F48444]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#F48444]">
                        {m.matchPercent}% match
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-zinc-300 leading-relaxed">
                      {m.excerpt}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Indexed Documents List */}
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 px-1">
            Indexed Documents ({knowledgeDocs.length})
          </h2>

          {knowledgeDocs.length === 0 ? (
            <div className="liquid-glass rounded-3xl p-10 text-center">
              <IconBook2
                size={32}
                stroke={1.5}
                className="mx-auto mb-2.5 text-slate-400 dark:text-zinc-500"
              />
              <div className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                No documents indexed yet
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                Upload a PDF or paste lecture notes above — or load the College Demo Workspace in Settings.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {knowledgeDocs.map((doc) => (
                <div
                  key={doc.id}
                  className={`liquid-glass rounded-3xl p-4 flex flex-col justify-between gap-3 transition-opacity ${
                    doc.active ? 'opacity-100' : 'opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-black/5 dark:bg-white/10">
                        {doc.kind === 'pdf' ? (
                          <IconFileTypePdf size={18} className="text-rose-500" />
                        ) : (
                          <IconFileText size={18} className="text-[#F48444]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {doc.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                          {doc.chunks.length} chunks • {doc.wordCount.toLocaleString()} words
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteDoc(doc.id)}
                      aria-label="Delete document"
                      className="rounded-full p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                    >
                      <IconTrash size={14} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-black/5 dark:border-white/10 text-xs">
                    <span className="uppercase font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                      {doc.kind}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleDocActive(doc.id)}
                      className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                        doc.active
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-black/5 dark:bg-white/10 text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      {doc.active ? 'Included in RAG' : 'Paused'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Paste Study Note Modal */}
      {showNoteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm px-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowNoteModal(false);
          }}
        >
          <form
            onSubmit={handleAddNote}
            className="liquid-glass-elevated w-full max-w-lg rounded-3xl p-6 text-slate-900 dark:text-white space-y-4 animate-scale-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Add Local Study Note</h3>
              <button
                type="button"
                onClick={() => setShowNoteModal(false)}
                className="rounded-full p-1 hover:bg-black/5 dark:hover:bg-white/10"
              >
                <IconX size={18} />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
                Title
              </label>
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="e.g. CS301 Operating Systems — Lecture 4"
                className="w-full rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
                Content
              </label>
              <textarea
                rows={7}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Paste lecture notes, syllabus, textbook excerpts, or research snippets..."
                className="w-full resize-none rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] p-3 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNoteModal(false)}
                className="liquid-pill rounded-full px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514] px-5 py-2 text-xs font-bold"
              >
                Index Note Locally
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

