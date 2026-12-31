import { useLayoutEffect } from 'react';

// These are anonymous server tags for the first document only. The app
// already owns the tab title. Never synthesize metadata from signed-in data.
export function clearPublicDocument() {
  document.head
    .querySelectorAll('[data-public-document]')
    .forEach((tag) => tag.remove());
  document.head
    .querySelectorAll<HTMLMetaElement>('meta[data-original-content]')
    .forEach((tag) => {
      tag.content = tag.dataset.originalContent || '';
      delete tag.dataset.originalContent;
    });
}

export function usePublicDocument(
  path: string,
  search: string,
  userId: number
) {
  useLayoutEffect(() => {
    if (!document.head.querySelector('[data-public-document]')) return;
    window.addEventListener('pagehide', clearPublicDocument);
    return () => {
      window.removeEventListener('pagehide', clearPublicDocument);
      clearPublicDocument();
    };
  }, [path, search, userId]);
}
