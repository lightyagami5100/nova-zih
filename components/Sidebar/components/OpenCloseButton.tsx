import { IconLayoutSidebarLeftExpand, IconLayoutSidebarRightExpand } from '@tabler/icons-react';

interface Props {
  onClick: () => void;
  side: 'left' | 'right';
}

export const CloseSidebarButton = ({ onClick, side }: Props) => {
  return (
    <div
      onClick={onClick}
      className="fixed inset-0 z-30 bg-black/45 backdrop-blur-xs sm:hidden"
    />
  );
};

export const OpenSidebarButton = ({ onClick, side }: Props) => {
  return (
    <button
      type="button"
      aria-label="Open sidebar"
      title="Expand sidebar"
      className={`liquid-pill fixed top-3.5 ${
        side === 'right' ? 'right-4' : 'left-4'
      } z-40 hidden sm:flex h-9 w-9 items-center justify-center rounded-full text-slate-700 dark:text-zinc-200`}
      onClick={onClick}
    >
      {side === 'right' ? (
        <IconLayoutSidebarRightExpand size={17} stroke={1.7} />
      ) : (
        <IconLayoutSidebarLeftExpand size={17} stroke={1.7} />
      )}
    </button>
  );
};
