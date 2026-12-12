// Older responses can contain placeholder rows even in a non-empty list.
export function hasDefinitionText(row: { definition?: unknown; deleted?: unknown } | null) {
  if (row?.deleted || typeof row?.definition !== 'string') return false;
  const text = row.definition.trim().toLowerCase().replace(/[.!?;:,]+$/g, '').trim();
  return !!text && text !== 'no definitions found' && text !== 'no definition available';
}

export const unavailableDefinition = 'No definition is available for this word right now.';
