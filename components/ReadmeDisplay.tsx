import React, { useState, useEffect } from 'react';
import { CopyIcon, DownloadIcon, CheckIcon } from './icons';

interface ReadmeDisplayProps {
  content: string;
  onChange?: (updatedContent: string) => void;
  onReset: () => void;
  onRegenerate?: () => void;
  isRegenerating?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const MarkdownPreview: React.FC<{ markdown: string }> = ({ markdown }) => {
  const renderMarkdown = (text: string) => {
    const normalized = text.replace(/\n{3,}/g, '\n\n');
    const codeBlocks: string[] = [];

    const withPlaceholders = normalized.replace(
      /```(\w+)?\n([\s\S]*?)\n```/g,
      (_match, _lang, code) => {
        const index = codeBlocks.length;
        codeBlocks.push(
          `<pre class="bg-zinc-900 p-4 rounded-lg my-3 overflow-x-auto"><code class="text-sm font-mono">${escapeHtml(
            code
          )}</code></pre>`
        );
        return `@@CODEBLOCK_${index}@@`;
      }
    );

    let html = escapeHtml(withPlaceholders)
      .replace(/^### (.*$)/gim, '<h3 class="text-xl font-bold mt-4 mb-2">$1</h3>')
      .replace(/^## (.*$)/gim, '<h2 class="text-2xl font-bold mt-5 mb-2.5">$1</h2>')
      .replace(/^# (.*$)/gim, '<h1 class="text-3xl font-bold mt-5 mb-3">$1</h1>')
      .replace(/^---$/gim, '<hr class="my-4 border-border-color" />')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(
        /!\[(.*?)\]\((.*?)\)/g,
        '<img alt="$1" src="$2" class="my-2 rounded-lg max-w-full h-auto inline-block">'
      )
      .replace(
        /\[(.*?)\]\((.*?)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-blue-400 hover:underline">$1</a>'
      )
      .replace(/^\* (.*$)/gim, '<li class="ml-6 list-disc">$1</li>')
      .replace(/^- (.*$)/gim, '<li class="ml-6 list-disc">$1</li>')
      .replace(/^\s*\d+\.\s(.*$)/gim, '<li class="ml-6 list-decimal">$1</li>')
      .replace(
        /`(.*?)`/g,
        '<code class="bg-zinc-700 text-orange-300 px-1.5 py-0.5 rounded-md text-sm">$1</code>'
      )
      .replace(/\n\n/g, '</p><p class="my-2.5">')
      .replace(/\n/g, '<br/>');

    html = `<p class="my-2.5">${html}</p>`;
    html = html.replace(/<p class="my-2\.5"><\/p>/g, '');
    html = html.replace(/(<li class="ml-6 list-disc">[\s\S]*?<\/li>)/g, '<ul class="my-2">$1</ul>');
    html = html.replace(/(<li class="ml-6 list-decimal">[\s\S]*?<\/li>)/g, '<ol class="my-2">$1</ol>');
    html = html.replace(/<\/ul>\s*<ul class="my-2">/g, '');
    html = html.replace(/<\/ol>\s*<ol class="my-2">/g, '');
    html = html.replace(/@@CODEBLOCK_(\d+)@@/g, (_match, idx) => codeBlocks[Number(idx)] || '');

    return { __html: html };
  };

  return (
    <div
      className="prose prose-invert max-w-none leading-relaxed"
      dangerouslySetInnerHTML={renderMarkdown(markdown)}
    />
  );
};

const LineNumberedView: React.FC<{
  content: string;
  editable?: boolean;
  onChange?: (val: string) => void;
}> = ({ content, editable = false, onChange }) => {
  const lines = content.split('\n');

  return (
    <div className="flex font-mono text-sm min-h-full">
      <div
        aria-hidden="true"
        className="select-none pr-4 mr-4 border-r border-border-color/70 text-right text-text-secondary/60 leading-6 shrink-0"
      >
        {lines.map((_, idx) => (
          <div key={idx}>{idx + 1}</div>
        ))}
      </div>
      {editable ? (
        <textarea
          value={content}
          onChange={(e) => onChange?.(e.target.value)}
          spellCheck={false}
          className="w-full min-h-[52vh] bg-transparent text-text-primary leading-6 resize-y focus:outline-none whitespace-pre-wrap break-words"
        />
      ) : (
        <pre className="w-full text-text-primary leading-6 whitespace-pre-wrap break-words m-0">
          {content}
        </pre>
      )}
    </div>
  );
};

const ReadmeDisplay: React.FC<ReadmeDisplayProps> = ({
  content,
  onChange,
  onReset,
  onRegenerate,
  isRegenerating = false,
}) => {
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [viewMode, setViewMode] = useState<'preview' | 'raw' | 'edit'>('preview');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = content;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
  };

  const handleDownload = () => {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'README.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloaded(true);
  };

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!downloaded) return;
    const timer = setTimeout(() => setDownloaded(false), 2000);
    return () => clearTimeout(timer);
  }, [downloaded]);

  const lineCount = content ? content.split('\n').length : 0;

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col">
      <div className="bg-surface rounded-t-xl border border-b-0 border-border-color p-3 flex flex-wrap justify-between items-center gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-text-primary border-b-2 border-primary px-3 py-1.5">
            README.md
          </span>
          <span className="text-xs text-text-secondary/80 px-2">
            {lineCount} {lineCount === 1 ? 'line' : 'lines'}
          </span>
          <div className="inline-flex rounded-lg bg-background/70 p-0.5 border border-border-color text-xs">
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                viewMode === 'preview'
                  ? 'bg-primary text-white font-medium'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Preview
            </button>
            <button
              type="button"
              onClick={() => setViewMode('raw')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                viewMode === 'raw'
                  ? 'bg-primary text-white font-medium'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Raw
            </button>
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                viewMode === 'edit'
                  ? 'bg-primary text-white font-medium'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Edit
            </button>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {(copied || downloaded) && (
            <span className="text-xs font-medium text-emerald-400 px-2">
              {copied ? 'Copied to clipboard!' : 'Downloaded README.md!'}
            </span>
          )}
          <button
            type="button"
            onClick={handleCopy}
            title={copied ? 'Copied!' : 'Copy Markdown'}
            className="px-2.5 py-1.5 rounded-md hover:bg-white/10 text-text-secondary hover:text-text-primary transition-colors flex items-center space-x-1.5 text-xs font-medium"
            aria-label="Copy Markdown"
          >
            {copied ? (
              <CheckIcon className="h-4 w-4 text-green-400" />
            ) : (
              <CopyIcon className="h-4 w-4" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            title="Download .md file"
            className="px-2.5 py-1.5 rounded-md hover:bg-white/10 text-text-secondary hover:text-text-primary transition-colors flex items-center space-x-1.5 text-xs font-medium"
            aria-label="Download .md file"
          >
            <DownloadIcon className="h-4 w-4" />
            <span>{downloaded ? 'Saved' : 'Download'}</span>
          </button>
        </div>
      </div>

      <div className="bg-background/80 p-6 rounded-b-xl border border-border-color h-[60vh] overflow-y-auto">
        {viewMode === 'preview' && <MarkdownPreview markdown={content} />}
        {viewMode === 'raw' && <LineNumberedView content={content} />}
        {viewMode === 'edit' && (
          <LineNumberedView
            content={content}
            editable
            onChange={(val) => onChange?.(val)}
          />
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {onRegenerate && (
          <button
            type="button"
            onClick={onRegenerate}
            disabled={isRegenerating}
            className="px-5 py-2 bg-secondary text-text-primary font-semibold rounded-lg hover:bg-zinc-600 disabled:opacity-50 transition-colors"
          >
            {isRegenerating ? 'Regenerating...' : 'Regenerate'}
          </button>
        )}
        <button
          type="button"
          onClick={onReset}
          className="px-6 py-2 bg-primary text-white font-semibold rounded-lg shadow-md hover:bg-primary-hover transition-colors"
        >
          Back to Start
        </button>
      </div>
    </div>
  );
};

export default ReadmeDisplay;