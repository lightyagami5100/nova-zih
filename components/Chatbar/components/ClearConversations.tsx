import { IconCheck, IconTrash, IconX } from '@tabler/icons-react';
import { FC, useState } from 'react';
import { useTranslation } from 'next-i18next';
import { SidebarButton } from '@/components/Sidebar/SidebarButton';

interface Props {
  onClearConversations: () => void;
}

export const ClearConversations: FC<Props> = ({ onClearConversations }) => {
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const { t } = useTranslation('sidebar');

  return isConfirming ? (
    <div className="flex w-full items-center rounded-xl py-2 px-2.5 bg-red-500/10 text-red-600 dark:text-red-300">
      <IconTrash size={16} className="shrink-0" />
      <span className="ml-2.5 flex-1 text-left text-[13px] font-medium">
        {t('Clear all?')}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Confirm clear"
          className="p-1 rounded-lg hover:bg-red-500/20"
          onClick={(e) => {
            e.stopPropagation();
            onClearConversations();
            setIsConfirming(false);
          }}
        >
          <IconCheck size={15} />
        </button>
        <button
          type="button"
          aria-label="Cancel clear"
          className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
          onClick={(e) => {
            e.stopPropagation();
            setIsConfirming(false);
          }}
        >
          <IconX size={15} />
        </button>
      </div>
    </div>
  ) : (
    <SidebarButton
      text={t('Clear conversations') || 'Clear conversations'}
      icon={<IconTrash size={16} stroke={1.7} />}
      onClick={() => setIsConfirming(true)}
    />
  );
};
