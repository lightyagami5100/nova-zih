import {
  IconFileExport,
  IconSettings,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react';
import { useContext } from 'react';
import { useTranslation } from 'next-i18next';

import { useSoundEffects } from '@/hooks/useSoundEffects';
import HomeContext from '@/pages/api/home/home.context';

import { Import } from '../../Settings/Import';
import { SidebarButton } from '../../Sidebar/SidebarButton';
import ChatbarContext from '../Chatbar.context';
import { ClearConversations } from './ClearConversations';

export const ChatbarSettings = () => {
  const { t } = useTranslation('sidebar');
  const { isMuted, toggleMute } = useSoundEffects();

  const {
    state: { conversations },
    dispatch: homeDispatch,
  } = useContext(HomeContext);

  const {
    handleClearConversations,
    handleImportConversations,
    handleExportData,
  } = useContext(ChatbarContext);

  return (
    <div className="flex flex-col space-y-1 border-t border-black/[0.07] dark:border-white/[0.08] pt-3 text-sm">
      {conversations.length > 0 && (
        <ClearConversations onClearConversations={handleClearConversations} />
      )}

      <Import onImport={handleImportConversations} />

      <SidebarButton
        text={t('Export backup') || 'Export backup'}
        icon={<IconFileExport size={16} stroke={1.8} />}
        onClick={handleExportData}
      />

      <div className="flex items-center gap-1.5 pt-1">
        <button
          type="button"
          onClick={() => homeDispatch({ field: 'isSettingsOpen', value: true })}
          className="studio-card-subtle flex flex-1 items-center justify-center gap-2 rounded-2xl py-2.5 text-[13px] font-semibold hover:opacity-90 transition-opacity"
        >
          <IconSettings size={16} stroke={1.8} />
          <span>{t('Settings') || 'Settings'}</span>
        </button>
        <button
          type="button"
          onClick={toggleMute}
          title={isMuted ? 'Unmute UI Sounds' : 'Mute UI Sounds'}
          aria-label={isMuted ? 'Unmute UI Sounds' : 'Mute UI Sounds'}
          className="studio-card-subtle flex h-10 w-10 items-center justify-center rounded-2xl text-[#5F5A54] dark:text-[#A69E94] hover:opacity-90 transition-opacity"
        >
          {isMuted ? (
            <IconVolumeOff size={16} stroke={1.8} />
          ) : (
            <IconVolume size={16} stroke={1.8} />
          )}
        </button>
      </div>
    </div>
  );
};
