import { validateProject, type Project } from './pattern';
export const STORAGE_KEY = 'knitware.project.v1';
export function restoreProject(storage: Pick<Storage,'getItem'>): Project | null {
  const saved=storage.getItem(STORAGE_KEY);return saved?validateProject(JSON.parse(saved)):null;
}
export function persistProject(storage: Pick<Storage,'setItem'>,project:Project): boolean {
  try{storage.setItem(STORAGE_KEY,JSON.stringify(project));return true;}catch{return false;}
}
