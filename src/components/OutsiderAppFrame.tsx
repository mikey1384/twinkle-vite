import React, { useMemo } from 'react';
import { normalizeAllowedBuildPreviewFrameSrc } from '~/helpers/buildPreviewOriginHelpers';

// Plays an app made by someone outside the community. The server closes what
// the app can load or send (twinkle-api helpers/learnerAppGate.ts), but that
// can't stop an app from moving its own window to another site. The frame
// around it can: it allows this one saved version's address and no other. Never show such
// an app in a plain iframe.
export function outsiderFrame(src: string) {
  const url = new URL(src);
  const folder = /^\/build\/preview\/build\/\d+\/version\/\d+(?=\/|$)/.exec(url.pathname)?.[0];
  if (!folder) return '';
  const quote = (text: string) =>
    text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; frame-src ${quote(url.origin + folder)} ${quote(url.origin + folder)}/"><meta name="referrer" content="no-referrer"><style>html,body{margin:0;height:100%;overflow:hidden}iframe{border:0;width:100%;height:100%;display:block}</style><iframe title="App" sandbox="allow-scripts allow-pointer-lock" allow="autoplay; fullscreen; gamepad" src="${quote(src)}"></iframe>`;
}

export default function OutsiderAppFrame({
  playUrl,
  title,
  className
}: {
  playUrl: string;
  title: string;
  className?: string;
}) {
  const page = useMemo(() => {
    const src = normalizeAllowedBuildPreviewFrameSrc(playUrl);
    if (!src) return '';
    return outsiderFrame(new URL(src, window.location.href).href);
  }, [playUrl]);
  if (!page) return <p role="alert">This app couldn’t open. Reload the page.</p>;
  return (
    <iframe
      key={page}
      title={title}
      className={className}
      srcDoc={page}
      allow="autoplay; fullscreen; gamepad"
    />
  );
}
