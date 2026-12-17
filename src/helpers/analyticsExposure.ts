import {
  isAnalyticsForegroundActive,
  subscribeToAnalyticsForegroundResume
} from './analyticsActivity';

export function observeForeground(element: Element, seen: () => void) {
  let visible = false;
  const check = () => {
    if (
      visible &&
      document.visibilityState === 'visible' &&
      isAnalyticsForegroundActive()
    ) {
      seen();
    }
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio > 0;
    check();
  });
  observer.observe(element);
  document.addEventListener('visibilitychange', check);
  const unsubscribeResume = subscribeToAnalyticsForegroundResume(check);
  return () => {
    observer.disconnect();
    document.removeEventListener('visibilitychange', check);
    unsubscribeResume();
  };
}
