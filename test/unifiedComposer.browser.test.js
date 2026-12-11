import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const repo = fileURLToPath(new URL('..', import.meta.url));
const shotsDir = process.env.UNIFIED_COMPOSER_SHOTS_DIR || '';
let bundle;

function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_MODULE,
    'playwright',
    path.join(os.homedir(), '.npm-packages/lib/node_modules/playwright')
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      return require(candidate);
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function launchBrowser() {
  const pw = loadPlaywright();
  if (!pw?.chromium) return null;
  try {
    return await pw.chromium.launch();
  } catch {
    try {
      return await pw.chromium.launch({ channel: 'chrome' });
    } catch {
      return null;
    }
  }
}

const fixture = `
import React, { useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { library } from '@fortawesome/fontawesome-svg-core';
import {
  faCheck,
  faFile,
  faFilePdf,
  faPaperPlane,
  faPaperclip,
  faSpinner,
  faTimes,
  faWandMagicSparkles
} from '@fortawesome/pro-solid-svg-icons';
import InputForm from './src/components/Forms/InputForm';
import AiPolishedBadge from './src/components/AiPolishedBadge';
import { commentContainer } from './src/components/Comments/Container/Styles';
import {
  runtimeCommentsClass,
  runtimeCommentsInputFormClass
} from './src/containers/Build/Runtime/CommentsDrawer';

library.add(
  faCheck,
  faFile,
  faFilePdf,
  faPaperPlane,
  faPaperclip,
  faSpinner,
  faTimes,
  faWandMagicSparkles
);

const SAMPLE_IMAGE_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="55%" stop-color="#818cf8"/><stop offset="100%" stop-color="#fbbf24"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="38" cy="38" r="14" fill="#fef08a"/><path d="M0 95 L40 58 L72 86 L95 66 L120 95 L120 120 L0 120 Z" fill="#1e3a8a" opacity="0.65"/></svg>'
  );

// Measures a composer's toolbar row as laid out. The row may wrap (it never
// clips Submit); this reports whether its controls share one line, whether
// every control stays inside the clipping toolbar box, and whether Post/Send
// and the char-limit counter render in full.
window.__measureComposer = (rootSelector) => {
  const shell = document.querySelector(rootSelector + ' [data-input-main-row]');
  const row = shell.querySelector('[data-input-footer-row]');
  const clip = row.parentElement;
  const rect = (el) => el.getBoundingClientRect();
  const inside = (inner, outer) =>
    inner.left >= outer.left - 1 &&
    inner.right <= outer.right + 1 &&
    inner.top >= outer.top - 1 &&
    inner.bottom <= outer.bottom + 1;
  const clipRect = rect(clip);
  const controls = Array.from(row.children).filter(
    (el) => el.childElementCount > 0 || el.textContent.trim()
  );
  const rects = controls.map(rect);
  const sharesOneRow =
    Math.max(...rects.map((r) => r.top)) < Math.min(...rects.map((r) => r.bottom));
  const post =
    shell.querySelector('[data-action="post"]') ||
    shell.querySelector('[data-action="secret-view"]');
  const postRect = rect(post);
  const error = shell.querySelector('[data-char-limit-error]');
  const spacer = error?.parentElement;
  return {
    controlCount: controls.length,
    sharesOneRow,
    controlsInside: rects.every((r) => inside(r, clipRect)),
    rowOverflow: row.scrollWidth - row.clientWidth,
    postInside: inside(postRect, clipRect) && inside(postRect, rect(shell)),
    postClipped: post.scrollWidth - post.clientWidth,
    postText: post.textContent.trim(),
    polishText: shell.querySelector('[data-polish-action]')
      ? Array.from(shell.querySelectorAll('[data-polish-status], [data-polish-action]'))
          .filter((el) => getComputedStyle(el).display !== 'none')
          .map((el) => el.textContent.trim())
          .join(' ')
      : null,
    errorText: error ? error.textContent.trim() : null,
    errorLines: error ? error.getClientRects().length : 0,
    errorInside: error ? inside(rect(error), clipRect) && inside(rect(error), rect(spacer)) : null,
    errorTruncated: spacer ? spacer.scrollWidth - spacer.clientWidth : 0,
    errorWidth: error ? rect(error).width : 0,
    docOverflow: document.documentElement.scrollWidth - window.innerWidth
  };
};

window.__attachments = {};
window.__draftStates = {};
window.__submitted = [];
window.__secretViews = 0;
window.__setScene = null;
window.__forceRerender = null;
window.__focusActiveReply = null;

function Avatar({ letter, bg }) {
  return (
    <div
      style={{
        width: '3.8rem',
        height: '3.8rem',
        borderRadius: '50%',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 800,
        fontSize: '1.4rem',
        color: '#fff',
        background: bg
      }}
    >
      {letter}
    </div>
  );
}

function ReactionBar() {
  const pill = (bg, border, color, ml) => ({
    height: '3rem',
    minWidth: '3rem',
    padding: '0 0.75rem',
    borderRadius: '999px',
    border: '1px solid ' + border,
    background: bg,
    color,
    fontSize: '1.2rem',
    fontWeight: 700,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: ml || 0
  });
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
      <span style={pill('#eff6ff', '#bfdbfe', '#2563eb')}>👍</span>
      <span style={pill('#f8fafc', '#e2e8f0', '#475569')}>💬</span>
      <span style={pill('#fdf2f8', '#fbcfe8', '#db2777')}>💗</span>
      <span style={pill('#eff6ff', '#bfdbfe', '#2563eb')}>Ask Ciel</span>
      <span style={pill('#475569', '#475569', '#ffffff', 'auto')}>↪</span>
    </div>
  );
}

function App() {
  const [scene, setScene] = useState('nested-375');
  const [tick, setTick] = useState(0);
  const activeReplyRef = useRef(null);

  window.__setScene = (next) => {
    setScene(next);
    setTick((t) => t + 1);
  };
  window.__forceRerender = () => setTick((t) => t + 1);
  window.__focusActiveReply = () => {
    activeReplyRef.current?.focus();
    return document.activeElement === activeReplyRef.current;
  };

  const onSubmit = async (text, provenance) => {
    window.__lastProvenance = provenance;
    if (window.__rejectNextPost) {
      window.__rejectNextPost = false;
      throw new Error('Temporary failure');
    }
    window.__submitted.push(text);
  };

  const pageWrap = {
    background: '#ffffff',
    minHeight: '100vh',
    padding: '1.4rem 1.6rem 2.4rem',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    color: '#1e293b'
  };

  if (scene === 'nested-375') {
    return (
      <div style={pageWrap} className={commentContainer} data-scene="nested-375" data-tick={tick}>
        <div style={{ paddingLeft: '4.8rem', marginBottom: '1.6rem' }} id="idle-nested-wrap">
          <InputForm
            isComment
            enableOpenWand
            parent={{ contentType: 'comment', contentId: 101 }}
            targetCommentId={101}
            rows={1}
            placeholder="Reply to Redwood..."
            onSubmit={onSubmit}
          />
        </div>

        <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', marginBottom: '1.6rem' }}>
          <Avatar letter="R" bg="linear-gradient(135deg, #92400e, #d97706)" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', marginBottom: '0.3rem' }}>
              <span style={{ fontSize: '1.45rem', fontWeight: 800, color: '#334155' }}>Redwood</span>
              <span style={{ fontSize: '1.15rem', color: '#94a3b8' }}>10 minutes ago</span>
            </div>
            <p style={{ fontSize: '1.45rem', margin: '0 0 1rem', lineHeight: 1.42 }}>
              But does this mean that I would have to spend hours on this website everyday?
            </p>
            <ReactionBar />
            <div id="active-nested-wrap">
              <InputForm
                isComment
                enableOpenWand
                innerRef={activeReplyRef}
                parent={{ contentType: 'comment', contentId: 102 }}
                targetCommentId={102}
                rows={1}
                placeholder="Reply to Redwood..."
                onSubmit={onSubmit}
              />
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', opacity: 0.72 }}>
          <Avatar letter="H" bg="linear-gradient(135deg, #1d4ed8, #f97316)" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', marginBottom: '0.2rem' }}>
              <span style={{ fontSize: '1.45rem', fontWeight: 800, color: '#334155' }}>_Hanwha_Eagles</span>
              <span style={{ fontSize: '1.15rem', color: '#94a3b8' }}>20 days ago</span>
            </div>
            <p style={{ fontSize: '1.45rem', margin: 0 }}>me</p>
          </div>
        </div>
      </div>
    );
  }

  if (scene === 'attachment-saved-error-375') {
    return (
      <div
        style={{ ...pageWrap, display: 'flex', flexDirection: 'column', gap: '2rem' }}
        className={commentContainer}
        data-scene="attachment-saved-error-375"
        data-tick={tick}
      >
        <div id="attach-case">
          <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#64748b', marginBottom: '0.6rem', textTransform: 'uppercase' }}>
            Attachment Tile Inside Shell (Empty Text -&gt; Post Enabled)
          </div>
          <div style={{ paddingLeft: '4.8rem' }}>
            <InputForm
              isComment
              enableOpenWand
              parent={{ contentType: 'comment', contentId: 201 }}
              targetCommentId={201}
              rows={1}
              placeholder="Add a caption..."
              onSubmit={onSubmit}
            />
          </div>
        </div>

        <div id="saved-case">
          <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#64748b', marginBottom: '0.6rem', textTransform: 'uppercase' }}>
            Quiet Opacity-Only ✓ Saved in Narrow Nested Reply
          </div>
          <div style={{ paddingLeft: '4.8rem' }}>
            <InputForm
              isComment
              enableOpenWand
              parent={{ contentType: 'comment', contentId: 202 }}
              targetCommentId={202}
              rows={1}
              placeholder="Reply to Redwood..."
              onSubmit={onSubmit}
            />
          </div>
        </div>

        <div id="error-case">
          <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#64748b', marginBottom: '0.6rem', textTransform: 'uppercase' }}>
            Char Limit Error (Red Shell + Compact Counter in Spacer)
          </div>
          <div style={{ paddingLeft: '4.8rem' }}>
            <InputForm
              isComment
              enableOpenWand
              parent={{ contentType: 'comment', contentId: 203 }}
              targetCommentId={203}
              rows={1}
              placeholder="Reply..."
              onSubmit={onSubmit}
            />
          </div>
        </div>
      </div>
    );
  }

  if (scene === 'multirow-secret-390') {
    return (
      <div style={{ ...pageWrap, display: 'flex', flexDirection: 'column', gap: '2.2rem' }} data-scene="multirow-secret-390" data-tick={tick}>
        <div id="multirow-empty-case">
          <div style={{ fontSize: '1.45rem', fontWeight: 700, color: '#334155', marginBottom: '0.8rem' }}>
            What surprised you most about how satellites stay in orbit?
          </div>
          <InputForm
            isComment
            enableOpenWand
            parent={{ contentType: 'subject', contentId: 301 }}
            rows={3}
            submitButtonLabel="Submit"
            placeholder="Write your response..."
            onSubmit={onSubmit}
          />
        </div>

        <div id="multirow-filled-case">
          <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#64748b', marginBottom: '0.6rem', textTransform: 'uppercase' }}>
            Writing polish and submit
          </div>
          <InputForm
            isComment
            enableOpenWand
            parent={{ contentType: 'subject', contentId: 302 }}
            rows={3}
            submitButtonLabel="Submit"
            placeholder="Write your response..."
            onSubmit={onSubmit}
          />
        </div>

        <div id="secret-empty-case">
          <div style={{ padding: '1rem 1.2rem', borderRadius: '1rem', background: '#fff7ed', border: '1px solid #fed7aa', fontSize: '1.35rem', color: '#9a3412', marginBottom: '0.8rem' }}>
            <strong>Secret answer locked</strong> — respond to unlock, or view without responding.
          </div>
          <InputForm
            isComment
            enableOpenWand
            parent={{ contentType: 'subject', contentId: 303 }}
            rows={3}
            placeholder="Enter your response here..."
            onViewSecretAnswer={() => { window.__secretViews++; }}
            onSubmit={onSubmit}
          />
        </div>
      </div>
    );
  }

  if (scene === 'narrow-polish-320') {
    const nestedReply = (id, contentId) => (
      <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', marginBottom: '1.6rem' }}>
        <Avatar letter="R" bg="linear-gradient(135deg, #92400e, #d97706)" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: '1.45rem', margin: '0 0 1rem', lineHeight: 1.42 }}>
            Orbits are just falling sideways forever.
          </p>
          <ReactionBar />
          <div id={id}>
            <InputForm
              isComment
              enableOpenWand
              parent={{ contentType: 'comment', contentId }}
              targetCommentId={contentId}
              rows={1}
              placeholder="Reply to Redwood..."
              onSubmit={onSubmit}
            />
          </div>
        </div>
      </div>
    );
    return (
      <div style={pageWrap} data-scene="narrow-polish-320" data-tick={tick}>
        <div className={commentContainer}>
          <div id="badges-in-comments" style={{ display: 'flex', gap: '0.8rem', alignItems: 'center', marginBottom: '1.2rem' }}>
            <AiPolishedBadge />
            <AiPolishedBadge onToggle={() => {}} expanded={false} controlsId="draft-in-comments" />
          </div>
          {nestedReply('narrow-polished', 701)}
          {nestedReply('narrow-error', 702)}
          {nestedReply('narrow-polished-error', 703)}
        </div>
        <div id="badges-in-feed" data-feed-card style={{ display: 'flex', gap: '0.8rem', alignItems: 'center' }}>
          <AiPolishedBadge />
          <AiPolishedBadge onToggle={() => {}} expanded={false} controlsId="draft-in-feed" />
        </div>
      </div>
    );
  }

  if (scene === 'secret-fit-375') {
    return (
      <div style={{ ...pageWrap, display: 'flex', flexDirection: 'column', gap: '2rem' }} data-scene="secret-fit-375" data-tick={tick}>
        <div id="secret-narrow-empty">
          <div style={{ padding: '1rem 1.2rem', borderRadius: '1rem', background: '#fff7ed', border: '1px solid #fed7aa', fontSize: '1.35rem', color: '#9a3412', marginBottom: '0.8rem' }}>
            <strong>Secret answer locked</strong> — 1-line fit check
          </div>
          <InputForm
            isComment
            enableOpenWand
            parent={{ contentType: 'subject', contentId: 401 }}
            rows={3}
            placeholder="Enter your response here..."
            onViewSecretAnswer={() => { window.__secretViews++; }}
            onSubmit={onSubmit}
          />
        </div>
        <div id="secret-narrow-typed">
          <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#64748b', marginBottom: '0.6rem', textTransform: 'uppercase' }}>
            After typing — swaps in-place to green Post
          </div>
          <InputForm
            isComment
            enableOpenWand
            parent={{ contentType: 'subject', contentId: 402 }}
            rows={3}
            placeholder="Enter your response here..."
            onViewSecretAnswer={() => { window.__secretViews++; }}
            onSubmit={onSubmit}
          />
        </div>
      </div>
    );
  }

  if (scene === 'desktop-1280') {
    return (
      <div style={{ background: '#f3f5f9', minHeight: '100vh', padding: '3.2rem 2.4rem' }} data-scene="desktop-1280" data-tick={tick}>
        <div style={{ maxWidth: '76rem', margin: '0 auto', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '1.8rem', padding: '2.4rem', display: 'flex', flexDirection: 'column', gap: '2.4rem' }}>
          <div id="desktop-idle">
            <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#15803d', textTransform: 'uppercase', marginBottom: '0.6rem' }}>
              Desktop 1-Row Idle — Full Gold Wand Label Inline
            </div>
            <InputForm
              isComment
              enableOpenWand
              parent={{ contentType: 'video', contentId: 501 }}
              rows={1}
              placeholder="Write a comment..."
              onSubmit={onSubmit}
            />
          </div>

          <div id="desktop-active">
            <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#15803d', textTransform: 'uppercase', marginBottom: '0.6rem' }}>
              Desktop 1-Row Active — Expanded Inner Toolbar + ✓ Saved
            </div>
            <InputForm
              isComment
              enableOpenWand
              parent={{ contentType: 'video', contentId: 502 }}
              rows={1}
              placeholder="Write a comment..."
              onSubmit={onSubmit}
            />
          </div>

          <div id="desktop-multirow-attach">
            <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#15803d', textTransform: 'uppercase', marginBottom: '0.6rem' }}>
              Desktop Multi-Row + Attachment Tile + WandDraftPreview Below Shell
            </div>
            <InputForm
              isComment
              enableOpenWand
              parent={{ contentType: 'subject', contentId: 503 }}
              rows={3}
              placeholder="Enter your comment here..."
              onSubmit={onSubmit}
            />
          </div>
        </div>
      </div>
    );
  }

  if (scene === 'drawer-375') {
    return (
      <div style={{ background: 'linear-gradient(180deg, #0f172a 0%, #1e293b 100%)', minHeight: '100vh', paddingTop: '2.2rem', display: 'flex', flexDirection: 'column' }} data-scene="drawer-375" data-tick={tick}>
        <div style={{ padding: '0 1.6rem 1.4rem', display: 'flex', justifyContent: 'space-between', color: '#cbd5e1', fontSize: '1.25rem', fontWeight: 700 }}>
          <span>Red Square Adventure</span>
          <span>Playing • Lv 4</span>
        </div>
        <div
          className={commentContainer + ' ' + runtimeCommentsClass}
          style={{ flex: 1, background: '#ffffff', borderRadius: '1.8rem 1.8rem 0 0', padding: '1rem 1.2rem 2rem', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}
        >
          <div style={{ width: '3.6rem', height: '0.4rem', borderRadius: '999px', background: '#cbd5e1', margin: '0 auto' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', paddingBottom: '0.6rem', borderBottom: '1px solid #f1f5f9' }}>
            <span>Comments (12)</span>
            <span style={{ color: '#94a3b8' }}>×</span>
          </div>
          <div style={{ fontSize: '1.25rem', color: '#334155', padding: '0.7rem 0.9rem', borderRadius: '0.9rem', background: '#f8fafc' }}>
            <strong>ShadowNinja:</strong> Beat stage 3 with 1 heart left!
          </div>

          <div id="drawer-idle-reply">
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#64748b', marginBottom: '0.4rem' }}>Drawer 1-Row Reply (Idle)</div>
            <InputForm
              isComment
              enableOpenWand
              className={runtimeCommentsInputFormClass}
              parent={{ contentType: 'comment', contentId: 601 }}
              targetCommentId={601}
              rows={1}
              submitButtonLabel="Post"
              placeholder="Reply to ShadowNinja..."
              onSubmit={onSubmit}
            />
          </div>

          <div id="drawer-active-reply">
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#64748b', marginBottom: '0.4rem' }}>Drawer 1-Row Reply (Active Typing)</div>
            <InputForm
              isComment
              enableOpenWand
              className={runtimeCommentsInputFormClass}
              parent={{ contentType: 'comment', contentId: 602 }}
              targetCommentId={602}
              rows={1}
              submitButtonLabel="Post"
              placeholder="Reply to ShadowNinja..."
              onSubmit={onSubmit}
            />
          </div>

          <div id="drawer-main-composer">
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#64748b', marginBottom: '0.4rem' }}>Drawer Main Composer (2-Row Compact)</div>
            <InputForm
              isComment
              enableOpenWand
              className={runtimeCommentsInputFormClass}
              parent={{ contentType: 'build', contentId: 603 }}
              rows={2}
              submitButtonLabel="Post"
              placeholder="Add a comment..."
              onSubmit={onSubmit}
            />
          </div>
        </div>
      </div>
    );
  }

  return null;
}

window.__SAMPLE_IMAGE_DATA_URL = SAMPLE_IMAGE_DATA_URL;
createRoot(document.getElementById('root')).render(<App />);
`;

async function compileFixture() {
  if (bundle) return bundle;
  const { build } = await import('esbuild');
  const stubs = {
    '~/contexts': `
      export const useKeyContext = (fn) => fn({
        myState: { userId: 7, level: 2, twinkleXP: 50000, fileUploadLvl: 3, username: 'mikey' }
      });
      export const useInputContext = (fn) => fn({
        state: window.__attachments || {},
        actions: {
          onSetCommentAttachment: ({ attachment, contentType, contentId }) => {
            window.__attachments[contentType + contentId] = { attachment };
            window.__forceRerender?.();
          }
        }
      });
      export const useContentContext = (fn) => fn({
        state: {},
        actions: {
          onClearCommentFileUploadProgress: () => {},
          onSetUploadingFile: () => {}
        }
      });
      export const useAppContext = (fn) => fn({ requestHelpers: {
        polishWriting: async (text) => ({ polishedText: text + ' Neat!', unchanged: false })
      } });
    `,
    '~/helpers/hooks': `
      export function useDraft({ rootType, rootId }) {
        const key = rootType + rootId;
        return {
          savingState: (window.__draftStates && window.__draftStates[key]) || 'idle',
          saveDraft: () => {},
          deleteDraft: async () => {},
          loadDraft: async () => null,
          cancelPendingSave: () => {}
        };
      }
    `,
    '~/helpers/hooks/useEmbedFileUpload': `
      export default function useEmbedFileUpload() {
        return {
          uploadForEmbed: async () => null,
          uploading: false,
          normalizedProgress: 0,
          uploadErrorType: '',
          setUploadErrorType: () => {},
          errorModalContent: { title: '', content: '' }
        };
      }
    `,
    '~/helpers/hooks/useImageThumbnailTouchDrag': `
      export default function useImageThumbnailTouchDrag() {
        return { thumbHandlers: {}, ghost: null };
      }
    `,
    './config': `
      export function useWandConfig() {
        return { openCardEnabled: true, openCardMaxSponsorCap: 1000, openCardPerPersonPercent: 50, objectiveMaxLength: 200 };
      }
      export function canMakeOpenWandCard() { return true; }
    `,
    '~/components/SponsoredHelp/config': `
      export function useWandConfig() {
        return { openCardEnabled: true, openCardMaxSponsorCap: 1000, openCardPerPersonPercent: 50, objectiveMaxLength: 200 };
      }
      export function canMakeOpenWandCard() { return true; }
    `,
    '~/containers/Chat/Modals/SponsoredHelpModal': `
      import React from 'react';
      export default function SponsoredHelpModal({ onHide }) {
        return <div role="dialog" aria-label="Wand"><button onClick={onHide}>Close</button></div>;
      }
    `,
    './OpenWandCard': `
      import React from 'react';
      export default function OpenWandCard({ openCardId, onRemove }) {
        return (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem 1.2rem', borderRadius: '1.2rem', background: '#fffbeb', border: '1px solid #fcd34d', fontSize: '1.25rem', color: '#92400e' }}>
            <span>Wand card attached: <strong>/wand/{openCardId}</strong></span>
            <button type="button" onClick={onRemove} style={{ border: 'none', background: '#fde68a', color: '#78350f', borderRadius: '0.6rem', padding: '0.3rem 0.7rem', fontSize: '1.15rem', fontWeight: 700, cursor: 'pointer' }}>Remove</button>
          </div>
        );
      }
    `,
    '~/components/SponsoredHelp/OpenWandCard': `
      import React from 'react';
      export default function OpenWandCard({ openCardId, onRemove }) {
        return (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem 1.2rem', borderRadius: '1.2rem', background: '#fffbeb', border: '1px solid #fcd34d', fontSize: '1.25rem', color: '#92400e' }}>
            <span>Wand card attached: <strong>/wand/{openCardId}</strong></span>
            <button type="button" onClick={onRemove} style={{ border: 'none', background: '#fde68a', color: '#78350f', borderRadius: '0.6rem', padding: '0.3rem 0.7rem', fontSize: '1.15rem', fontWeight: 700, cursor: 'pointer' }}>Remove</button>
          </div>
        );
      }
    `,
    '../Modals/UploadModal': `
      import React from 'react';
      export default function UploadModal() { return null; }
    `,
    '~/components/Modals/UploadModal': `
      import React from 'react';
      export default function UploadModal({ isOpen, onHide }) {
        if (!isOpen) return null;
        return <div role="dialog" data-mock-upload-modal="true"><button type="button" onClick={onHide}>Close</button></div>;
      }
    `,
    '~/components/Modals/PhotoUploadModal': `
      import React from 'react';
      export default function PhotoUploadModal() { return null; }
    `,
    '~/components/Modals/ConfirmModal': `
      import React from 'react';
      export default function ConfirmModal() { return null; }
    `,
    '~/components/Modals/AlertModal': `
      import React from 'react';
      export default function AlertModal() { return null; }
    `,
    '~/components/Texts/FullTextReveal': `
      import React from 'react';
      export default function FullTextReveal() { return null; }
    `,
    '~/components/ErrorBoundary': `
      import React from 'react';
      export default function ErrorBoundary({ children, style, ...rest }) {
        return <div style={style} {...rest}>{children}</div>;
      }
    `,
    '~/components/Attachment/WebsiteContent': `
      import React from 'react';
      export default function WebsiteContent() { return null; }
    `,
    './WebsiteContent': `
      import React from 'react';
      export default function WebsiteContent() { return null; }
    `,
    '~/components/Buttons/GameCTAButton': `
      import React from 'react';
      export default function GameCTAButton({ children }) { return <button>{children}</button>; }
    `,
    '~/components/Comments': `
      import React from 'react';
      export default function Comments() { return null; }
    `,
    'react-sanitized-html': `
      export default function SanitizedHTML() { return null; }
    `,
    'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url': `
      export default '';
    `,
    '~/components/ExtractedThumb': `
      import React from 'react';
      export default function ExtractedThumb() { return null; }
    `,
    '~/components/FileUploadStatusIndicator': `
      import React from 'react';
      export default function FileUploadStatusIndicator() { return null; }
    `,
    '~/components/Loading': `
      import React from 'react';
      export default function Loading() { return null; }
    `,
    '~/helpers/imageHelpers': `
      export const needsImageConversion = () => false;
      export const convertToWebFriendlyFormat = async () => ({ converted: false });
    `
  };

  const result = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    alias: { '~': path.join(repo, 'src') },
    loader: {
      '.png': 'dataurl',
      '.svg': 'dataurl',
      '.webp': 'dataurl',
      '.gif': 'dataurl',
      '.jpg': 'dataurl',
      '.jpeg': 'dataurl',
      '.mp3': 'dataurl',
      '.wav': 'dataurl'
    },
    define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"development"' },
    plugins: [
      {
        name: 'unified-composer-stubs',
        setup(builder) {
          builder.onResolve({ filter: /.*/ }, ({ path: p }) =>
            stubs[p] ? { path: p, namespace: 'fixture' } : undefined
          );
          builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path: p }) => ({
            contents: stubs[p],
            loader: 'jsx',
            resolveDir: repo
          }));
        }
      }
    ]
  });
  bundle = result.outputFiles[0].text;
  return bundle;
}

async function mountPage(page, width, height) {
  await page.setViewportSize({ width, height });
  const stylesCss = readFileSync(path.join(repo, 'src/styles.css'), 'utf8');
  const script = await compileFixture();
  await page.setContent(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${stylesCss}</style></head><body><div id="root"></div><div id="outer-layer"></div></body></html>`
  );
  await page.addScriptTag({ content: script });
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
  );
}

async function waitFrames(page, ms = 200) {
  await page.waitForTimeout(ms);
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
  );
}

test('Unified Comment/Reply Composer browser suite', async (t) => {
  const browser = await launchBrowser();
  if (!browser) {
    t.skip('Playwright Chromium not available in this environment');
    return;
  }
  if (shotsDir) {
    mkdirSync(shotsDir, { recursive: true });
  }

  try {
    const context = await browser.newContext({ deviceScaleFactor: 2 });
    const page = await context.newPage();

    await t.test('collapsed inline Attach and Wand open their dialogs on the first click', async () => {
      await mountPage(page, 390, 844);
      const shell = page.locator('#idle-nested-wrap [data-input-main-row]');
      const tools = shell.locator('[data-input-inline-tools]');
      for (const [trigger, dialog] of [
        [tools.getByLabel('Attach photo or file'), page.locator('[data-mock-upload-modal]')],
        [tools.locator('[data-wand-trigger]'), page.getByRole('dialog', { name: 'Wand' })]
      ]) {
        assert.equal(await shell.getAttribute('data-expanded'), 'false');
        await trigger.click();
        assert.equal(await dialog.isVisible(), true);
        await dialog.getByRole('button', { name: 'Close' }).click();
      }
    });

    await t.test('375px nested reply inside real commentContainer: idle, focus, expand, container query, and focus/blur guardrails', async () => {
      await mountPage(page, 375, 812);

      // Verify innerRef.current.focus() forwarding works
      const refFocused = await page.evaluate(() => window.__focusActiveReply());
      assert.equal(refFocused, true, 'innerRef.current.focus() must focus the textarea');

      // Verify clicking inline Wand blurs the focused textarea (no trapped keyboard behind modal)
      await page.locator('#active-nested-wrap [data-wand-trigger]').click();
      const focusedAfterWand = await page.evaluate(
        () => document.activeElement?.tagName === 'TEXTAREA'
      );
      assert.equal(
        focusedAfterWand,
        false,
        'Opening Wand modal must blur the background textarea'
      );

      // Verify clicking inline Attach blurs textarea and opens hoisted UploadModal
      await page.evaluate(() => window.__focusActiveReply());
      await page.locator('#active-nested-wrap [aria-label="Attach photo or file"]').click();
      const afterAttach = await page.evaluate(() => ({
        focused: document.activeElement?.tagName === 'TEXTAREA',
        modalOpen: !!document.querySelector('[data-mock-upload-modal="true"]')
      }));
      assert.equal(afterAttach.focused, false, 'Opening UploadModal must blur textarea');
      assert.equal(afterAttach.modalOpen, true, 'Clicking Attach must open hoisted UploadModal');
      await page.locator('[data-mock-upload-modal="true"] button').click();

      // Verify collapsed toolbar is visibility:hidden (excluded from Tab order)
      const idleToolbarVisibility = await page.evaluate(() => {
        const el = document.querySelector('#idle-nested-wrap [data-input-toolbar-collapse]');
        return window.getComputedStyle(el).visibility;
      });
      assert.equal(idleToolbarVisibility, 'hidden', 'Collapsed 0fr toolbar must be visibility:hidden');

      // An idle reply stays compact until focus opens its toolbar.
      const idleTextarea = page.locator('#idle-nested-wrap textarea');
      const idleShell = page.locator('#idle-nested-wrap [data-input-main-row]');
      assert.equal(await idleShell.getAttribute('data-expanded'), 'false');

      const idleHeightBeforeFocus = (await idleShell.boundingBox()).height;
      assert.ok(
        idleHeightBeforeFocus <= 52,
        `Idle 1-row shell too tall: ${idleHeightBeforeFocus}px`
      );

      await idleTextarea.focus();
      await waitFrames(page, 180);
      assert.equal(
        await idleShell.getAttribute('data-expanded'),
        'true',
        'Focusing a reply opens the writing toolbar'
      );
      await idleTextarea.blur();

      // Type "nope" into active nested reply
      const activeTextarea = page.locator('#active-nested-wrap textarea');
      const activeShell = page.locator('#active-nested-wrap [data-input-main-row]');
      await activeTextarea.click();
      await activeTextarea.fill('nope');
      await waitFrames(page, 220);

      assert.equal(await activeShell.getAttribute('data-expanded'), 'true');

      // Verify mobile textarea font-size >= 16px & real commentContainer did NOT crush button font-sizes to 8.8px
      const activeMetrics = await page.evaluate(() => {
        const shell = document.querySelector('#active-nested-wrap [data-input-main-row]');
        const textarea = shell.querySelector('textarea');
        const toolbar = shell.querySelector('[data-input-footer-row]');
        const wandBtn = shell.querySelector('[data-input-toolbar-tools] [data-wand-trigger]');
        const wandLabel = wandBtn?.querySelector('[data-wand-label]');
        const postBtn = shell.querySelector('[data-action="post"]');
        const inlineTools = shell.querySelector('[data-input-inline-tools]');
        return {
          textareaFontSize: parseFloat(window.getComputedStyle(textarea).fontSize),
          postFontSize: parseFloat(window.getComputedStyle(postBtn).fontSize),
          wandFontSize: parseFloat(window.getComputedStyle(wandBtn).fontSize),
          shellWidth: shell.getBoundingClientRect().width,
          toolbarScrollOverflow: toolbar.scrollWidth - toolbar.clientWidth,
          wandLabelDisplay: wandLabel ? window.getComputedStyle(wandLabel).display : 'missing',
          inlineToolsMounted: !!inlineTools,
          postBtnRight: postBtn.getBoundingClientRect().right,
          shellRight: shell.getBoundingClientRect().right,
          docOverflow: document.documentElement.scrollWidth - window.innerWidth
        };
      });
      assert.ok(
        activeMetrics.textareaFontSize >= 16,
        `Expected mobile textarea font-size >= 16px, got ${activeMetrics.textareaFontSize}px`
      );
      assert.ok(
        activeMetrics.postFontSize >= 14.5,
        `commentContainer must not crush Post font-size on mobile (got ${activeMetrics.postFontSize}px)`
      );
      assert.ok(
        activeMetrics.wandFontSize >= 12.5,
        `commentContainer must not crush Wand font-size on mobile (got ${activeMetrics.wandFontSize}px)`
      );
      // The row is allowed to wrap (so Submit can never clip), but at 375px
      // the nested-reply controls fit and must still share a single line.
      const activeLayout = await page.evaluate(() =>
        window.__measureComposer('#active-nested-wrap')
      );
      assert.equal(activeLayout.sharesOneRow, true, 'Toolbar controls should share one row when they fit');
      assert.equal(activeLayout.controlsInside, true, 'Toolbar controls must stay inside the toolbar');
      assert.equal(activeLayout.postInside, true, 'Post must not be clipped');
      assert.ok(activeLayout.postClipped <= 0, `Post label clipped by ${activeLayout.postClipped}px`);
      assert.ok(
        activeMetrics.toolbarScrollOverflow <= 1,
        `Toolbar overflows horizontally by ${activeMetrics.toolbarScrollOverflow}px`
      );
      assert.equal(
        activeMetrics.wandLabelDisplay,
        'none',
        `Expected @container (<= 320px) to collapse Wand label (shell=${activeMetrics.shellWidth}px)`
      );
      assert.equal(
        activeMetrics.inlineToolsMounted,
        false,
        'Inline tools should unmount when expanded (no duplicate UploadModal/extraButton)'
      );
      assert.ok(activeMetrics.postBtnRight <= activeMetrics.shellRight + 1);
      assert.ok(activeMetrics.docOverflow <= 0);

      if (shotsDir) {
        await page.mouse.move(0, 0);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: path.join(shotsDir, '01-mobile-375-nested-reply-idle-and-typing.png')
        });
      }

      // Verify Post keeps focus through mousedown/mouse pointerdown, then blurs after successful submit
      const focusTest = await page.evaluate(() => {
        const textarea = document.querySelector('#active-nested-wrap textarea');
        const postBtn = document.querySelector('#active-nested-wrap [data-action="post"]');
        textarea.focus();
        const mouseEvt = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        const mousePrevented = !postBtn.dispatchEvent(mouseEvt);
        const touchPtrEvt = new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          pointerType: 'touch'
        });
        const touchPtrPrevented = !postBtn.dispatchEvent(touchPtrEvt);
        return {
          mousePrevented,
          touchPtrPrevented,
          stillFocused: document.activeElement === textarea
        };
      });
      assert.equal(focusTest.mousePrevented, true, 'Post must prevent blur on mousedown');
      assert.equal(
        focusTest.touchPtrPrevented,
        false,
        'Post must not call preventDefault on touch pointerdown'
      );
      assert.equal(focusTest.stillFocused, true);

      await page.locator('#active-nested-wrap [data-action="post"]').click();
      await waitFrames(page, 220);
      const afterPost = await page.evaluate(() => {
        const textarea = document.querySelector('#active-nested-wrap textarea');
        const shell = document.querySelector('#active-nested-wrap [data-input-main-row]');
        return {
          submitted: window.__submitted,
          value: textarea.value,
          expanded: shell.getAttribute('data-expanded'),
          focusedAfterPost: document.activeElement === textarea
        };
      });
      assert.deepEqual(afterPost.submitted, ['nope']);
      assert.equal(afterPost.value, '');
      assert.equal(afterPost.expanded, 'false');
      assert.equal(afterPost.focusedAfterPost, false, 'Textarea should blur after successful submit');
    });

    await t.test('375px attachment tile, ✓ Saved opacity spacer, and char-limit error', async () => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.evaluate(() => {
        window.__attachments = {
          comment201: {
            attachment: {
              contentType: 'file',
              fileType: 'image',
              imageUrl: window.__SAMPLE_IMAGE_DATA_URL,
              file: new File(['x'], 'sunset-sketch.jpg', { type: 'image/jpeg' })
            }
          }
        };
        window.__draftStates = { comment202: 'saved' };
        window.__setScene('attachment-saved-error-375');
      });
      await waitFrames(page, 220);
      await page.locator('#saved-case textarea').fill('Saved draft test');
      await page.locator('#error-case textarea').fill('a'.repeat(10012));
      await waitFrames(page, 240);

      const scene2 = await page.evaluate(() => {
        const attachShell = document.querySelector('#attach-case [data-input-main-row]');
        const attachTile = attachShell.querySelector('[data-input-attachment]');
        const attachToolbarTools = attachShell.querySelector('[data-input-toolbar-tools]');
        const attachPostBtn = attachShell.querySelector('[data-action="post"]');

        const savedShell = document.querySelector('#saved-case [data-input-main-row]');
        const savedStatus = savedShell.querySelector('[data-draft-status]');

        const errorShell = document.querySelector('#error-case [data-input-main-row]');
        const errorText = errorShell.querySelector('[data-char-limit-error]');
        const errorPostBtn = errorShell.querySelector('[data-action="post"]');

        return {
          attachExpanded: attachShell.getAttribute('data-expanded'),
          attachPresent: !!attachTile,
          attachToolsDisplay: window.getComputedStyle(attachToolbarTools).display,
          attachPostDisabled: attachPostBtn.disabled,
          savedText: savedStatus?.querySelector('[aria-hidden="true"]')?.textContent?.trim(),
          savedOpacity: savedStatus ? window.getComputedStyle(savedStatus).opacity : '0',
          errorAttr: errorShell.getAttribute('data-has-error'),
          errorText: errorText?.textContent?.trim(),
          errorPostDisabled: errorPostBtn.disabled,
          docOverflow: document.documentElement.scrollWidth - window.innerWidth
        };
      });

      assert.equal(scene2.attachExpanded, 'true');
      assert.equal(scene2.attachPresent, true);
      assert.equal(scene2.attachToolsDisplay, 'none', 'Attach & Wand must hide while attached');
      assert.equal(scene2.attachPostDisabled, false, 'Attachment alone must enable Post');
      assert.equal(scene2.savedText, '✓ Saved');
      assert.equal(scene2.savedOpacity, '1');
      assert.equal(scene2.errorAttr, 'true');
      assert.match(scene2.errorText || '', /10,012 \/ 10,000/);
      assert.equal(scene2.errorPostDisabled, true);
      assert.ok(scene2.docOverflow <= 0);

      if (shotsDir) {
        await page.mouse.move(0, 0);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: path.join(shotsDir, '02-mobile-375-attachment-saved-error.png'),
          fullPage: true
        });
      }

      // Verify removing attachment clears tile and collapses empty 1-row composer back to idle
      await page.locator('#attach-case [data-attachment-remove]').click();
      await waitFrames(page, 200);
      const afterRemove = await page.evaluate(() => {
        const attachShell = document.querySelector('#attach-case [data-input-main-row]');
        return {
          hasAttachment: attachShell.getAttribute('data-has-attachment'),
          expanded: attachShell.getAttribute('data-expanded')
        };
      });
      assert.equal(afterRemove.hasAttachment, 'false');
      assert.equal(afterRemove.expanded, 'false');
    });

    await t.test('390px multi-row polish and secret-subject variant', async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() => {
        window.__attachments = {};
        window.__draftStates = {};
        window.__setScene('multirow-secret-390');
      });
      await waitFrames(page, 220);
      await page
        .locator('#multirow-filled-case textarea')
        .fill('They keep falling toward Earth, just moving sideways fast enough to miss it!');
      await waitFrames(page, 220);

      const scene3 = await page.evaluate(() => {
        const emptyPost = document.querySelector('#multirow-empty-case [data-action="post"]');
        const emptyWandLabel = document.querySelector('#multirow-empty-case [data-wand-label]');
        const filledPost = document.querySelector('#multirow-filled-case [data-action="post"]');
        const polish = document.querySelector('#multirow-filled-case [aria-label="Polish with AI"]');
        const secretBtn = document.querySelector('#secret-empty-case [data-action="secret-view"]');
        return {
          emptyPostDisabled: emptyPost.disabled,
          emptyPostText: emptyPost.textContent.trim(),
          emptyWandLabelDisplay: window.getComputedStyle(emptyWandLabel).display,
          filledPostDisabled: filledPost.disabled,
          polishEnabled: !polish.disabled,
          secretBtnHeight: secretBtn.getBoundingClientRect().height,
          docOverflow: document.documentElement.scrollWidth - window.innerWidth
        };
      });

      assert.equal(scene3.emptyPostDisabled, true);
      assert.equal(scene3.emptyPostText, 'Submit');
      assert.equal(
        scene3.emptyWandLabelDisplay,
        'none',
        'The idle inline toolbar uses the icon-only Wand below 420px'
      );
      assert.equal(scene3.filledPostDisabled, false);
      assert.equal(scene3.polishEnabled, true);
      assert.ok(scene3.secretBtnHeight <= 40, 'Secret button should stay 1-line height');
      assert.ok(scene3.docOverflow <= 0);

      if (shotsDir) {
        await page.mouse.move(0, 0);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: path.join(shotsDir, '03-mobile-390-multirow-polish-and-secret.png')
        });
      }
    });

    await t.test('comment polish keeps the source until accepted, supports revert, and submits paste metadata', async () => {
      const form = page.locator('#multirow-filled-case');
      const field = form.locator('textarea');
      const before = 'I liked learning about how an orbit works.';
      await field.fill('');
      await field.evaluate((element, value) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', value);
        element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true }));
      }, before);
      await field.fill(before);
      const polish = form.getByRole('button', { name: 'Polish with AI' });
      await polish.click();
      await form.getByRole('button', { name: 'Keep original' }).click();
      assert.equal(await field.inputValue(), before);
      await polish.click();
      await form.getByRole('button', { name: 'Use polished' }).click();
      assert.equal(await field.inputValue(), before + ' Neat!');
      await form.getByRole('button', { name: /Revert/ }).click();
      assert.equal(await field.inputValue(), before);
      await polish.click();
      await form.getByRole('button', { name: 'Use polished' }).click();
      await page.evaluate(() => { window.__rejectNextPost = true; });
      await form.getByRole('button', { name: 'Submit' }).click();
      assert.equal(await field.inputValue(), before + ' Neat!');
      assert.equal(await form.getByRole('button', { name: /Revert/ }).count(), 1);
      await form.getByRole('button', { name: 'Submit' }).click();
      const result = await page.evaluate(() => window.__lastProvenance);
      assert.equal(result.originalContent, before);
      assert.equal(result.isCopyPasted, true);
      assert.equal(result.isAiPolished, true);
      assert.equal(await field.inputValue(), '');
    });

    await t.test('320px nested replies: polished Revert, char-limit counter, and both together stay inside the toolbar', async () => {
      await page.setViewportSize({ width: 320, height: 1100 });
      await page.evaluate(() => {
        window.__attachments = {};
        window.__draftStates = {};
        window.__setScene('narrow-polish-320');
      });
      await waitFrames(page, 220);

      const polishSource = 'Orbits are falling, just sideways enough to miss.';
      for (const id of ['#narrow-polished', '#narrow-polished-error']) {
        const form = page.locator(id);
        await form.locator('textarea').fill(polishSource);
        await form.getByRole('button', { name: 'Polish with AI' }).click();
        await form.getByRole('button', { name: 'Use polished' }).click();
        assert.equal(await form.locator('textarea').inputValue(), polishSource + ' Neat!');
      }
      await page.locator('#narrow-error textarea').fill('a'.repeat(10012));
      await page.locator('#narrow-polished-error textarea').fill('b'.repeat(10012));
      await page.locator('#narrow-polished-error textarea').focus();
      await waitFrames(page, 240);

      const cases = await page.evaluate(() =>
        Object.fromEntries(
          ['#narrow-polished', '#narrow-error', '#narrow-polished-error'].map((id) => [
            id,
            window.__measureComposer(id)
          ])
        )
      );
      for (const [id, m] of Object.entries(cases)) {
        const label = `${id} @320px ${JSON.stringify(m)}`;
        assert.ok(m.controlCount >= 2, `Expected toolbar controls: ${label}`);
        assert.equal(m.controlsInside, true, `Controls escaped the toolbar: ${label}`);
        assert.ok(m.rowOverflow <= 1, `Toolbar overflowed horizontally: ${label}`);
        assert.equal(m.postInside, true, `Post is clipped: ${label}`);
        assert.ok(m.postClipped <= 0, `Post label clipped: ${label}`);
        assert.equal(m.postText, 'Post');
        assert.ok(m.docOverflow <= 0, `Document overflowed: ${label}`);
      }
      for (const id of ['#narrow-polished', '#narrow-polished-error']) {
        assert.equal(cases[id].polishText, 'Revert', `Narrow polished button reads "✨ Revert" (${id})`);
      }
      for (const id of ['#narrow-error', '#narrow-polished-error']) {
        const m = cases[id];
        const label = `${id} ${JSON.stringify(m)}`;
        assert.match(m.errorText || '', /10,012 \/ 10,000/);
        assert.ok(m.errorTruncated <= 1, `Char-limit counter truncated behind an ellipsis: ${label}`);
        assert.equal(m.errorInside, true, `Char-limit counter escaped its spacer/toolbar: ${label}`);
        assert.equal(m.errorLines, 1, `Char-limit counter should render on one line: ${label}`);
      }

      if (shotsDir) {
        await page.mouse.move(0, 0);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: path.join(shotsDir, '04a-mobile-320-polished-and-char-limit.png'),
          fullPage: true
        });
      }
    });

    await t.test('AI-polished badge: static and clickable modes share one font-size inside comments and feed cards', async () => {
      for (const width of [320, 375, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => window.__setScene('narrow-polish-320'));
        await waitFrames(page, 120);
        const sizes = await page.evaluate(() =>
          ['#badges-in-comments', '#badges-in-feed'].map((id) => {
            const [still, button] = document.querySelectorAll(id + ' [data-polished]');
            const label = (el) => el.querySelector('[data-ai-polished-label]');
            const style = (el) => getComputedStyle(el);
            return {
              id,
              tags: [still.tagName, button.tagName],
              fontSizes: [style(still).fontSize, style(button).fontSize],
              labelSizes: [style(label(still)).fontSize, style(label(button)).fontSize],
              fontWeights: [style(still).fontWeight, style(button).fontWeight],
              heights: [still.getBoundingClientRect().height, button.getBoundingClientRect().height]
            };
          })
        );
        for (const m of sizes) {
          const label = `${m.id} @${width}px ${JSON.stringify(m)}`;
          assert.deepEqual(m.tags, ['SPAN', 'BUTTON'], label);
          assert.equal(m.fontSizes[0], m.fontSizes[1], `Badge font-size differs: ${label}`);
          assert.equal(m.labelSizes[0], m.labelSizes[1], `Badge label font-size differs: ${label}`);
          assert.equal(m.fontWeights[0], m.fontWeights[1], `Badge font-weight differs: ${label}`);
          assert.ok(Math.abs(m.heights[0] - m.heights[1]) <= 0.5, `Badge height differs: ${label}`);
        }
      }
    });

    await t.test('375px and 320px secret-subject 1-line fit and in-place swap', async () => {
      for (const width of [375, 320]) {
        await page.setViewportSize({ width, height: 700 });
        await page.evaluate(() => window.__setScene('secret-fit-375'));
        await waitFrames(page, 200);
        await page
          .locator('#secret-narrow-typed textarea')
          .fill('I think the hidden clue is in chapter 3!');
        await waitFrames(page, 200);

        const secretFit = await page.evaluate(() => {
          const emptyShell = document.querySelector('#secret-narrow-empty [data-input-main-row]');
          const emptyToolbar = emptyShell.querySelector('[data-input-footer-row]');
          const secretBtn = emptyShell.querySelector('[data-action="secret-view"]');
          const typedShell = document.querySelector('#secret-narrow-typed [data-input-main-row]');
          const typedPostBtn = typedShell.querySelector('[data-action="post"]');
          return {
            toolbarOverflow: emptyToolbar.scrollWidth - emptyToolbar.clientWidth,
            secretBtnHeight: secretBtn.getBoundingClientRect().height,
            secretBtnRight: secretBtn.getBoundingClientRect().right,
            shellRight: emptyShell.getBoundingClientRect().right,
            typedPostHeight: typedPostBtn.getBoundingClientRect().height,
            typedHasSecret: !!typedShell.querySelector('[data-action="secret-view"]'),
            docOverflow: document.documentElement.scrollWidth - window.innerWidth
          };
        });

        assert.ok(
          secretFit.toolbarOverflow <= 1,
          `Secret toolbar overflowed at ${width}px by ${secretFit.toolbarOverflow}px`
        );
        assert.ok(
          secretFit.secretBtnHeight <= 40,
          `Secret button wrapped at ${width}px (height=${secretFit.secretBtnHeight}px)`
        );
        assert.ok(secretFit.secretBtnRight <= secretFit.shellRight + 1);
        assert.equal(secretFit.typedHasSecret, false, 'Typing must swap secret button to Post');
        assert.ok(
          Math.abs(secretFit.secretBtnHeight - secretFit.typedPostHeight) <= 1,
          'Secret button and Post button must share identical height (zero layout jump)'
        );
        assert.ok(secretFit.docOverflow <= 0);

        if (width === 375 && shotsDir) {
          await page.mouse.move(0, 0);
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({
            path: path.join(shotsDir, '04-mobile-375-secret-fit.png')
          });
        }
      }
    });

    await t.test('1280px desktop parity: inline Wand label, ✓ Saved, attachment tile, and WandDraftPreview', async () => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.evaluate(() => {
        window.__attachments = {
          subject503: {
            attachment: {
              contentType: 'file',
              fileType: 'image',
              imageUrl: window.__SAMPLE_IMAGE_DATA_URL,
              file: new File(['x'], 'project-screenshot.png', { type: 'image/png' })
            }
          }
        };
        window.__draftStates = { video502: 'saved' };
        window.__setScene('desktop-1280');
      });
      await waitFrames(page, 220);
      await page
        .locator('#desktop-active textarea')
        .fill('Great explanation! That makes total sense now.');
      await page
        .locator('#desktop-multirow-attach textarea')
        .fill(
          'Check out this layout update and try the wand card below!\n\n![Wand card](https://www.twin-kle.com/wand/42)'
        );
      await waitFrames(page, 220);

      const desktopMetrics = await page.evaluate(() => {
        const idleInlineWandLabel = document.querySelector(
          '#desktop-idle [data-input-inline-tools] [data-wand-label]'
        );
        const wandPreview = document.querySelector(
          '#desktop-multirow-attach [data-wand-draft-preview]'
        );
        return {
          idleWandLabelDisplay: window.getComputedStyle(idleInlineWandLabel).display,
          hasWandPreview: !!wandPreview,
          docOverflow: document.documentElement.scrollWidth - window.innerWidth
        };
      });
      assert.notEqual(
        desktopMetrics.idleWandLabelDisplay,
        'none',
        'Desktop 1-row idle should show full gold Wand label inline'
      );
      assert.equal(desktopMetrics.hasWandPreview, true, 'WandDraftPreview must render below shell');
      assert.ok(desktopMetrics.docOverflow <= 0);

      if (shotsDir) {
        await page.mouse.move(0, 0);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: path.join(shotsDir, '05-desktop-1280-composers.png')
        });
      }
    });

    await t.test('375px CommentsDrawer compact mode (real runtimeCommentsInputFormClass + commentContainer)', async () => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.evaluate(() => {
        window.__attachments = {};
        window.__draftStates = { comment602: 'saved' };
        window.__setScene('drawer-375');
      });
      await waitFrames(page, 220);
      await page
        .locator('#drawer-active-reply textarea')
        .fill('nice run!! try the hidden jump on stage 4');
      await waitFrames(page, 220);

      const drawerMetrics = await page.evaluate(() => {
        const activeShell = document.querySelector('#drawer-active-reply [data-input-main-row]');
        const textarea = activeShell.querySelector('textarea');
        const postBtn = activeShell.querySelector('[data-action="post"]');
        const toolbar = activeShell.querySelector('[data-input-footer-row]');
        return {
          fontSize: parseFloat(window.getComputedStyle(textarea).fontSize),
          postFontSize: parseFloat(window.getComputedStyle(postBtn).fontSize),
          postHeight: Math.round(postBtn.getBoundingClientRect().height),
          toolbarOverflow: toolbar.scrollWidth - toolbar.clientWidth,
          docOverflow: document.documentElement.scrollWidth - window.innerWidth
        };
      });
      assert.ok(
        drawerMetrics.fontSize >= 16,
        `Drawer mobile textarea font-size must be >= 16px, got ${drawerMetrics.fontSize}px`
      );
      assert.ok(
        drawerMetrics.postFontSize >= 13,
        `Drawer Post font-size must not be crushed by commentContainer (got ${drawerMetrics.postFontSize}px)`
      );
      assert.equal(
        drawerMetrics.postHeight,
        32,
        `Drawer compact Post height should be 32px (--input-submit-h: calc(32 * var(--px))), got ${drawerMetrics.postHeight}px`
      );
      assert.ok(drawerMetrics.toolbarOverflow <= 1);
      assert.ok(drawerMetrics.docOverflow <= 0);

      if (shotsDir) {
        await page.mouse.move(0, 0);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: path.join(shotsDir, '06-mobile-375-comments-drawer.png')
        });
      }
    });
  } finally {
    await browser.close();
  }
});
