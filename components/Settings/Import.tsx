import { IconFileImport } from '@tabler/icons-react';
import { FC } from 'react';
import { useTranslation } from 'next-i18next';
import toast from 'react-hot-toast';

import { SupportedExportFormats } from '@/types/export';
import { SidebarButton } from '../Sidebar/SidebarButton';

interface Props {
  onImport: (data: SupportedExportFormats) => void;
}

export const Import: FC<Props> = ({ onImport }) => {
  const { t } = useTranslation('sidebar');
  return (
    <>
      <input
        id="import-file"
        className="sr-only"
        tabIndex={-1}
        type="file"
        accept=".json"
        onChange={(e) => {
          if (!e.target.files?.length) return;

          const file = e.target.files[0];
          const reader = new FileReader();
          reader.onload = (ev) => {
            try {
              const json = JSON.parse(String(ev.target?.result || ''));
              onImport(json);
              toast.success('Backup imported');
            } catch (err) {
              toast.error(
                err instanceof Error ? err.message : 'Invalid backup JSON file',
              );
            }
          };
          reader.readAsText(file);
          e.target.value = '';
        }}
      />

      <SidebarButton
        text={t('Import data') || 'Import backup'}
        icon={<IconFileImport size={16} stroke={1.7} />}
        onClick={() => {
          const importFile = document.querySelector(
            '#import-file',
          ) as HTMLInputElement;
          if (importFile) {
            importFile.click();
          }
        }}
      />
    </>
  );
};
