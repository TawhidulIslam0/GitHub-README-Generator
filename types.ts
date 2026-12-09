export interface ProjectFile {
  name: string;
  path: string;
  content: string;
}

export interface UploadStats {
  loadedCount: number;
  skippedCount: number;
  skippedReasons: string[];
  hasExistingReadme: boolean;
}

export interface UploadProgress {
  processed: number;
  total: number;
  loaded: number;
  skipped: number;
}

export type ReadmeMode = 'fresh' | 'merge';

export type ReadmeTone = 'detailed' | 'concise' | 'quickstart';

export enum AppState {
  IDLE,
  LOADING_FILES,
  FILES_LOADED,
  GENERATING,
  SUCCESS,
  ERROR,
}