import React, { useLayoutEffect, useRef } from 'react';
import { resolveChatStickToBottom } from '~/containers/Build/Editor/helpers/chatStickToBottom';
import { messageListClass } from './styles';

// Studio and Try Preview both render chronological rows. The mobile sheet can
// mount hidden, with zero dimensions, before its first visible layout.
export default function ProjectMessageList({
  children,
  channelId,
  testId
}: {
  children: React.ReactNode;
  channelId: number;
  testId: string;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;
    let following = true;
    let lastTop = 0;
    let anchor: Element | null = null;
    let offset = 0;

    const remember = () => {
      lastTop = viewport.scrollTop;
      anchor = null;
      if (following) return;
      const top = viewport.getBoundingClientRect().top;
      // React keys preserve the visible row while older history is prepended.
      for (const row of Array.from(content.children)) {
        const rect = row.getBoundingClientRect();
        if (rect.bottom <= top) continue;
        anchor = row;
        offset = rect.top - top;
        break;
      }
    };

    const onScroll = () => {
      if (!viewport.clientHeight || viewport.scrollTop === lastTop) return;
      following = resolveChatStickToBottom({
        scrollTop: viewport.scrollTop,
        previousScrollTop: lastTop,
        clientHeight: viewport.clientHeight,
        scrollHeight: viewport.scrollHeight
      });
      remember();
    };

    const onResize = () => {
      if (!viewport.clientHeight) return;
      if (following) {
        viewport.scrollTop = viewport.scrollHeight;
      } else if (anchor?.parentElement === content) {
        const top = viewport.getBoundingClientRect().top;
        viewport.scrollTop += anchor.getBoundingClientRect().top - top - offset;
      }
      remember();
    };

    onResize();
    viewport.addEventListener('scroll', onScroll, { passive: true });
    const observer = new ResizeObserver(onResize);
    observer.observe(viewport);
    observer.observe(content);
    return () => {
      observer.disconnect();
      viewport.removeEventListener('scroll', onScroll);
    };
  }, [channelId]);

  return (
    <div ref={viewportRef} className={messageListClass} data-testid={testId}>
      <div ref={contentRef}>{children}</div>
    </div>
  );
}
