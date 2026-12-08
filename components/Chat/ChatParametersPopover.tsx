import {
  IconAdjustmentsHorizontal,
  IconChevronDown,
  IconChevronUp,
  IconX,
} from '@tabler/icons-react';
import { FC, useState } from 'react';

import { Conversation, GenerationOptions } from '@/types/chat';
import { DEFAULT_PERSONAS } from '@/types/persona';
import {
  DEFAULT_NUM_CTX,
  DEFAULT_NUM_PREDICT,
  DEFAULT_REPEAT_PENALTY,
  DEFAULT_TOP_P,
} from '@/utils/app/const';

interface Props {
  conversation: Conversation;
  onUpdateField: (key: string, value: any) => void;
  onClose: () => void;
}

const TEMP_STEPS = [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.2];

export const ChatParametersPopover: FC<Props> = ({
  conversation,
  onUpdateField,
  onClose,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const temp = conversation.temperature ?? 0.7;
  const opts: Partial<GenerationOptions> = conversation.options || {};

  const updateOption = (key: keyof GenerationOptions, value: number | undefined) => {
    onUpdateField('options', {
      ...opts,
      [key]: value,
    });
  };

  return (
    <div className="liquid-glass-elevated w-[340px] sm:w-[390px] rounded-3xl p-4 text-slate-900 dark:text-white animate-scale-in">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <IconAdjustmentsHorizontal size={17} className="text-apple-blue" />
          <span className="text-sm font-semibold">Model Parameters & Persona</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close parameters"
          className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-500 dark:text-zinc-400"
        >
          <IconX size={15} />
        </button>
      </div>

      {/* Creativity Step Bar (inspired by Image 2 tactile step bar) */}
      <div className="mb-4 rounded-2xl border border-black/5 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-600 dark:text-zinc-300">
            Creativity (Temperature)
          </span>
          <span className="rounded-full bg-black/5 dark:bg-white/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums">
            {temp.toFixed(1)}
          </span>
        </div>

        <div className="grid grid-cols-12 gap-1.5 my-2.5">
          {TEMP_STEPS.map((stepVal) => {
            const active = temp >= stepVal - 0.01;
            const isExact = Math.abs(temp - stepVal) < 0.05;
            return (
              <button
                key={stepVal}
                type="button"
                title={`Temperature ${stepVal.toFixed(1)}`}
                onClick={() => onUpdateField('temperature', stepVal)}
                className={`h-7 rounded-lg transition-all duration-150 ${
                  isExact
                    ? 'bg-apple-blue ring-2 ring-apple-blue/40 scale-105'
                    : active
                    ? 'bg-slate-800/80 dark:bg-white/80'
                    : 'bg-black/10 dark:bg-white/10 hover:bg-black/20 dark:hover:bg-white/20'
                }`}
              />
            );
          })}
        </div>

        <div className="liquid-segment grid grid-cols-3 gap-1 mt-2 text-[11px] font-medium">
          {[
            { label: 'Precise', val: 0.2 },
            { label: 'Balanced', val: 0.7 },
            { label: 'Creative', val: 1.0 },
          ].map((preset) => {
            const selected = Math.abs(temp - preset.val) < 0.06;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onUpdateField('temperature', preset.val)}
                className={`rounded-full py-1 transition-all ${
                  selected
                    ? 'liquid-segment-active'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Persona Quick Pills */}
      <div className="mb-3">
        <div className="text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1.5">
          Active Persona
        </div>
        <div className="flex flex-wrap gap-1.5">
          {DEFAULT_PERSONAS.map((persona) => {
            const active = conversation.prompt === persona.prompt;
            return (
              <button
                key={persona.id}
                type="button"
                onClick={() => {
                  onUpdateField('prompt', persona.prompt);
                  if (persona.temperature !== undefined) {
                    onUpdateField('temperature', persona.temperature);
                  }
                }}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
                  active
                    ? 'bg-apple-blue text-white shadow-glass-sm'
                    : 'bg-black/5 dark:bg-white/[0.07] text-slate-700 dark:text-zinc-300 hover:bg-black/10 dark:hover:bg-white/15'
                }`}
              >
                {persona.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* System Prompt */}
      <div className="mb-3">
        <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1.5">
          System Instructions
        </label>
        <textarea
          rows={3}
          value={conversation.prompt || ''}
          onChange={(e) => onUpdateField('prompt', e.target.value)}
          placeholder="Define how NOVA should reason and respond..."
          className="w-full resize-none rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] p-2.5 text-xs leading-relaxed text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-apple-blue/60"
        />
      </div>

      {/* Advanced Inference Disclosure */}
      <button
        type="button"
        onClick={() => setShowAdvanced((v) => !v)}
        className="flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/5"
      >
        <span>Advanced Inference Options</span>
        {showAdvanced ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
      </button>

      {showAdvanced && (
        <div className="mt-2 grid grid-cols-2 gap-2.5 rounded-2xl border border-black/5 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.03] p-3 text-xs">
          <div>
            <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
              Context Window
            </label>
            <select
              value={opts.num_ctx ?? DEFAULT_NUM_CTX}
              onChange={(e) => updateOption('num_ctx', parseInt(e.target.value, 10))}
              className="w-full rounded-xl border border-black/10 dark:border-white/10 bg-white/80 dark:bg-[#16181E] px-2 py-1.5 text-xs"
            >
              {[2048, 4096, 8192, 16384, 32768].map((ctx) => (
                <option key={ctx} value={ctx}>
                  {ctx.toLocaleString()} tokens
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
              Max Output
            </label>
            <input
              type="number"
              min={128}
              max={16384}
              step={128}
              value={opts.num_predict ?? DEFAULT_NUM_PREDICT}
              onChange={(e) =>
                updateOption('num_predict', parseInt(e.target.value, 10) || DEFAULT_NUM_PREDICT)
              }
              className="w-full rounded-xl border border-black/10 dark:border-white/10 bg-white/80 dark:bg-[#16181E] px-2 py-1.5 text-xs tabular-nums"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
              Top P ({(opts.top_p ?? DEFAULT_TOP_P).toFixed(2)})
            </label>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={opts.top_p ?? DEFAULT_TOP_P}
              onChange={(e) => updateOption('top_p', parseFloat(e.target.value))}
              className="w-full accent-apple-blue"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
              Repeat Penalty ({(opts.repeat_penalty ?? DEFAULT_REPEAT_PENALTY).toFixed(2)})
            </label>
            <input
              type="range"
              min={0.9}
              max={1.5}
              step={0.05}
              value={opts.repeat_penalty ?? DEFAULT_REPEAT_PENALTY}
              onChange={(e) => updateOption('repeat_penalty', parseFloat(e.target.value))}
              className="w-full accent-apple-blue"
            />
          </div>
        </div>
      )}
    </div>
  );
};

