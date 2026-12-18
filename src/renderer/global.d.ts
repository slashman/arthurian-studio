export interface ElectronAPI {
  saveData: (filePath: string, data: any) => Promise<boolean>;
  loadFile: (filePath: string) => Promise<string | null>;
  listFiles: (dirPath: string) => Promise<string[]>;
  openInExplorer: (dirPath: string) => Promise<boolean>;
  runProject: (projectDir: string, runtimeCode?: string) => Promise<boolean>;
  getTemplates: () => Promise<{ templates: { name: string; directory: string; code: string; version: string; runtimeCode?: string; runtimeVersion?: string }[] }>;
  getRuntimes: () => Promise<{ runtimes: { name: string; directory: string; code: string; version: string; maxFloors?: number }[] }>;
  getRecentProjects: () => Promise<string[]>;
  createProject: (name: string, templateDir: string, runtimeCode: string) => Promise<{ path: string; warnings: string[] } | null>;

  openProject: (filePath?: string) => Promise<any | null>;
  onMenuAction: (callback: (action: string) => void) => (() => void);
}

declare global {
  interface Window {
    electron: ElectronAPI;
  }
}
