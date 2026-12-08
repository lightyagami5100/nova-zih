import { IconSearch, IconX } from '@tabler/icons-react';
import { FC, useEffect, useState } from 'react';
import { useTranslation } from 'next-i18next';

interface Props {
  placeholder: string;
  searchTerm: string;
  onSearch: (searchTerm: string) => void;
}

const Search: FC<Props> = ({ placeholder, searchTerm, onSearch }) => {
  const { t } = useTranslation('sidebar');
  const [localTerm, setLocalTerm] = useState(searchTerm);

  useEffect(() => {
    setLocalTerm(searchTerm);
  }, [searchTerm]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localTerm !== searchTerm) {
        onSearch(localTerm);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [localTerm, searchTerm, onSearch]);

  return (
    <div className="relative flex items-center">
      <IconSearch
        size={15}
        className="pointer-events-none absolute left-3 text-slate-400 dark:text-zinc-500"
      />
      <input
        className="w-full flex-1 rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.04] dark:bg-white/[0.05] py-2 pl-9 pr-8 text-[13px] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:border-apple-blue/60 focus:bg-white/70 dark:focus:bg-white/10 transition-all"
        type="text"
        placeholder={t(placeholder) || placeholder}
        value={localTerm}
        onChange={(e) => setLocalTerm(e.target.value)}
      />

      {localTerm && (
        <button
          type="button"
          aria-label="Clear search"
          className="absolute right-2.5 text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-white"
          onClick={() => {
            setLocalTerm('');
            onSearch('');
          }}
        >
          <IconX size={15} />
        </button>
      )}
    </div>
  );
};

export default Search;
