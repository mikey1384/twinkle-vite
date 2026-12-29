import React, { useEffect, useRef } from 'react';

// Put inside a box: tells whether that place is on the screen or close to it.
export default function NearScreen({
  onChange
}: {
  onChange: (isNear: boolean) => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    if (!ref.current) return;
    if (!('IntersectionObserver' in window)) return onChangeRef.current(true);
    const observer = new IntersectionObserver(
      (entries) =>
        onChangeRef.current(entries[entries.length - 1].isIntersecting),
      { rootMargin: '300px 0px' }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return <span ref={ref} aria-hidden style={{ position: 'absolute' }} />;
}
