import {
  IconFolderPlus,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarRightCollapse,
  IconMessageOff,
  IconPlus,
} from '@tabler/icons-react';
import { ReactNode, memo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  CloseSidebarButton,
  OpenSidebarButton,
} from './components/OpenCloseButton';
import Search from '../Search';

interface Props<T> {
  isOpen: boolean;
  addItemButtonTitle: string;
  side: 'left' | 'right';
  items: T[];
  itemComponent: ReactNode;
  folderComponent: ReactNode;
  footerComponent?: ReactNode;
  headerSlot?: ReactNode;
  searchTerm: string;
  handleSearchTerm: (searchTerm: string) => void;
  toggleOpen: () => void;
  handleCreateItem: () => void;
  handleCreateFolder: () => void;
  handleDrop: (e: any) => void;
}

const Sidebar = <T,>({
  isOpen,
  addItemButtonTitle,
  side,
  items,
  itemComponent,
  folderComponent,
  footerComponent,
  headerSlot,
  searchTerm,
  handleSearchTerm,
  toggleOpen,
  handleCreateItem,
  handleCreateFolder,
  handleDrop,
}: Props<T>) => {
  const { t } = useTranslation('promptbar');

  const allowDrop = (e: any) => {
    e.preventDefault();
  };

  const highlightDrop = (e: any) => {
    e.currentTarget.style.background = 'rgba(0, 113, 227, 0.08)';
  };

  const removeHighlight = (e: any) => {
    e.currentTarget.style.background = 'transparent';
  };

  return isOpen ? (
    <div className="relative z-30 flex-none sm:py-3 sm:pl-3">
      <div
        className={`fixed top-0 ${side}-0 z-40 flex h-full w-[276px] flex-none flex-col space-y-3 p-3 text-sm transition-all sm:relative sm:top-0 sm:h-full sm:rounded-3xl liquid-glass-elevated`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 min-w-0">{headerSlot}</div>
          <button
            type="button"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            onClick={toggleOpen}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-500 dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            {side === 'right' ? (
              <IconLayoutSidebarRightCollapse size={16} stroke={1.7} />
            ) : (
              <IconLayoutSidebarLeftCollapse size={16} stroke={1.7} />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="flex flex-1 cursor-pointer select-none items-center justify-center gap-2 rounded-2xl bg-apple-blue hover:bg-apple-blueHover px-3.5 py-2.5 text-[13px] font-medium text-white shadow-glass-pill transition-all duration-200 active:scale-[0.98]"
            onClick={() => {
              handleCreateItem();
              handleSearchTerm('');
            }}
          >
            <IconPlus size={16} stroke={2} />
            <span>{addItemButtonTitle}</span>
          </button>

          <button
            type="button"
            title="New folder"
            aria-label="New folder"
            className="liquid-pill flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl text-slate-700 dark:text-zinc-200"
            onClick={handleCreateFolder}
          >
            <IconFolderPlus size={17} stroke={1.7} />
          </button>
        </div>

        <Search
          placeholder={t('Search...') || 'Search conversations...'}
          searchTerm={searchTerm}
          onSearch={handleSearchTerm}
        />

        <div className="flex-grow overflow-y-auto pr-0.5 space-y-2">
          {items?.length > 0 && (
            <div className="border-b border-black/5 dark:border-white/10 pb-2">
              {folderComponent}
            </div>
          )}

          {items?.length > 0 ? (
            <div
              className="pt-0.5 min-h-[120px] rounded-2xl transition-colors"
              onDrop={handleDrop}
              onDragOver={allowDrop}
              onDragEnter={highlightDrop}
              onDragLeave={removeHighlight}
            >
              {itemComponent}
            </div>
          ) : (
            <div className="mt-10 select-none text-center text-slate-400 dark:text-zinc-500">
              <IconMessageOff className="mx-auto mb-2.5 opacity-60" size={28} stroke={1.5} />
              <span className="text-xs font-medium">
                {searchTerm ? 'No matching chats' : t('No conversations yet') || 'No conversations yet'}
              </span>
            </div>
          )}
        </div>

        {footerComponent}
      </div>

      <CloseSidebarButton onClick={toggleOpen} side={side} />
    </div>
  ) : (
    <OpenSidebarButton onClick={toggleOpen} side={side} />
  );
};

export default memo(Sidebar) as typeof Sidebar;
