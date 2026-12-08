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
        size={16}
        className="pointer-events-none absolute left-3.5 text-[#5F5A54] dark:text-[#A69E94]"
      />
      <input
        className="studio-card-subtle w-full flex-1 rounded-2xl py-2.5 pl-10 pr-8 text-[13.5px] font-medium placeholder-[#5F5A54]/70 dark:placeholder-[#A69E94]/60 focus:border-[#F48444] transition-all"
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
