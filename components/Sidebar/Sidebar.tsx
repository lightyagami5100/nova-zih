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
    <div className="relative z-40 flex-none xl:py-3 xl:pl-4">
      <div
        className={`fixed top-0 ${side}-0 z-40 flex h-full w-[300px] flex-none flex-col space-y-4 p-4 text-sm transition-all xl:relative xl:top-0 xl:h-full xl:rounded-3xl studio-card shadow-studio-lg`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 min-w-0">{headerSlot}</div>
          <button
            type="button"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            onClick={toggleOpen}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#5F5A54] dark:text-[#A69E94] hover:bg-black/[0.06] dark:hover:bg-white/10 transition-colors"
          >
            {side === 'right' ? (
              <IconLayoutSidebarRightCollapse size={17} stroke={1.8} />
            ) : (
              <IconLayoutSidebarLeftCollapse size={17} stroke={1.8} />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="flex h-11 flex-1 cursor-pointer select-none items-center justify-center gap-2 rounded-2xl bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514] px-4 text-[13.5px] font-bold transition-all duration-150 hover:opacity-90 active:scale-[0.98]"
            onClick={() => {
              handleCreateItem();
              handleSearchTerm('');
            }}
          >
            <IconPlus size={17} stroke={2.2} />
            <span>{addItemButtonTitle}</span>
          </button>

          <button
            type="button"
            title="New folder"
            aria-label="New folder"
            className="studio-card-subtle flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl text-[#161514] dark:text-[#FAF7F2] hover:scale-[1.03] transition-transform"
            onClick={handleCreateFolder}
          >
            <IconFolderPlus size={18} stroke={1.8} />
          </button>
        </div>

        <Search
          placeholder={t('Search...') || 'Search conversations...'}
          searchTerm={searchTerm}
          onSearch={handleSearchTerm}
        />

        <div className="flex-grow overflow-y-auto pr-0.5 space-y-2.5">
          {items?.length > 0 && (
            <div className="border-b border-black/[0.07] dark:border-white/[0.08] pb-2.5">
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
            <div className="mt-10 select-none text-center text-[#5F5A54] dark:text-[#A69E94]">
              <IconMessageOff className="mx-auto mb-2.5 opacity-60" size={28} stroke={1.5} />
              <span className="text-[13px] font-medium">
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
