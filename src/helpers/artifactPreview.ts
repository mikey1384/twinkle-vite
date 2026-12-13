import { createConceptLabFrameSource } from './conceptLab';

// A disposable copy, never the learner's running document. Exercise the
// initial render and a real responsive resize without touching the host page.
export async function previewArtifact(html: unknown) {
  const unavailable = { code: 'artifact_unavailable' };
  if (typeof html !== 'string' || !html || html.length > 65536) {
    return unavailable;
  }
  const { srcDoc, outToken } = createConceptLabFrameSource(html, true);
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('aria-hidden', 'true');
  frame.inert = true;
  frame.tabIndex = -1;
  frame.referrerPolicy = 'no-referrer';
  frame.style.cssText =
    'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;border:0;width:375px;max-width:none;height:720px';
  let width = 375;
  return new Promise<Record<string, unknown>>((resolve) => {
    const timer = window.setTimeout(() => finish(unavailable), 750);
    function finish(result: Record<string, unknown>) {
      window.clearTimeout(timer);
      window.removeEventListener('message', receive);
      frame.remove();
      resolve(result);
    }
    function receive(event: MessageEvent) {
      const data = event.data;
      if (
        event.origin !== 'null' ||
        event.source !== frame.contentWindow ||
        data?.source !== 'twinkle_concept_lab' ||
        data.token !== outToken
      )
        return;
      if (data.type === 'probe_error') {
        finish({ code: 'artifact_script_error', line: data.line });
        return;
      }
      if (data.type !== 'probe' || data.width !== width) return;
      if (data.overflow || data.empty) {
        finish({
          code: data.overflow ? 'artifact_overflow' : 'artifact_empty'
        });
      } else if (width === 375) {
        width = 1024;
        frame.style.width = width + 'px';
      } else {
        finish({
          code: 'artifact_rendered',
          width,
          height: data.height,
          controls: data.controls
        });
      }
    }
    window.addEventListener('message', receive);
    frame.srcdoc = srcDoc;
    document.body.appendChild(frame);
  });
}
