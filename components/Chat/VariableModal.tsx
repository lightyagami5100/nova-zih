import { FC, KeyboardEvent, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Prompt } from '@/types/prompt';

interface Props {
  prompt: Prompt;
  variables: string[];
  onSubmit: (updatedVariables: string[]) => void;
  onClose: () => void;
}

export const VariableModal: FC<Props> = ({
  prompt,
  variables,
  onSubmit,
  onClose,
}) => {
  const [updatedVariables, setUpdatedVariables] = useState<
    { key: string; value: string }[]
  >(
    variables
      .map((variable) => ({ key: variable, value: '' }))
      .filter(
        (item, index, array) =>
          array.findIndex((t) => t.key === item.key) === index,
      ),
  );

  const modalRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLTextAreaElement>(null);

  const handleChange = (index: number, value: string) => {
    setUpdatedVariables((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], value };
      return updated;
    });
  };

  const handleSubmit = () => {
    if (updatedVariables.some((variable) => variable.value.trim() === '')) {
      toast.error('Please fill out all prompt variables');
      return;
    }

    onSubmit(updatedVariables.map((variable) => variable.value));
    onClose();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    window.addEventListener('mousedown', handleOutsideClick);
    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, [onClose]);

  useEffect(() => {
    nameInputRef.current?.focus();
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm px-4"
      onKeyDown={handleKeyDown}
    >
      <div
        ref={modalRef}
        className="liquid-glass-elevated w-full max-w-lg max-h-[80vh] overflow-y-auto rounded-3xl p-6 text-slate-900 dark:text-white animate-scale-in"
        role="dialog"
      >
        <div className="mb-1 text-lg font-semibold">{prompt?.name}</div>
        {prompt?.description && (
          <div className="mb-4 text-xs text-slate-500 dark:text-zinc-400">
            {prompt.description}
          </div>
        )}

        <div className="space-y-3">
          {updatedVariables.map((variable, index) => (
            <div key={variable.key}>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-300">
                {variable.key}
              </label>
              <textarea
                ref={index === 0 ? nameInputRef : undefined}
                className="w-full resize-none rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-apple-blue/60"
                placeholder={`Enter value for ${variable.key}...`}
                value={variable.value}
                onChange={(e) => handleChange(index, e.target.value)}
                rows={3}
              />
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="liquid-pill rounded-full px-4 py-2 text-xs font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            className="rounded-full bg-apple-blue hover:bg-apple-blueHover px-5 py-2 text-xs font-medium text-white shadow-glass-pill"
            onClick={handleSubmit}
          >
            Insert Prompt
          </button>
        </div>
      </div>
    </div>
  );
};
