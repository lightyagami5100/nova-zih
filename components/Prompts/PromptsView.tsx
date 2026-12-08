import {
  IconCheck,
  IconMessageCircle,
  IconPlus,
  IconSearch,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { FC, useContext, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { v4 as uuidv4 } from 'uuid';

import HomeContext from '@/pages/api/home/home.context';
import { OllamaModels, OllamaModelID } from '@/types/ollama';
import { DEFAULT_PERSONAS } from '@/types/persona';
import { Prompt } from '@/types/prompt';
import { savePrompts } from '@/utils/app/prompts';

export const PromptsView: FC = () => {
  const {
    state: { prompts, selectedConversation, models, defaultModelId },
    dispatch: homeDispatch,
    handleUpdateConversation,
    setActiveView,
  } = useContext(HomeContext);

  const [search, setSearch] = useState('');
  const [editingPrompt, setEditingPrompt] = useState<Prompt | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');

  const filteredPrompts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return prompts;
    return prompts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q),
    );
  }, [prompts, search]);

  const startNew = () => {
    setEditingPrompt({
      id: uuidv4(),
      name: '',
      description: '',
      content: '',
      model:
        models[0] ||
        OllamaModels[defaultModelId || OllamaModelID.DEFAULTMODEL],
      folderId: null,
    });
    setName('');
    setDescription('');
    setContent('');
  };

  const startEdit = (p: Prompt) => {
    setEditingPrompt(p);
    setName(p.name);
    setDescription(p.description);
    setContent(p.content);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPrompt || !name.trim() || !content.trim()) {
      toast.error('Provide a title and prompt content');
      return;
    }

    const updatedItem: Prompt = {
      ...editingPrompt,
      name: name.trim(),
      description: description.trim(),
      content: content.trim(),
    };

    const exists = prompts.some((p) => p.id === updatedItem.id);
    const nextPrompts = exists
      ? prompts.map((p) => (p.id === updatedItem.id ? updatedItem : p))
      : [updatedItem, ...prompts];

    homeDispatch({ field: 'prompts', value: nextPrompts });
    savePrompts(nextPrompts);
    setEditingPrompt(null);
    toast.success('Prompt saved');
  };

  const handleDelete = (id: string) => {
    const next = prompts.filter((p) => p.id !== id);
    homeDispatch({ field: 'prompts', value: next });
    savePrompts(next);
    toast.success('Prompt deleted');
  };

  const applyPersona = (promptText: string, temperature?: number, label?: string) => {
    if (selectedConversation) {
      handleUpdateConversation(selectedConversation, {
        key: 'prompt',
        value: promptText,
      });
      if (temperature !== undefined) {
        handleUpdateConversation(selectedConversation, {
          key: 'temperature',
          value: temperature,
        });
      }
    }
    toast.success(`Activated ${label || 'persona'}`);
    setActiveView('chat');
  };

  const insertIntoComposer = (promptText: string) => {
    homeDispatch({ field: 'composerDraft', value: promptText });
    setActiveView('chat');
  };

  return (
    <div className="flex-1 h-full overflow-y-auto px-4 sm:px-6 py-4 sm:py-6 pb-24 sm:pb-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              System Personas & Templates
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Personas & Prompts
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex items-center">
              <IconSearch
                size={14}
                className="pointer-events-none absolute left-3 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search library..."
                className="rounded-full border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-white placeholder-slate-400"
              />
            </div>

            <button
              type="button"
              onClick={startNew}
              className="inline-flex items-center gap-1.5 rounded-full bg-apple-blue hover:bg-apple-blueHover px-4 py-1.5 text-xs font-medium text-white shadow-glass-pill"
            >
              <IconPlus size={14} />
              <span>New Prompt</span>
            </button>
          </div>
        </div>

        {/* Built-in NOVA Personas */}
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 px-1">
            Curated NOVA Personas
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {DEFAULT_PERSONAS.map((persona) => {
              const active = selectedConversation?.prompt === persona.prompt;
              return (
                <div
                  key={persona.id}
                  className="liquid-glass rounded-3xl p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {persona.name}
                      </span>
                      {active && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-300">
                          <IconCheck size={11} />
                          Active
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                      {persona.tagline}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-black/5 dark:border-white/10">
                    <span className="text-[11px] text-slate-400 dark:text-zinc-500 tabular-nums">
                      Temp {(persona.temperature ?? 0.7).toFixed(1)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        applyPersona(persona.prompt, persona.temperature, persona.name)
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-black/5 dark:bg-white/10 hover:bg-apple-blue hover:text-white px-3 py-1 text-xs font-medium transition-colors"
                    >
                      <IconSparkles size={13} />
                      Use Persona
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* User Saved Prompts */}
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 px-1">
            Saved Prompt Templates ({filteredPrompts.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredPrompts.map((p) => (
              <div
                key={p.id}
                className="liquid-glass rounded-3xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {p.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      aria-label="Delete prompt"
                      className="rounded-full p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                    >
                      <IconTrash size={14} />
                    </button>
                  </div>
                  {p.description && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                      {p.description}
                    </p>
                  )}
                  <p className="mt-2 line-clamp-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] p-2.5 text-xs text-slate-600 dark:text-zinc-300 font-mono">
                    {p.content}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => startEdit(p)}
                    className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                  >
                    Edit
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => insertIntoComposer(p.content)}
                      className="liquid-pill inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium"
                    >
                      <IconMessageCircle size={13} />
                      Insert
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPersona(p.content, undefined, p.name)}
                      className="rounded-full bg-apple-blue px-3 py-1 text-xs font-medium text-white"
                    >
                      Set System
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Prompt Editor Modal */}
      {editingPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm px-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditingPrompt(null);
          }}
        >
          <form
            onSubmit={handleSave}
            className="liquid-glass-elevated w-full max-w-lg rounded-3xl p-6 text-slate-900 dark:text-white space-y-4 animate-scale-in"
          >
            <h3 className="text-lg font-semibold">
              {name ? `Edit: ${name}` : 'Create Prompt Template'}
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
                Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Code Review Checklist"
                className="w-full rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary..."
                className="w-full rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1">
                Prompt Content (supports {'{{variable}}'} placeholders)
              </label>
              <textarea
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your prompt instructions..."
                className="w-full resize-none rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] p-3 text-sm font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPrompt(null)}
                className="liquid-pill rounded-full px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-apple-blue hover:bg-apple-blueHover px-5 py-2 text-xs font-medium text-white shadow-glass-pill"
              >
                Save Prompt
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

