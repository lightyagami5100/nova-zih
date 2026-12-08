import {
  IconCaretDown,
  IconCaretRight,
  IconCheck,
  IconFolder,
  IconPencil,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import {
  KeyboardEvent,
  ReactElement,
  useContext,
  useEffect,
  useState,
} from 'react';

import { FolderInterface } from '@/types/folder';
import HomeContext from '@/pages/api/home/home.context';
import SidebarActionButton from '@/components/Buttons/SidebarActionButton';

interface Props {
  currentFolder: FolderInterface;
  searchTerm: string;
  handleDrop: (e: any, folder: FolderInterface) => void;
  folderComponent: (ReactElement | undefined)[];
}

const Folder = ({
  currentFolder,
  searchTerm,
  handleDrop,
  folderComponent,
}: Props) => {
  const { handleDeleteFolder, handleUpdateFolder } = useContext(HomeContext);

  const [isDeleting, setIsDeleting] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const handleEnterDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleRename();
    } else if (e.key === 'Escape') {
      setIsRenaming(false);
    }
  };

  const handleRename = () => {
    if (renameValue.trim()) {
      handleUpdateFolder(currentFolder.id, renameValue.trim());
    }
    setRenameValue('');
    setIsRenaming(false);
  };

  const dropHandler = (e: any) => {
    if (e.dataTransfer) {
      setIsOpen(true);
      handleDrop(e, currentFolder);
      e.currentTarget.style.background = 'transparent';
    }
  };

  const allowDrop = (e: any) => {
    e.preventDefault();
  };

  const highlightDrop = (e: any) => {
    e.currentTarget.style.background = 'rgba(0, 113, 227, 0.1)';
  };

  const removeHighlight = (e: any) => {
    e.currentTarget.style.background = 'transparent';
  };

  useEffect(() => {
    if (isRenaming) setIsDeleting(false);
    else if (isDeleting) setIsRenaming(false);
  }, [isRenaming, isDeleting]);

  useEffect(() => {
    setIsOpen(Boolean(searchTerm));
  }, [searchTerm]);

  return (
    <>
      <div className="group relative flex items-center">
        {isRenaming ? (
          <div className="flex w-full items-center gap-2 rounded-2xl bg-black/5 dark:bg-white/10 p-2.5 pr-14">
            <IconFolder size={16} className="shrink-0 text-apple-blue" />
            <input
              className="flex-1 min-w-0 bg-transparent text-left text-[13px] text-slate-900 dark:text-white outline-none"
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={handleEnterDown}
              autoFocus
            />
          </div>
        ) : (
          <button
            type="button"
            className="flex w-full cursor-pointer items-center gap-2 rounded-2xl px-2.5 py-2 text-sm transition-colors hover:bg-black/5 dark:hover:bg-white/[0.06]"
            onClick={() => setIsOpen(!isOpen)}
            onDrop={dropHandler}
            onDragOver={allowDrop}
            onDragEnter={highlightDrop}
            onDragLeave={removeHighlight}
          >
            <span className="flex h-6 w-6 items-center justify-center text-slate-400 dark:text-zinc-400">
              {isOpen ? (
                <IconCaretDown size={15} stroke={1.8} />
              ) : (
                <IconCaretRight size={15} stroke={1.8} />
              )}
            </span>

            <span className="flex-1 truncate text-left text-[13px] font-medium text-slate-800 dark:text-zinc-200 pr-12">
              {currentFolder.name}
            </span>
          </button>
        )}

        {(isDeleting || isRenaming) ? (
          <div className="absolute right-1.5 z-10 flex items-center gap-0.5">
            <SidebarActionButton
              handleClick={(e) => {
                e.stopPropagation();
                if (isDeleting) handleDeleteFolder(currentFolder.id);
                else if (isRenaming) handleRename();
                setIsDeleting(false);
                setIsRenaming(false);
              }}
            >
              <IconCheck size={15} stroke={2} />
            </SidebarActionButton>
            <SidebarActionButton
              handleClick={(e) => {
                e.stopPropagation();
                setIsDeleting(false);
                setIsRenaming(false);
              }}
            >
              <IconX size={15} stroke={2} />
            </SidebarActionButton>
          </div>
        ) : (
          <div className="absolute right-1.5 z-10 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            <SidebarActionButton
              handleClick={(e) => {
                e.stopPropagation();
                setIsRenaming(true);
                setRenameValue(currentFolder.name);
              }}
            >
              <IconPencil size={14} stroke={1.7} />
            </SidebarActionButton>
            <SidebarActionButton
              handleClick={(e) => {
                e.stopPropagation();
                setIsDeleting(true);
              }}
            >
              <IconTrash size={14} stroke={1.7} />
            </SidebarActionButton>
          </div>
        )}
      </div>

      {isOpen ? <div className="pl-3 space-y-1">{folderComponent}</div> : null}
    </>
  );
};

export default Folder;
