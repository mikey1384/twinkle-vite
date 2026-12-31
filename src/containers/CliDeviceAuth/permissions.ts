export const POSTING_PERMISSION =
  'Post and comment on Twinkle as you, upload files, edit your own posts and comments, and ask Lumine in your Team Chats using your AI Energy.';

export function getPracticalPermissionItems(scopes: string[] | null | undefined) {
  const scopeSet = new Set(Array.isArray(scopes) ? scopes : []);
  const items: string[] = [];

  // The most serious one, so it is read first (and shown in bold).
  if (scopeSet.has('member:post')) items.push(POSTING_PERMISSION);
  if (scopeSet.has('build:read')) {
    items.push('Open your saved Build projects.');
  }
  if (scopeSet.has('build:write')) {
    items.push('Save changes to your Build projects.');
  }
  if (scopeSet.has('build:check') && scopeSet.has('build:publish')) {
    items.push('Check and launch your Build when you choose.');
  } else if (scopeSet.has('build:check')) {
    items.push('Check whether a Build is ready to launch.');
  } else if (scopeSet.has('build:publish')) {
    items.push('Launch your Build when you choose.');
  }
  if (scopeSet.has('build:sdk')) {
    items.push(
      "Read and update your Build's app data the way the app does, " +
        'including saved app data, shared app data, and app notifications.'
    );
  }
  return items;
}
