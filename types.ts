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

export type ReadmeMode = 'fresh' | 'merge';

export enum AppState {
  IDLE,
  LOADING_FILES,
  FILES_LOADED,
  GENERATING,
  SUCCESS,
  ERROR,
}