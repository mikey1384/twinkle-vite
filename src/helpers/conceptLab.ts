export type ConceptLabSourceKind = 'zero_chat' | 'ciel_chat' | 'math_lab';

export interface ConceptLabActionDescriptor {
  id: string;
  label: string;
  description?: string;
}

export interface ConceptLabData {
  id: number;
  presentation?: 'inline' | 'workspace';
  previousLabId?: number;
  sourceKind: ConceptLabSourceKind;
  persona: 'zero' | 'ciel';
  title: string;
  subject: string;
  summary: string;
  html?: string;
  actions: ConceptLabActionDescriptor[];
}

export interface ConceptLabCommandData {
  labId?: number;
  action: string;
  payload: Record<string, unknown>;
  issuedAt: number;
}

export interface ActiveLabContext {
  labId?: number;
  sourceKind: ConceptLabSourceKind;
  title: string;
  subject?: string;
  summary: string;
  state?: Record<string, unknown> | null;
  puzzlePrompt?: string;
}

export const CONCEPT_LAB_MIN_HEIGHT_PX = 220;
export const CONCEPT_LAB_MAX_HEIGHT_PX = 760;
export const CONCEPT_LAB_MAX_STATE_BYTES = 2048;

const htmlCache = new Map<number, string>();
const MAX_CACHED_LABS = 40;

export function getCachedConceptLabHtml(labId: number): string | null {
  return htmlCache.get(labId) ?? null;
}

export function setCachedConceptLabHtml(labId: number, html: string) {
  if (!(labId > 0) || !html) return;
  htmlCache.delete(labId);
  htmlCache.set(labId, html);
  while (htmlCache.size > MAX_CACHED_LABS) {
    const oldest = htmlCache.keys().next().value;
    if (oldest === undefined) break;
    htmlCache.delete(oldest);
  }
}

export function clearConceptLabHtmlCache() {
  htmlCache.clear();
}

function parseSettingsObj(settings: unknown): any {
  if (!settings) return null;
  if (typeof settings === 'string') {
    try {
      return JSON.parse(settings);
    } catch {
      return null;
    }
  }
  return typeof settings === 'object' ? settings : null;
}

export function readWebsiteAgentConceptLab(
  settings: unknown,
  fallbackPersona: 'zero' | 'ciel' = 'zero'
): ConceptLabData | null {
  const parsed = parseSettingsObj(settings);
  const lab = parsed?.websiteAgentConceptLab;
  if (!lab || typeof lab !== 'object') return null;
  const id = Number(lab.id);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const title = String(lab.title || '').trim().slice(0, 120);
  if (!title) return null;
  const rawSource = String(lab.sourceKind || '');
  const sourceKind: ConceptLabSourceKind =
    rawSource === 'ciel_chat' || rawSource === 'math_lab'
      ? rawSource
      : 'zero_chat';
  const actions: ConceptLabActionDescriptor[] = Array.isArray(lab.actions)
    ? lab.actions
        .filter(
          (a: any) =>
            a &&
            typeof a === 'object' &&
            typeof a.id === 'string' &&
            typeof a.label === 'string'
        )
        .slice(0, 12)
        .map((a: any) => ({
          id: a.id.trim().slice(0, 48),
          label: a.label.trim().slice(0, 60),
          ...(typeof a.description === 'string' && a.description.trim()
            ? { description: a.description.trim().slice(0, 140) }
            : {})
        }))
    : [];

  return {
    id,
    sourceKind,
    ...(lab.presentation === 'inline' || lab.presentation === 'workspace'
      ? { presentation: lab.presentation }
      : {}),
    ...(Number.isSafeInteger(lab.previousLabId) &&
    lab.previousLabId > 0 &&
    lab.previousLabId !== id
      ? { previousLabId: lab.previousLabId }
      : {}),
    persona:
      lab.persona === 'ciel' || lab.persona === 'zero'
        ? lab.persona
        : fallbackPersona,
    title,
    subject: String(lab.subject || '').trim().slice(0, 60),
    summary: String(lab.summary || '').trim().slice(0, 280),
    ...(typeof lab.html === 'string' && lab.html.trim()
      ? { html: lab.html }
      : {}),
    actions
  };
}

export function readWebsiteAgentLabCommand(
  settings: unknown
): ConceptLabCommandData | null {
  const parsed = parseSettingsObj(settings);
  const cmd = parsed?.websiteAgentLabCommand;
  if (!cmd || typeof cmd !== 'object') return null;
  const action = String(cmd.action || '').trim();
  if (!/^[a-z0-9][a-z0-9_:-]{0,47}$/i.test(action)) return null;
  const parsedLabId = Number(cmd.labId);
  if (!Number.isSafeInteger(parsedLabId) || parsedLabId <= 0) return null;
  const payload =
    cmd.payload && typeof cmd.payload === 'object' && !Array.isArray(cmd.payload)
      ? cmd.payload
      : {};
  const issuedAt = Number(cmd.issuedAt) || 0;
  return {
    labId: parsedLabId,
    action,
    payload,
    issuedAt
  };
}

export function clampConceptLabHeight(heightPx: unknown): number {
  const n = Math.ceil(Number(heightPx));
  if (!Number.isFinite(n)) return 360;
  return Math.max(
    CONCEPT_LAB_MIN_HEIGHT_PX,
    Math.min(CONCEPT_LAB_MAX_HEIGHT_PX, n)
  );
}

export function generateConceptLabToken(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.getRandomValues === 'function'
  ) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `lab_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

// Both chat and the Build SDK mount this document in an allow-scripts-only
// iframe. Never insert the fragment into the website or the Build document.
export function createConceptLabFrameSource(html: string, probe = false) {
  const outToken = generateConceptLabToken();
  const inToken = generateConceptLabToken();
  return {
    outToken,
    inToken,
    srcDoc: buildSandboxedConceptLabSrcDoc({ html, outToken, inToken, probe })
  };
}

/**
 * Wraps validated Concept Lab HTML with:
 * 1. Strict sandbox CSP (<meta http-equiv="Content-Security-Policy" ...>)
 * 2. Host-owned window.TwinkleLab bridge shim bound to an opaque per-mount token
 * 3. Bounded auto-height ResizeObserver (zero double scrollbars)
 */
export function buildSandboxedConceptLabSrcDoc({
  html,
  token,
  outToken,
  inToken,
  probe = false,
  scriptNonce
}: {
  html: string;
  token?: string;
  outToken?: string;
  inToken?: string;
  probe?: boolean;
  scriptNonce?: string;
}): string {
  // Separate outbound (frame -> host) and inbound (host -> frame) tokens so
  // sending lab_action into the iframe can never reveal OUT_TOKEN to scripts.
  // Use a per-mount cryptographic CSP nonce (NO 'unsafe-inline' / 'unsafe-eval')
  // so dynamically injected inline event handlers or <script> tags cannot run.
  const rawNonce = String(
    scriptNonce ||
      (() => {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
          return crypto.randomUUID().replace(/-/g, '');
        }
        if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
          const bytes = new Uint8Array(16);
          crypto.getRandomValues(bytes);
          return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
        }
        return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
      })()
  ).replace(/[^a-zA-Z0-9_-]/g, '');
  const safeNonce = rawNonce || 'twinklelabnonce';
  const safeOutToken = JSON.stringify(String(outToken || token || ''));
  const safeInToken = JSON.stringify(String(inToken || token || ''));
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'nonce-${safeNonce}'; style-src 'unsafe-inline'; img-src data:;">`;
  const shrinkResetCss = `<style>html,body{height:auto!important;min-height:0!important;}</style>`;
  const bridgeScript = `<script nonce="${safeNonce}">(function(){
  if (document.currentScript && document.currentScript.parentNode) {
    document.currentScript.parentNode.removeChild(document.currentScript);
  }
  try {
    var metaCsp = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
    if (metaCsp && metaCsp.parentNode) metaCsp.parentNode.removeChild(metaCsp);
  } catch (e) {}
  try {
    if (typeof HTMLElement !== 'undefined' && HTMLElement.prototype) {
      Object.defineProperty(HTMLElement.prototype, 'nonce', { get: function() { return ''; }, set: function() {}, configurable: false });
    }
    if (typeof HTMLScriptElement !== 'undefined' && HTMLScriptElement.prototype) {
      Object.defineProperty(HTMLScriptElement.prototype, 'nonce', { get: function() { return ''; }, set: function() {}, configurable: false });
    }
    if (typeof Element !== 'undefined' && Element.prototype) {
      var nativeGetAttr = Element.prototype.getAttribute;
      var nativeGetAttrNS = Element.prototype.getAttributeNS;
      if (typeof nativeGetAttr === 'function') {
        Object.defineProperty(Element.prototype, 'getAttribute', {
          value: function(n) { return String(n || '').toLowerCase() === 'nonce' ? null : nativeGetAttr.call(this, n); },
          writable: false,
          configurable: false
        });
      }
      if (typeof nativeGetAttrNS === 'function') {
        Object.defineProperty(Element.prototype, 'getAttributeNS', {
          value: function(ns, n) { return String(n || '').toLowerCase() === 'nonce' ? null : nativeGetAttrNS.call(this, ns, n); },
          writable: false,
          configurable: false
        });
      }
    }
  } catch (e) {}
  try { Object.freeze(Math); } catch (e) {}
  try {
    ['Number', 'Math', 'parseInt', 'parseFloat', 'Object', 'Array', 'String', 'JSON'].forEach(function(k) {
      try { Object.defineProperty(window, k, { value: window[k], writable: false, configurable: false }); } catch (e) {}
    });
  } catch (e) {}
  try {
    var isHostObj = function(o) {
      if (!o || typeof o !== 'object') return false;
      if (o === window || o === document || o === window.location) return true;
      if (typeof EventTarget !== 'undefined' && o instanceof EventTarget) return true;
      if (typeof Location !== 'undefined' && o instanceof Location) return true;
      return false;
    };
    var nativeKeys = Object.keys;
    var nativeValues = Object.values;
    var nativeEntries = Object.entries;
    Object.defineProperty(Object, 'keys', { value: function(o) { return isHostObj(o) ? [] : nativeKeys(o); }, writable: false, configurable: false });
    Object.defineProperty(Object, 'values', { value: function(o) { return isHostObj(o) ? [] : nativeValues(o); }, writable: false, configurable: false });
    Object.defineProperty(Object, 'entries', { value: function(o) { return isHostObj(o) ? [] : nativeEntries(o); }, writable: false, configurable: false });
  } catch (e) {}
  try {
    if (typeof Event !== 'undefined' && Event.prototype) {
      ['target', 'currentTarget', 'srcElement'].forEach(function(prop) {
        try {
          var desc = Object.getOwnPropertyDescriptor(Event.prototype, prop);
          if (desc && typeof desc.get === 'function') {
            var origGet = desc.get;
            Object.defineProperty(Event.prototype, prop, {
              get: function() {
                var v = origGet.call(this);
                if (v === window || v === document || v === window.location || (typeof Location !== 'undefined' && v instanceof Location)) return null;
                return v;
              },
              enumerable: Boolean(desc.enumerable),
              configurable: false
            });
          }
        } catch (e) {}
      });
    }
  } catch (e) {}
  try { Object.defineProperty(window, 'RTCPeerConnection', { value: undefined, writable: false, configurable: false }); } catch (e) {}
  try { Object.defineProperty(window, 'webkitRTCPeerConnection', { value: undefined, writable: false, configurable: false }); } catch (e) {}
  try { Object.defineProperty(window, 'mozRTCPeerConnection', { value: undefined, writable: false, configurable: false }); } catch (e) {}
  try { Object.defineProperty(window, 'clientInformation', { value: undefined, writable: false, configurable: false }); } catch (e) {}
  try {
    var noopHistory = function() {};
    if (typeof History !== 'undefined' && History.prototype) {
      ['back', 'forward', 'go', 'pushState', 'replaceState'].forEach(function(k) {
        try { Object.defineProperty(History.prototype, k, { value: noopHistory, writable: false, configurable: false }); } catch (e) {}
      });
    }
    try {
      Object.defineProperty(window, 'history', {
        value: Object.freeze({ length: 1, state: null, back: noopHistory, forward: noopHistory, go: noopHistory, pushState: noopHistory, replaceState: noopHistory }),
        writable: false,
        configurable: false
      });
    } catch (e) {}
  } catch (e) {}
  try {
    if (window.navigation && typeof window.navigation.addEventListener === 'function') {
      window.navigation.addEventListener('navigate', function(e) {
        if (e.cancelable) e.preventDefault();
      });
    }
  } catch (e) {}
  var OUT_TOKEN = ${safeOutToken};
  var IN_TOKEN = ${safeInToken};
  var MIN_H = ${CONCEPT_LAB_MIN_HEIGHT_PX};
  var MAX_H = ${CONCEPT_LAB_MAX_HEIGHT_PX};
  var MAX_STATE = ${CONCEPT_LAB_MAX_STATE_BYTES};
  var nativePostMessage = window.parent.postMessage.bind(window.parent);
  var nativeJsonStringify = JSON.stringify;
  var nativeJsonParse = JSON.parse;
  var actionHandlers = [];
  var lastHeight = 0;

  function clampHeight(px) {
    var n = Math.ceil(Number(px) || 0);
    if (!isFinite(n) || n <= 0) return MIN_H;
    return Math.max(MIN_H, Math.min(MAX_H, n));
  }

  function reportHeight(px) {
    var h = clampHeight(px);
    if (Math.abs(h - lastHeight) < 2) return;
    lastHeight = h;
    try {
      nativePostMessage({ source: 'twinkle_concept_lab', token: OUT_TOKEN, type: 'lab_resize', height: h }, '*');
    } catch (e) {}
  }

  function reportState(payload) {
    if (!payload || typeof payload !== 'object') return;
    var summary = String(payload.summary || '').replace(/[\\u0000-\\u001f\\u007f]/g, ' ').trim().slice(0, 280);
    var stateObj = null;
    if (payload.state && typeof payload.state === 'object' && !Array.isArray(payload.state)) {
      try {
        var json = nativeJsonStringify(payload.state);
        if (json && json.length <= MAX_STATE) {
          stateObj = nativeJsonParse(json);
        }
      } catch (e) {}
    }
    try {
      nativePostMessage({ source: 'twinkle_concept_lab', token: OUT_TOKEN, type: 'lab_state', summary: summary, state: stateObj }, '*');
    } catch (e) {}
  }

  function onAction(fn) {
    if (typeof fn === 'function') actionHandlers.push(fn);
  }

  // Surface the first failure to the existing, user-controlled follow-up
  // context. Never send stack traces, page URLs or a separate chat request.
  var failureReported = false;
  function reportFailure(message, line) {
    if (failureReported || typeof message !== 'string' || !message) return;
    failureReported = true;
    if (${probe}) {
      nativePostMessage({ source: 'twinkle_concept_lab', token: OUT_TOKEN, type: 'probe_error', line: line || 0 }, '*');
      return;
    }
    reportState({
      summary: 'The preview encountered an error.',
      state: { runtimeError: message.slice(0, 240) }
    });
  }
  window.addEventListener('error', function(event) {
    reportFailure(event.message || 'Script error', event.lineno - fragmentStart + 1);
  });
  window.addEventListener('unhandledrejection', function(event) {
    var reason = event.reason;
    reportFailure(typeof reason === 'string' ? reason : (reason && reason.message) || 'Rejected promise');
  });

  Object.defineProperty(window, 'TwinkleLab', {
    value: Object.freeze({
      reportState: reportState,
      reportHeight: reportHeight,
      onAction: onAction
    }),
    writable: false,
    configurable: false
  });

  // Tells the host once that someone really used the page.
  function reportTouch(event) {
    if (!event.isTrusted) return;
    window.removeEventListener('pointerdown', reportTouch, true);
    window.removeEventListener('keydown', reportTouch, true);
    try {
      nativePostMessage({ source: 'twinkle_concept_lab', token: OUT_TOKEN, type: 'lab_touched' }, '*');
    } catch (e) {}
  }
  window.addEventListener('pointerdown', reportTouch, true);
  window.addEventListener('keydown', reportTouch, true);

  window.addEventListener('message', function(event) {
    if (event.source !== window.parent) return;
    var data = event && event.data;
    if (!data || data.source !== 'twinkle_concept_lab_host' || data.token !== IN_TOKEN) return;
    if (data.type === 'lab_action' && typeof data.action === 'string') {
      var payload = data.payload && typeof data.payload === 'object' ? data.payload : {};
      actionHandlers.forEach(function(fn) {
        try { fn(data.action, payload); } catch (e) { reportFailure(e && e.message); }
      });
    }
  });

  function contentRoot() {
    return document.getElementById('labRoot') || (document.body && document.body.firstElementChild) || document.body;
  }

  function measure() {
    var el = contentRoot();
    if (!el) return;
    var cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
    var mt = cs ? parseFloat(cs.marginTop) || 0 : 0;
    var mb = cs ? parseFloat(cs.marginBottom) || 0 : 0;
    var h = Math.ceil(el.getBoundingClientRect().height + mt + mb);
    if (h > 0) reportHeight(h + 4);
  }

  window.addEventListener('DOMContentLoaded', function() {
    try {
      document.querySelectorAll('script').forEach(function(s) {
        s.removeAttribute('nonce');
        if (s.parentNode) s.parentNode.removeChild(s);
      });
    } catch (e) {}
    measure();
    var target = contentRoot();
    if (typeof ResizeObserver !== 'undefined' && target) {
      try {
        var ro = new ResizeObserver(function() { measure(); });
        ro.observe(target);
      } catch (e) {}
    }
    setTimeout(measure, 120);
  });
  window.addEventListener('load', measure);
  if (${probe}) {
    function inspect() {
      var root = document.documentElement;
      var hasContent = !!(document.body.innerText.trim() || document.querySelector('canvas,svg,img,input,button,textarea,select') || document.body.offsetHeight);
      nativePostMessage({
        source: 'twinkle_concept_lab', token: OUT_TOKEN, type: 'probe',
        width: window.innerWidth, height: root.scrollHeight,
        overflow: root.scrollWidth > window.innerWidth + 2,
        empty: !hasContent,
        controls: document.querySelectorAll('button,input,a[href],select,textarea,[role="button"]').length
      }, '*');
    }
    window.addEventListener('load', function() { setTimeout(inspect, 60); });
    window.addEventListener('resize', function() { setTimeout(inspect, 40); });
  }
  var fragmentStart = 0;
})();</script>`;

  // Embed the server-canonicalized fragment inside our canonical <head>
  // (nonce CSP + locked bridge at byte 0), stamping the per-mount nonce onto
  // validated top-level <script> tags so dynamically injected handlers/scripts
  // are blocked by the browser CSP engine.
  const inner = String(html || '')
    .trim()
    .replace(
      /<script(\s[^>]*)?>/gi,
      (_match, attrs = '') => `<script nonce="${safeNonce}"${attrs || ''}>`
    );

  const bridge = probe
    ? bridgeScript.replace('var fragmentStart = 0;', `var fragmentStart = ${bridgeScript.split('\n').length};`)
    : bridgeScript;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${cspMeta}${shrinkResetCss}${bridge}</head><body>${inner}</body></html>`;
}
