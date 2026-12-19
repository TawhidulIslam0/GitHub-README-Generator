import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  ProjectFile,
  AppState,
  UploadStats,
  UploadProgress,
  ReadmeMode,
  ReadmeTone,
} from './types';
import FileUploader from './components/FileUploader';
import ReadmeDisplay from './components/ReadmeDisplay';
import Loader from './components/Loader';
import { generateReadme } from './services/geminiService';
import { BotIcon, FileIcon } from './components/icons';

type ThemeMode = 'dark' | 'light';

const TONE_OPTIONS: { value: ReadmeTone; label: string; hint: string }[] = [
  { value: 'detailed', label: 'Detailed', hint: 'Full overview & architecture' },
  { value: 'concise', label: 'Concise', hint: 'Short & scannable' },
  { value: 'quickstart', label: 'Quickstart', hint: 'Setup & run steps first' },
];

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem('theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  } catch {
    return 'dark';
  }
}

const App: React.FC = () => {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [uploadStats, setUploadStats] = useState<UploadStats | null>(null);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [readmeMode, setReadmeMode] = useState<ReadmeMode>('fresh');
  const [readmeTone, setReadmeTone] = useState<ReadmeTone>('detailed');
  const [showSkippedDetails, setShowSkippedDetails] = useState<boolean>(false);
  const [readmeContent, setReadmeContent] = useState<string>('');
  const [generationKey, setGenerationKey] = useState<number>(0);
  const [isRegenerating, setIsRegenerating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef<number>(0);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const cancelInFlightRequest = useCallback(() => {
    requestIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }, []);

  const handleCancelGeneration = useCallback(() => {
    cancelInFlightRequest();
    setIsRegenerating(false);
    setError(null);
    setAppState(files.length > 0 ? AppState.FILES_LOADED : AppState.IDLE);
  }, [cancelInFlightRequest, files.length]);

  const handleFilesLoaded = (loadedFiles: ProjectFile[], stats: UploadStats) => {
    cancelInFlightRequest();
    setFiles(loadedFiles);
    setUploadStats(stats);
    setUploadProgress(null);
    setReadmeMode(stats.hasExistingReadme ? 'merge' : 'fresh');
    setShowSkippedDetails(false);
    setError(null);
    setAppState(AppState.FILES_LOADED);
  };

  const handleGenerate = useCallback(async () => {
    if (files.length === 0) {
      setError('Please select files before generating a README.');
      setAppState(AppState.ERROR);
      return;
    }

    cancelInFlightRequest();
    const requestId = requestIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setAppState(AppState.GENERATING);
    setError(null);

    try {
      const content = await generateReadme(
        files,
        readmeMode,
        readmeTone,
        controller.signal
      );
      if (requestId !== requestIdRef.current) return;
      setReadmeContent(content);
      setGenerationKey((prev) => prev + 1);
      setAppState(AppState.SUCCESS);
    } catch (err: any) {
      if (requestId !== requestIdRef.current) return;
      if (controller.signal.aborted) {
        setAppState(AppState.FILES_LOADED);
        return;
      }
      setError(err?.message || 'An unknown error occurred.');
      setAppState(AppState.ERROR);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  }, [files, readmeMode, readmeTone, cancelInFlightRequest]);

  const handleRegenerate = useCallback(async () => {
    if (files.length === 0 || isRegenerating) return;

    cancelInFlightRequest();
    const requestId = requestIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsRegenerating(true);
    setError(null);

    try {
      const content = await generateReadme(
        files,
        readmeMode,
        readmeTone,
        controller.signal
      );
      if (requestId !== requestIdRef.current) return;
      setReadmeContent(content);
      setGenerationKey((prev) => prev + 1);
    } catch (err: any) {
      if (requestId !== requestIdRef.current) return;
      if (controller.signal.aborted) {
        return;
      }
      setError(err?.message || 'An unknown error occurred.');
      setAppState(AppState.ERROR);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      if (requestId === requestIdRef.current) {
        setIsRegenerating(false);
      }
    }
  }, [files, readmeMode, readmeTone, isRegenerating, cancelInFlightRequest]);

  const handleReset = () => {
    cancelInFlightRequest();
    setFiles([]);
    setUploadStats(null);
    setUploadProgress(null);
    setReadmeMode('fresh');
    setReadmeTone('detailed');
    setShowSkippedDetails(false);
    setReadmeContent('');
    setIsRegenerating(false);
    setError(null);
    setAppState(AppState.IDLE);
  };

  const renderFileList = () => (
    <div className="w-full max-w-2xl bg-surface p-6 rounded-2xl border border-border-color">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-xl font-bold text-text-primary">Project Files Loaded</h3>
        {uploadStats && (
          <span className="text-xs font-medium px-3 py-1 rounded-full bg-background/70 text-text-secondary border border-border-color">
            {uploadStats.loadedCount} loaded
            {uploadStats.skippedCount > 0 ? ` • ${uploadStats.skippedCount} skipped` : ''}
          </span>
        )}
      </div>

      {uploadStats && uploadStats.skippedCount > 0 && (
        <div className="mb-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200">
          <div className="flex items-center justify-between gap-2">
            <span>
              Skipped {uploadStats.skippedCount} ignored, binary, lock, sensitive, or oversized file(s).
            </span>
            <button
              type="button"
              onClick={() => setShowSkippedDetails((prev) => !prev)}
              className="underline font-medium shrink-0 hover:text-text-primary"
            >
              {showSkippedDetails ? 'Hide' : 'Details'}
            </button>
          </div>
          {showSkippedDetails && (
            <ul className="mt-2 max-h-28 overflow-y-auto space-y-1 text-[11px] opacity-90 list-disc list-inside">
              {uploadStats.skippedReasons.slice(0, 100).map((reason, idx) => (
                <li key={idx} className="truncate">
                  {reason}
                </li>
              ))}
              {uploadStats.skippedReasons.length > 100 && (
                <li>...and {uploadStats.skippedReasons.length - 100} more</li>
              )}
            </ul>
          )}
        </div>
      )}

      {uploadStats?.hasExistingReadme && (
        <div className="mb-4 p-3.5 rounded-xl bg-background/60 border border-border-color">
          <p className="text-sm font-medium text-text-primary mb-2">
            Existing <code className="text-orange-500 dark:text-orange-400">README.md</code> detected
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setReadmeMode('merge')}
              className={`p-2.5 rounded-lg border text-left transition-colors ${
                readmeMode === 'merge'
                  ? 'border-primary bg-primary/15 text-text-primary'
                  : 'border-border-color bg-surface/60 text-text-secondary hover:text-text-primary'
              }`}
            >
              <div className="text-sm font-semibold">Update &amp; Merge</div>
              <div className="text-xs opacity-80">Keep existing notes/links &amp; refresh details</div>
            </button>
            <button
              type="button"
              onClick={() => setReadmeMode('fresh')}
              className={`p-2.5 rounded-lg border text-left transition-colors ${
                readmeMode === 'fresh'
                  ? 'border-primary bg-primary/15 text-text-primary'
                  : 'border-border-color bg-surface/60 text-text-secondary hover:text-text-primary'
              }`}
            >
              <div className="text-sm font-semibold">Generate Fresh</div>
              <div className="text-xs opacity-80">Build a clean README from scratch</div>
            </button>
          </div>
        </div>
      )}

      <div className="mb-4 p-3.5 rounded-xl bg-background/60 border border-border-color">
        <p className="text-sm font-medium text-text-primary mb-2">Style &amp; Focus</p>
        <div className="grid grid-cols-3 gap-2">
          {TONE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setReadmeTone(opt.value)}
              className={`p-2 rounded-lg border text-left transition-colors ${
                readmeTone === opt.value
                  ? 'border-primary bg-primary/15 text-text-primary'
                  : 'border-border-color bg-surface/60 text-text-secondary hover:text-text-primary'
              }`}
            >
              <div className="text-xs sm:text-sm font-semibold">{opt.label}</div>
              <div className="text-[11px] opacity-80 hidden sm:block">{opt.hint}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="max-h-60 overflow-y-auto pr-2 pb-2 space-y-2">
        {files.map((file) => (
          <div
            key={file.path}
            className="flex items-center bg-background/60 p-2 rounded-md border border-border-color/50"
          >
            <FileIcon className="h-5 w-5 text-text-secondary mr-3 flex-shrink-0" />
            <span className="text-sm text-text-secondary truncate">{file.path}</span>
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={handleGenerate}
          className="flex-1 px-6 py-3 bg-primary text-white font-semibold rounded-lg shadow-md hover:bg-primary-hover transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-background focus:ring-primary flex items-center justify-center"
        >
          <BotIcon className="h-5 w-5 mr-2" />
          {uploadStats?.hasExistingReadme && readmeMode === 'merge'
            ? 'Merge & Generate README'
            : 'Generate README'}
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="sm:w-auto px-5 py-3 bg-secondary text-text-primary font-medium rounded-lg hover:bg-secondary-hover transition-colors"
        >
          Back
        </button>
      </div>
    </div>
  );

  const renderContent = () => {
    switch (appState) {
      case AppState.IDLE:
        return (
          <FileUploader
            onFilesLoaded={handleFilesLoaded}
            onProgress={(prog) => setUploadProgress(prog)}
            setLoading={(loading) => {
              if (!loading) setUploadProgress(null);
              setAppState(loading ? AppState.LOADING_FILES : AppState.IDLE);
            }}
          />
        );
      case AppState.LOADING_FILES: {
        const loaderText =
          uploadProgress && uploadProgress.total > 0
            ? `Scanning files... ${uploadProgress.processed.toLocaleString()} / ${uploadProgress.total.toLocaleString()} (${uploadProgress.loaded.toLocaleString()} kept)`
            : 'Reading files...';
        return <Loader text={loaderText} />;
      }
      case AppState.FILES_LOADED:
        return renderFileList();
      case AppState.GENERATING:
        return (
          <Loader
            text="AI is crafting your README..."
            subtext={`${files.length} files • ${readmeMode === 'merge' ? 'Merge' : 'Fresh'} • ${readmeTone}`}
            onCancel={handleCancelGeneration}
          />
        );
      case AppState.SUCCESS:
        return (
          <ReadmeDisplay
            content={readmeContent}
            generationKey={generationKey}
            onChange={setReadmeContent}
            onReset={handleReset}
            onRegenerate={handleRegenerate}
            isRegenerating={isRegenerating}
          />
        );
      case AppState.ERROR:
        return (
          <div className="w-full max-w-lg text-center p-8 bg-surface rounded-2xl border border-red-500/50">
            <h2 className="text-2xl font-bold text-red-500 dark:text-red-400">Generation Failed</h2>
            <p className="text-text-secondary mt-2 mb-6">{error}</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {files.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAppState(AppState.FILES_LOADED)}
                  className="px-5 py-2 bg-secondary text-text-primary font-medium rounded-lg hover:bg-secondary-hover transition-colors"
                >
                  Back to Files
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="px-6 py-2 bg-primary text-white font-semibold rounded-lg hover:bg-primary-hover transition-colors"
              >
                Try Again
              </button>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background text-text-primary flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 relative">
      <div className="w-full max-w-5xl flex justify-end mb-4 sm:mb-2">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="px-3.5 py-2 rounded-xl bg-surface hover:bg-secondary border border-border-color text-text-primary text-xs font-semibold flex items-center gap-2 shadow-sm transition-colors"
        >
          {theme === 'dark' ? (
            <>
              <svg className="h-4 w-4 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
              <span>Light Mode</span>
            </>
          ) : (
            <>
              <svg className="h-4 w-4 text-zinc-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
              <span>Dark Mode</span>
            </>
          )}
        </button>
      </div>

      <header className="text-center mb-10">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-amber-500 dark:from-orange-400 dark:to-amber-400">
          GitHub README Generator
        </h1>
        <p className="mt-3 text-lg text-text-secondary max-w-2xl mx-auto">
          Let AI create a professional README for your project. Just select your project folder to get started.
        </p>
      </header>
      <main className="w-full flex items-center justify-center">
        {renderContent()}
      </main>
      <footer className="text-center mt-12">
        <p className="text-sm text-text-secondary/80">Powered by Google Gemini &amp; React</p>
      </footer>
    </div>
  );
};

export default App;