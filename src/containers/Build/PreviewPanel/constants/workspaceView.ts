export type WorkspaceViewMode = 'preview' | 'code' | 'changes' | 'manual';

export const workspaceViewOptions = [
  { value: 'preview', label: 'Preview', icon: 'eye' },
  { value: 'code', label: 'Code', icon: 'code' },
  { value: 'changes', label: 'Changes', icon: 'code-branch' },
  { value: 'manual', label: 'Manual', icon: 'book-open' }
] as const;
