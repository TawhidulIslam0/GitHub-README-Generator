import React, { useState, useCallback, useRef } from 'react';
import { ProjectFile, UploadStats, UploadProgress } from '../types';
import { UploadCloudIcon } from './icons';

declare module 'react' {
  interface InputHTMLAttributes<T> extends HTMLAttributes<T> {
    webkitdirectory?: string | boolean;
    directory?: string;
  }
}

interface FileUploaderProps {
  onFilesLoaded: (files: ProjectFile[], stats: UploadStats) => void;
  onProgress?: (progress: UploadProgress) => void;
  setLoading: (loading: boolean) => void;
}

const IGNORED_DIR_SEGMENTS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '.output',
  'out',
  'coverage',
  '.venv',
  'venv',
  '__pycache__',
  '.pytest_cache',
  '.gradle',
  '.dart_tool',
  'target',
  'vendor',
]);

const IGNORED_FILENAMES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lockb',
  'Cargo.lock',
  'poetry.lock',
  'Gemfile.lock',
  'composer.lock',
  '.DS_Store',
  'Thumbs.db',
]);

const ALLOWED_ENV_EXAMPLES = new Set([
  '.env.example',
  '.env.sample',
  '.env.template',
]);

const IGNORED_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.svg', '.bmp', '.tiff',
  '.mp4', '.mov', '.avi', '.mkv', '.mp3', '.wav', '.ogg', '.flac',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.zip', '.tar', '.gz', '.rar', '.7z',
  '.exe', '.dll', '.so', '.dylib', '.bin', '.class', '.jar', '.war', '.pyc', '.o', '.a',
  '.woff', '.woff2', '.ttf', '.eot',
  '.sqlite', '.db', '.url', '.lnk', '.min.js', '.min.css', '.map',
  '.pem', '.key', '.p12', '.pfx',
]);

const MAX_RAW_FILE_BYTES = 512 * 1024; // 512 KB
const FILE_READ_TIMEOUT_MS = 4000;
const PROGRESS_BATCH_SIZE = 250;

function getNormalizedPath(file: File): string {
  const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
  return rel.replace(/\\/g, '/');
}

function getExtension(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.min.js')) return '.min.js';
  if (lower.endsWith('.min.css')) return '.min.css';
  const dotIdx = lower.lastIndexOf('.');
  return dotIdx >= 0 ? lower.slice(dotIdx) : '';
}

function isSensitiveEnvFile(filename: string): boolean {
  const lower = filename.toLowerCase();
  if (ALLOWED_ENV_EXAMPLES.has(lower)) return false;
  return lower === '.env' || lower.startsWith('.env.');
}

function shouldSkipFile(file: File, normalizedPath: string): string | null {
  const parts = normalizedPath.split('/').filter(Boolean);
  if (parts.some((segment) => IGNORED_DIR_SEGMENTS.has(segment))) {
    return `Ignored directory (${normalizedPath})`;
  }
  if (isSensitiveEnvFile(file.name)) {
    return `Skipped sensitive env file (${normalizedPath})`;
  }
  if (IGNORED_FILENAMES.has(file.name)) {
    return `Ignored lock/system file (${file.name})`;
  }
  const ext = getExtension(file.name);
  if (ext && IGNORED_EXTENSIONS.has(ext)) {
    return `Ignored binary/non-code file (${normalizedPath})`;
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    return `Skipped large file >512KB (${normalizedPath})`;
  }
  return null;
}

function readFileWithTimeout(file: File, normalizedPath: string): Promise<ProjectFile> {
  return new Promise<ProjectFile>((resolve, reject) => {
    let settled = false;

    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error(`Timed out reading ${normalizedPath}`));
      }
    }, FILE_READ_TIMEOUT_MS);

    const reader = new FileReader();

    reader.onload = (e) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      const content = typeof e.target?.result === 'string' ? e.target.result : '';
      if (content.includes('\u0000')) {
        reject(new Error(`Binary content detected in ${normalizedPath}`));
        return;
      }
      resolve({
        name: file.name,
        path: normalizedPath,
        content,
      });
    };

    reader.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error(`Error reading ${normalizedPath}`));
    };

    reader.readAsText(file);
  });
}

const FileUploader: React.FC<FileUploaderProps> = ({
  onFilesLoaded,
  onProgress,
  setLoading,
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const dragDepthRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    async (selectedFiles: FileList) => {
      setErrorMessage(null);
      setLoading(true);

      const allFiles = Array.from(selectedFiles);
      const total = allFiles.length;
      const candidates: ProjectFile[] = [];
      const skippedReasons: string[] = [];
      const toRead: { file: File; path: string }[] = [];

      let processed = 0;

      onProgress?.({
        processed: 0,
        total,
        loaded: 0,
        skipped: 0,
      });

      for (let i = 0; i < allFiles.length; i++) {
        const file = allFiles[i];
        const normalizedPath = getNormalizedPath(file);
        const skipReason = shouldSkipFile(file, normalizedPath);
        if (skipReason) {
          skippedReasons.push(skipReason);
        } else {
          toRead.push({ file, path: normalizedPath });
        }
        processed += 1;

        if (processed % PROGRESS_BATCH_SIZE === 0 || processed === total) {
          onProgress?.({
            processed,
            total,
            loaded: toRead.length,
            skipped: skippedReasons.length,
          });
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      for (let i = 0; i < toRead.length; i += PROGRESS_BATCH_SIZE) {
        const chunk = toRead.slice(i, i + PROGRESS_BATCH_SIZE);
        const results = await Promise.allSettled(
          chunk.map(({ file, path }) => readFileWithTimeout(file, path))
        );

        results.forEach((res, idx) => {
          if (res.status === 'fulfilled') {
            candidates.push(res.value);
          } else {
            skippedReasons.push(
              res.reason instanceof Error
                ? res.reason.message
                : `Unreadable file: ${chunk[idx]?.path}`
            );
          }
        });

        onProgress?.({
          processed: total,
          total,
          loaded: candidates.length,
          skipped: skippedReasons.length,
        });
      }

      if (candidates.length === 0) {
        setErrorMessage(
          skippedReasons.length > 0
            ? `No readable source files found (${skippedReasons.length} skipped as ignored, binary, or oversized).`
            : 'No files were detected in that selection.'
        );
        setLoading(false);
        return;
      }

      const hasExistingReadme = candidates.some(
        (f) => f.name.toLowerCase() === 'readme.md'
      );

      onFilesLoaded(candidates, {
        loadedCount: candidates.length,
        skippedCount: skippedReasons.length,
        skippedReasons,
        hasExistingReadme,
      });
    },
    [onFilesLoaded, onProgress, setLoading]
  );

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    if (e.dataTransfer?.items?.length || e.dataTransfer?.files?.length) {
      setDragActive(true);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragActive) {
      setDragActive(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(e.target.files);
    }
    e.target.value = '';
  };

  const onButtonClick = () => {
    inputRef.current?.click();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onButtonClick();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Upload project folder"
      onKeyDown={handleKeyDown}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`w-full max-w-2xl p-8 border-2 ${
        dragActive
          ? 'border-primary bg-primary/5'
          : 'border-dashed border-border-color bg-surface/50'
      } rounded-2xl text-center transition-all duration-300 flex flex-col items-center justify-center space-y-4 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary`}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        multiple
        webkitdirectory="true"
        directory="true"
        onChange={handleChange}
      />
      <div className="p-4 rounded-full bg-primary/10">
        <UploadCloudIcon className="h-12 w-12 text-primary" />
      </div>
      <h2 className="text-2xl font-bold text-text-primary">Select your project folder</h2>
      <p className="text-text-secondary">
        Drag &amp; drop your project folder here, or click to select files.
      </p>
      <p className="text-xs text-text-secondary/80 max-w-md">
        Heavy folders, lockfiles, binaries, and .env secrets are skipped automatically before reading.
      </p>
      {errorMessage && (
        <div
          role="alert"
          className="w-full max-w-md px-3.5 py-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-200 text-xs flex items-center justify-between gap-3"
        >
          <span className="text-left">{errorMessage}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setErrorMessage(null);
            }}
            className="shrink-0 underline hover:no-underline"
          >
            Dismiss
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onButtonClick();
        }}
        className="mt-2 px-6 py-3 bg-primary text-white font-semibold rounded-lg shadow-md hover:bg-primary-hover transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-background focus:ring-primary"
      >
        Select Folder
      </button>
    </div>
  );
};

export default FileUploader;