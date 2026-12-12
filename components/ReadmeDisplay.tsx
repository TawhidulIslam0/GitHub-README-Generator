import React, { useState, useEffect, useRef } from 'react';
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

function formatInline(rawText: string): string {
  let html = escapeHtml(rawText);

  // Linked badges: [![alt](img)](link)
  html = html.replace(
    /\[!\[(.*?)\]\((.*?)\)\]\((.*?)\)/g,
    '<a href="$3" target="_blank" rel="noopener noreferrer" class="inline-block mr-1.5 mb-1.5 align-middle"><img alt="$1" src="$2" class="h-5 rounded inline-block" /></a>'
  );

  // Standalone images: ![alt](img)
  html = html.replace(
    /!\[(.*?)\]\((.*?)\)/g,
    '<img alt="$1" src="$2" class="my-2 rounded-lg max-w-full h-auto inline-block" />'
  );

  // Links: [text](url)
  html = html.replace(
    /\[(.*?)\]\((.*?)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-orange-600 dark:text-orange-400 hover:underline underline-offset-2">$1</a>'
  );

  // Inline code
  html = html.replace(
    /`([^`]+)`/g,
    '<code style="background: var(--color-inline-code-bg); color: var(--color-inline-code-text);" class="border border-border-color/70 px-1.5 py-0.5 rounded text-[13px] font-mono">$1</code>'
  );

  // Bold and Italic
  html = html.replace(
    /\*\*(.*?)\*\*/g,
    '<strong class="font-semibold text-text-primary">$1</strong>'
  );
  html = html.replace(
    /\*(.*?)\*/g,
    '<em class="italic text-text-secondary">$1</em>'
  );

  return html;
}

const MarkdownPreview: React.FC<{ markdown: string }> = ({ markdown }) => {
  const renderMarkdown = (text: string) => {
    const lines = text.replace(/\r\n/g, '\n').split('\n');
    const out: string[] = [];

    let i = 0;
    let inUl = false;
    let inOl = false;

    const closeLists = () => {
      if (inUl) {
        out.push('</ul>');
        inUl = false;
      }
      if (inOl) {
        out.push('</ol>');
        inOl = false;
      }
    };

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      // Fenced code block (supports leading indentation inside lists)
      const fenceMatch = line.match(/^(\s*)```(\w+)?\s*$/);
      if (fenceMatch) {
        const indentClass = fenceMatch[1].length > 0 ? 'ml-6' : '';
        const lang = fenceMatch[2] || '';
        const codeLines: string[] = [];
        i++;
        while (i < lines.length && !lines[i].match(/^\s*```\s*$/)) {
          codeLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          i++; // skip closing ```
        }
        out.push(
          `<div style="background: var(--color-code-bg);" class="${indentClass} my-3 rounded-lg border border-border-color overflow-hidden">` +
            (lang
              ? `<div style="background: var(--color-code-surface);" class="px-3.5 py-1.5 text-[11px] uppercase tracking-wider text-text-secondary border-b border-border-color font-mono">${escapeHtml(
                  lang
                )}</div>`
              : '') +
            `<pre class="p-3.5 overflow-x-auto text-sm font-mono text-text-primary leading-relaxed m-0"><code>${escapeHtml(
              codeLines.join('\n')
            )}</code></pre></div>`
        );
        continue;
      }

      // Empty line
      if (!trimmed) {
        i++;
        continue;
      }

      // Horizontal rule
      if (/^---+$/.test(trimmed)) {
        closeLists();
        out.push('<hr class="my-6 border-border-color" />');
        i++;
        continue;
      }

      // Headings
      const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
      if (headingMatch) {
        closeLists();
        const level = headingMatch[1].length;
        const content = formatInline(headingMatch[2]);
        if (level === 1) {
          out.push(
            `<h1 class="text-3xl font-extrabold text-text-primary tracking-tight mt-2 mb-3 pb-2 border-b border-border-color">${content}</h1>`
          );
        } else if (level === 2) {
          out.push(
            `<h2 class="text-xl font-bold text-text-primary mt-6 mb-3 flex items-center gap-2">${content}</h2>`
          );
        } else {
          out.push(
            `<h3 class="text-base font-semibold text-orange-600 dark:text-orange-300 mt-4 mb-2">${content}</h3>`
          );
        }
        i++;
        continue;
      }

      // Blockquote
      if (trimmed.startsWith('>')) {
        closeLists();
        const quoteLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        out.push(
          `<blockquote style="background: var(--color-blockquote-bg); color: var(--color-blockquote-text);" class="my-3 pl-4 pr-3 py-2.5 border-l-4 border-orange-500/80 rounded-r-lg text-sm">${quoteLines
            .map(formatInline)
            .join('<br/>')}</blockquote>`
        );
        continue;
      }

      // Numbered list item
      const olMatch = line.match(/^(\s*)\d+\.\s+(.*)$/);
      if (olMatch) {
        if (inUl) {
          out.push('</ul>');
          inUl = false;
        }
        if (!inOl) {
          out.push('<ol class="my-3 ml-6 list-decimal space-y-2 text-text-primary">');
          inOl = true;
        }
        out.push(`<li class="pl-1 leading-relaxed">${formatInline(olMatch[2])}</li>`);
        i++;
        continue;
      }

      // Unordered bullet item (supports nested indentation)
      const ulMatch = line.match(/^(\s*)[*-]\s+(.*)$/);
      if (ulMatch) {
        const isNested = ulMatch[1].length >= 2;
        if (inOl && !isNested) {
          out.push('</ol>');
          inOl = false;
        }
        if (!inUl && !isNested) {
          out.push('<ul class="my-3 ml-6 list-disc space-y-2 text-text-primary">');
          inUl = true;
        }
        if (isNested) {
          out.push(
            `<div class="ml-6 my-1 flex items-start gap-2 text-sm text-text-secondary"><span class="text-orange-500 mt-0.5">•</span><span>${formatInline(
              ulMatch[2]
            )}</span></div>`
          );
        } else {
          out.push(`<li class="pl-1 leading-relaxed">${formatInline(ulMatch[2])}</li>`);
        }
        i++;
        continue;
      }

      // Badge-only paragraph row
      if (/^(\[!\[.*?\]\(.*?\)\]\(.*?\)\s*)+$/.test(trimmed)) {
        closeLists();
        out.push(`<div class="flex flex-wrap items-center my-3">${formatInline(trimmed)}</div>`);
        i++;
        continue;
      }

      // Regular paragraph
      closeLists();
      const paraLines: string[] = [trimmed];
      i++;
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !lines[i].match(/^\s*```/) &&
        !lines[i].trim().match(/^#{1,3}\s+/) &&
        !lines[i].trim().startsWith('>') &&
        !lines[i].match(/^\s*\d+\.\s+/) &&
        !lines[i].match(/^\s*[*-]\s+/) &&
        !/^---+$/.test(lines[i].trim())
      ) {
        paraLines.push(lines[i].trim());
        i++;
      }
      out.push(
        `<p class="my-3 text-text-secondary leading-relaxed">${paraLines
          .map(formatInline)
          .join(' ')}</p>`
      );
    }

    closeLists();
    return { __html: out.join('\n') };
  };

  return (
    <div
      className="max-w-none text-[15px]"
      dangerouslySetInnerHTML={renderMarkdown(markdown)}
    />
  );
};

const LineNumberedView: React.FC<{
  content: string;
  editable?: boolean;
  onChange?: (val: string) => void;
}> = ({ content, editable = false, onChange }) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lines = content.split('\n');

  useEffect(() => {
    if (!editable || !textareaRef.current) return;
    textareaRef.current.style.height = 'auto';
    textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
  }, [content, editable]);

  return (
    <div className="flex font-mono text-sm min-h-full">
      <div
        aria-hidden="true"
        className="select-none pr-4 mr-4 border-r border-border-color text-right text-text-secondary/70 leading-6 shrink-0"
      >
        {lines.map((_, idx) => (
          <div key={idx} className="h-6">
            {idx + 1}
          </div>
        ))}
      </div>
      {editable ? (
        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => onChange?.(e.target.value)}
          spellCheck={false}
          rows={Math.max(lines.length, 20)}
          className="w-full bg-transparent text-text-primary leading-6 resize-none overflow-x-auto overflow-y-hidden focus:outline-none whitespace-pre"
        />
      ) : (
        <pre className="w-full text-text-primary leading-6 whitespace-pre overflow-x-auto m-0">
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
      <style>{`
        .readme-scroll::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        .readme-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .readme-scroll::-webkit-scrollbar-thumb {
          background: var(--color-scrollbar-thumb);
          border-radius: 9999px;
        }
        .readme-scroll::-webkit-scrollbar-thumb:hover {
          background: var(--color-scrollbar-thumb-hover);
        }
      `}</style>

      <div className="bg-surface rounded-t-xl border border-b-0 border-border-color px-4 py-3 flex flex-wrap justify-between items-center gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-text-primary border-b-2 border-primary px-2 py-1">
            README.md
          </span>
          <span className="text-xs text-text-secondary bg-background/70 px-2.5 py-1 rounded-full border border-border-color/70">
            {lineCount} {lineCount === 1 ? 'line' : 'lines'}
          </span>
          <div className="inline-flex rounded-lg bg-background/80 p-1 border border-border-color text-xs">
            {(['preview', 'raw', 'edit'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1 rounded-md capitalize transition-colors ${
                  viewMode === mode
                    ? 'bg-primary text-white font-semibold shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(copied || downloaded) && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 px-2">
              {copied ? 'Copied to clipboard!' : 'Downloaded README.md!'}
            </span>
          )}
          <button
            type="button"
            onClick={handleCopy}
            title={copied ? 'Copied!' : 'Copy Markdown'}
            className="px-3 py-1.5 rounded-lg bg-background/70 hover:bg-secondary border border-border-color/70 text-text-secondary hover:text-text-primary transition-colors flex items-center gap-1.5 text-xs font-medium"
            aria-label="Copy Markdown"
          >
            {copied ? (
              <CheckIcon className="h-4 w-4 text-emerald-500 dark:text-green-400" />
            ) : (
              <CopyIcon className="h-4 w-4" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            title="Download .md file"
            className="px-3 py-1.5 rounded-lg bg-background/70 hover:bg-secondary border border-border-color/70 text-text-secondary hover:text-text-primary transition-colors flex items-center gap-1.5 text-xs font-medium"
            aria-label="Download .md file"
          >
            <DownloadIcon className="h-4 w-4" />
            <span>{downloaded ? 'Saved' : 'Download'}</span>
          </button>
        </div>
      </div>

      <div
        style={{ background: 'var(--color-code-bg)' }}
        className="readme-scroll p-6 sm:p-8 rounded-b-xl border border-border-color h-[62vh] overflow-auto shadow-xl"
      >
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
            className="px-5 py-2.5 bg-secondary text-text-primary font-semibold rounded-lg hover:bg-secondary-hover disabled:opacity-50 transition-colors"
          >
            {isRegenerating ? 'Regenerating...' : 'Regenerate'}
          </button>
        )}
        <button
          type="button"
          onClick={onReset}
          className="px-6 py-2.5 bg-primary text-white font-semibold rounded-lg shadow-md hover:bg-primary-hover transition-colors"
        >
          Back to Start
        </button>
      </div>
    </div>
  );
};

export default ReadmeDisplay;