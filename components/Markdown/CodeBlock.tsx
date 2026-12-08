import {
  IconCheck,
  IconClipboard,
  IconDownload,
  IconListNumbers,
  IconTextWrap,
} from '@tabler/icons-react';
import { FC, memo, useState } from 'react';
import toast from 'react-hot-toast';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/cjs/styles/prism';

import { useTranslation } from 'next-i18next';
import {
  generateRandomString,
  programmingLanguages,
} from '@/utils/app/codeblock';

interface Props {
  language: string;
  value: string;
}

export const CodeBlock: FC<Props> = memo(({ language, value }) => {
  const { t } = useTranslation('markdown');
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [showLineNumbers, setShowLineNumbers] = useState<boolean>(false);
  const [wrap, setWrap] = useState<boolean>(false);

  const copyToClipboard = () => {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return;
    navigator.clipboard.writeText(value).then(() => {
      setIsCopied(true);
      toast.success(t('Copied code') || 'Copied code');
      setTimeout(() => setIsCopied(false), 1800);
    });
  };

  const downloadAsFile = () => {
    const fileExtension = programmingLanguages[language] || '.txt';
    const fileName = `nova-snippet-${generateRandomString(4, true)}${fileExtension}`;
    const blob = new Blob([value], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = fileName;
    link.href = url;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Saved ${fileName}`);
  };

  return (
    <div className="codeblock relative my-3 overflow-hidden rounded-2xl border border-black/10 dark:border-white/10 bg-[#15171d] shadow-glass-sm">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-3.5 py-2">
        <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] font-medium lowercase text-zinc-200">
          {language || 'text'}
        </span>

        <div className="flex items-center gap-1 text-zinc-300">
          <button
            type="button"
            className={`rounded-lg p-1.5 text-xs transition-colors hover:bg-white/10 ${
              showLineNumbers ? 'bg-white/15 text-white' : ''
            }`}
            title={showLineNumbers ? 'Hide line numbers' : 'Show line numbers'}
            onClick={() => setShowLineNumbers((v) => !v)}
          >
            <IconListNumbers size={15} />
          </button>
          <button
            type="button"
            className={`rounded-lg p-1.5 text-xs transition-colors hover:bg-white/10 ${
              wrap ? 'bg-white/15 text-white' : ''
            }`}
            title={wrap ? 'Disable word wrap' : 'Enable word wrap'}
            onClick={() => setWrap((v) => !v)}
          >
            <IconTextWrap size={15} />
          </button>
          <button
            type="button"
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium hover:bg-white/10 transition-colors"
            onClick={copyToClipboard}
          >
            {isCopied ? (
              <>
                <IconCheck size={14} className="text-emerald-400" />
                <span className="text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <IconClipboard size={14} />
                <span>Copy</span>
              </>
            )}
          </button>
          <button
            type="button"
            className="rounded-lg p-1.5 text-xs hover:bg-white/10 transition-colors"
            title="Download snippet"
            onClick={downloadAsFile}
          >
            <IconDownload size={15} />
          </button>
        </div>
      </div>

      <SyntaxHighlighter
        language={language}
        style={oneDark}
        customStyle={{
          margin: 0,
          padding: '14px 16px',
          background: 'transparent',
          fontSize: '13px',
          lineHeight: '1.55',
        }}
        showLineNumbers={showLineNumbers}
        wrapLongLines={wrap}
      >
        {value}
      </SyntaxHighlighter>
    </div>
  );
});
CodeBlock.displayName = 'CodeBlock';
