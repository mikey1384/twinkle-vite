import type { ArtifactWorkspaceTab } from '~/components/ArtifactWorkspace/types';

export function buildConceptLabWorkspaceTabs({
  html,
  previousHtml
}: {
  html?: string | null;
  previousHtml?: string | null;
}): ArtifactWorkspaceTab[] {
  if (!html) return [];
  const tabs: ArtifactWorkspaceTab[] = [
    { id: 'preview', label: 'Preview', icon: 'eye' },
    { id: 'code', label: 'Code', icon: 'code' }
  ];
  if (previousHtml) {
    tabs.push({ id: 'changes', label: 'Changes', icon: 'code-branch' });
  }
  return tabs;
}

export function formatConceptLabFilename(title: string): string {
  const slug = String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'artifact'}.html`;
}
