// Count a mounted invitation once. Rendering, background tabs and brief
// scroll-throughs alone do not qualify. An actual click is stronger evidence
// than dwell (including when it navigates away in less than a second).
export function observeInvitation(
  node: Element,
  report: () => void,
  qr: boolean
) {
  let done = false;
  let timer: number | undefined;
  let inView = false;
  const threshold = qr ? 0.95 : 0.5;
  const observer =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              inView =
                entry.isIntersecting && entry.intersectionRatio >= threshold;
              update();
            }
          },
          { threshold }
        )
      : null;
  function stop() {
    window.clearTimeout(timer);
    observer?.disconnect();
    document.removeEventListener('visibilitychange', update);
    node.removeEventListener('click', click, true);
  }
  function commit() {
    if (done || !node.isConnected || document.visibilityState !== 'visible')
      return;
    done = true;
    stop();
    report();
  }
  function update() {
    window.clearTimeout(timer);
    if (inView && document.visibilityState === 'visible' && !done)
      timer = window.setTimeout(commit, 1000);
  }
  function click(event: Event) {
    if (
      event.isTrusted &&
      event.target instanceof Element &&
      event.target.closest('button,a')
    )
      commit();
  }
  if (!qr) node.addEventListener('click', click, true);
  document.addEventListener('visibilitychange', update);
  observer?.observe(node);
  return () => {
    done = true;
    stop();
  };
}
