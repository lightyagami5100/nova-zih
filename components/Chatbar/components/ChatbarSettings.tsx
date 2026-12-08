import {
  IconChartAreaLine,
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
    state: { conversations, activeView },
    dispatch: homeDispatch,
    setActiveView,
  } = useContext(HomeContext);

  const {
    handleClearConversations,
    handleImportConversations,
    handleExportData,
  } = useContext(ChatbarContext);

  return (
    <div className="flex flex-col space-y-0.5 border-t border-black/5 dark:border-white/10 pt-2 text-sm">
      {conversations.length > 0 && (
        <ClearConversations onClearConversations={handleClearConversations} />
      )}

      <SidebarButton
        text="Wealth & Cash Flow"
        icon={<IconChartAreaLine size={16} stroke={1.7} />}
        active={activeView === 'finance'}
        onClick={() => setActiveView(activeView === 'finance' ? 'chat' : 'finance')}
      />

      <Import onImport={handleImportConversations} />

      <SidebarButton
        text={t('Export backup') || 'Export backup'}
        icon={<IconFileExport size={16} stroke={1.7} />}
        onClick={handleExportData}
      />

      <SidebarButton
        text={isMuted ? 'Unmute UI Sounds' : 'Mute UI Sounds'}
        icon={
          isMuted ? (
            <IconVolumeOff size={16} stroke={1.7} />
          ) : (
            <IconVolume size={16} stroke={1.7} />
          )
        }
        onClick={toggleMute}
      />

      <SidebarButton
        text={t('Settings') || 'Settings'}
        icon={<IconSettings size={16} stroke={1.7} />}
        onClick={() => homeDispatch({ field: 'isSettingsOpen', value: true })}
      />

      <div className="pt-2 pb-0.5 text-center text-[11px] font-medium text-slate-400 dark:text-zinc-500">
        NOVA Studio • Local-First AI
      </div>
    </div>
  );
};
