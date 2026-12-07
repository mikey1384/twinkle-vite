// Twinkle.app.enterInstance / exitInstance / isInstance host bridge policy &
// state machine (12-06). Kept pure and framework-free so unit tests exercise
// the exact code useHostBridge.ts runs.
//
// Security invariants:
// - Backgrounded / hidden / non-preview / embedded-mount frames can NEVER open
//   an instance.
// - Click / user-gesture gated: requires (1) top `navigator.userActivation.isActive === true`,
//   (2) no other iframe currently holds focus or blurred/activated within the
//   last 5.5s (`otherFrameActive === false`), (3) no trusted host-document
//   pointer/touch/key input within the browser's ~5s transient activation window
//   (fail-closed from app bootstrap in src/main.tsx), (4) no open host modal
//   (`modalOpenCount === 0`) and no active tab-wide instance overlay, and
//   (5) unconditional 5.5s post-exit cooldown after any shown overlay (plus 1s
//   failed-probe backoff on 404). This blocks zero-click on load, host-chrome
//   hijacks, sibling-iframe activation theft, and post-exit loops while still
//   working on 3D WebGL canvases that call preventDefault() on pointerdown.
// - Max nesting depth strictly 1: a child mounted inside an enterInstance
//   overlay immediately resolves { ok: false, reason: 'nested_limit' }.
// - Self-reentry (buildId === currentBuildId) resolves { ok: false, reason: 'not_allowed' }
//   so a build cannot supersede its own Twinkle.world session.
// - params, title, and exitInstance payload are strictly validated, bounded,
//   cycle-safe with O(1) node/byte budgets, and scrubbed of reserved &
//   prototype-pollution keys.
// - Standalone *.lumine.app / custom domains (lite host) hold a single-app
//   session and resolve { ok: false, reason: 'open_on_twinkle' }.

export const INSTANCE_MAX_PARAMS = 16;
export const INSTANCE_MAX_PARAM_KEY_LENGTH = 48;
export const INSTANCE_MAX_PARAM_VALUE_LENGTH = 256;
export const INSTANCE_MAX_QUERY_LENGTH = 1024;
export const INSTANCE_MAX_TITLE_LENGTH = 80;
export const INSTANCE_MAX_PAYLOAD_BYTES = 16 * 1024;
export const INSTANCE_MAX_PAYLOAD_DEPTH = 8;
export const INSTANCE_MAX_PAYLOAD_KEYS = 64;
export const INSTANCE_MAX_PAYLOAD_ARRAY = 128;
export const INSTANCE_MAX_PAYLOAD_STRING = 4096;
export const INSTANCE_MAX_PAYLOAD_NODES = 512;
// Longer than a browser's ~5s transient user activation window so neither a
// host-chrome click (Home card, Mute, Comment, Return pill) nor a child exit
// click can be reused by a parent iframe without a fresh in-frame user gesture.
export const INSTANCE_STALE_ACTIVATION_WINDOW_MS = 5500;
// Short backoff after a rejected/404 host probe so a single click cannot loop
// hundreds of build-ID enumeration requests against GET /build/:id/instance.
export const INSTANCE_FAILED_ATTEMPT_COOLDOWN_MS = 1000;

const INSTANCE_PARAM_KEY_RE = /^[A-Za-z0-9_.-]{1,48}$/;

const RESERVED_INSTANCE_PARAM_KEYS = new Set([
  'buildapitoken',
  'previewrev',
  'previewretry',
  'appmcpsession',
  'twinklebridgeloadid',
  'twinkleinstance',
  'rev',
  'embedded',
  'runtimesource',
  'fromwriter',
  'viewsource',
  'entrysource',
  'notificationid',
  'mounttype',
  'mountid',
  'subjectid',
  'mount',
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'valueof',
  'hasownproperty'
]);

const DANGEROUS_OBJECT_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype'
]);

import {
  getLastHostTrustedInputAt,
  installHostTrustedInputWatcher,
  wasDifferentIframeRecentlyActivated
} from '~/helpers/hostTrustedInput';

export {
  getLastHostTrustedInputAt,
  installHostTrustedInputWatcher,
  wasDifferentIframeRecentlyActivated
};

installHostTrustedInputWatcher();

// Tab-wide mutex & cooldown ensuring at most one BuildInstanceOverlay can be
// pending or mounted across all PreviewPanel instances in the page at any time,
// and that post-exit activation cooldown survives panel remounts.
let activeGlobalInstanceOwner: string | null = null;
let globalInstanceNextAllowedAt = 0;

export function claimGlobalInstanceSlot(ownerKey: string): boolean {
  if (!ownerKey) return false;
  if (
    activeGlobalInstanceOwner !== null &&
    activeGlobalInstanceOwner !== ownerKey
  ) {
    return false;
  }
  activeGlobalInstanceOwner = ownerKey;
  return true;
}

export function releaseGlobalInstanceSlot(ownerKey: string) {
  if (activeGlobalInstanceOwner === ownerKey) {
    activeGlobalInstanceOwner = null;
  }
}

export function isGlobalInstanceActive() {
  return activeGlobalInstanceOwner !== null;
}

export function resetGlobalInstanceCooldownForTests() {
  globalInstanceNextAllowedAt = 0;
}

export type EnterInstanceExitReason = 'exit' | 'back' | 'completed';

export type EnterInstanceFailureReason =
  | 'not_found'
  | 'not_allowed'
  | 'nested_limit'
  | 'open_on_twinkle'
  | 'cancelled';

export type EnterInstanceResult =
  | {
      ok: true;
      returned: true;
      reason: EnterInstanceExitReason;
      payload?: Record<string, unknown>;
    }
  | {
      ok: false;
      reason: EnterInstanceFailureReason;
    };

export type EnterInstanceHostOutcome = EnterInstanceResult & {
  shown?: boolean;
};

export interface EnterInstanceHostRequest {
  buildId: number;
  params: Record<string, string>;
  title: string;
}

export interface EnterInstanceHost {
  enter: (
    request: EnterInstanceHostRequest
  ) => Promise<EnterInstanceHostOutcome>;
}

export function sanitizeInstanceBuildId(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isSafeInteger(raw) && raw > 0 ? raw : null;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!/^[1-9]\d{0,9}$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

export function sanitizeInstanceTitle(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, INSTANCE_MAX_TITLE_LENGTH);
}

export function sanitizeInstanceParams(raw: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return result;
  }
  const entries = Object.keys(raw as Record<string, unknown>);
  let count = 0;
  const queryProbe =
    typeof URLSearchParams === 'function' ? new URLSearchParams() : null;
  let queryLength = 0;
  for (const key of entries) {
    if (count >= INSTANCE_MAX_PARAMS) break;
    if (!INSTANCE_PARAM_KEY_RE.test(key)) continue;
    if (RESERVED_INSTANCE_PARAM_KEYS.has(key.toLowerCase())) continue;
    const rawVal = (raw as Record<string, unknown>)[key];
    if (
      typeof rawVal !== 'string' &&
      typeof rawVal !== 'number' &&
      typeof rawVal !== 'boolean'
    ) {
      continue;
    }
    if (typeof rawVal === 'number' && !Number.isFinite(rawVal)) continue;
    const cleanVal = String(rawVal)
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .slice(0, INSTANCE_MAX_PARAM_VALUE_LENGTH);
    if (queryProbe) {
      queryProbe.set(key, cleanVal);
      if (queryProbe.toString().length > INSTANCE_MAX_QUERY_LENGTH) {
        queryProbe.delete(key);
        continue;
      }
    } else {
      const pieceLen =
        encodeURIComponent(key).length + 1 + encodeURIComponent(cleanVal).length;
      const nextLength = queryLength + (count > 0 ? 1 : 0) + pieceLen;
      if (nextLength > INSTANCE_MAX_QUERY_LENGTH) continue;
      queryLength = nextLength;
    }
    Object.defineProperty(result, key, {
      value: cleanVal,
      enumerable: true,
      writable: true,
      configurable: true
    });
    count += 1;
  }
  return result;
}

interface PayloadBudget {
  nodes: number;
  approxBytes: number;
  aborted: boolean;
}

function sanitizePayloadNode(
  value: unknown,
  depth: number,
  ancestors: Set<object>,
  budget: PayloadBudget
): unknown {
  if (budget.aborted || depth > INSTANCE_MAX_PAYLOAD_DEPTH) return undefined;
  budget.nodes += 1;
  if (budget.nodes > INSTANCE_MAX_PAYLOAD_NODES) {
    budget.aborted = true;
    return undefined;
  }
  if (value === null) {
    budget.approxBytes += 4;
    if (budget.approxBytes > INSTANCE_MAX_PAYLOAD_BYTES) budget.aborted = true;
    return null;
  }
  if (typeof value === 'boolean') {
    budget.approxBytes += value ? 4 : 5;
    if (budget.approxBytes > INSTANCE_MAX_PAYLOAD_BYTES) budget.aborted = true;
    return value;
  }
  if (typeof value === 'number') {
    budget.approxBytes += 12;
    if (budget.approxBytes > INSTANCE_MAX_PAYLOAD_BYTES) budget.aborted = true;
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed =
      value.length > INSTANCE_MAX_PAYLOAD_STRING
        ? value.slice(0, INSTANCE_MAX_PAYLOAD_STRING)
        : value;
    budget.approxBytes += trimmed.length + 2;
    if (budget.approxBytes > INSTANCE_MAX_PAYLOAD_BYTES) {
      budget.aborted = true;
      return undefined;
    }
    return trimmed;
  }
  if (typeof value !== 'object') return undefined;
  const obj = value as object;
  if (ancestors.has(obj)) {
    budget.aborted = true;
    return undefined;
  }
  ancestors.add(obj);
  try {
    if (Array.isArray(value)) {
      const out: unknown[] = [];
      budget.approxBytes += 2;
      const limit = Math.min(value.length, INSTANCE_MAX_PAYLOAD_ARRAY);
      for (let i = 0; i < limit; i += 1) {
        if (budget.aborted) return undefined;
        const next = sanitizePayloadNode(value[i], depth + 1, ancestors, budget);
        if (budget.aborted) return undefined;
        out.push(next === undefined ? null : next);
      }
      return out;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto !== null && proto !== Object.prototype) return undefined;
    const out: Record<string, unknown> = {};
    budget.approxBytes += 2;
    const keys = Object.keys(value as Record<string, unknown>);
    let added = 0;
    for (const key of keys) {
      if (budget.aborted) return undefined;
      if (added >= INSTANCE_MAX_PAYLOAD_KEYS) break;
      if (DANGEROUS_OBJECT_KEYS.has(key)) continue;
      if (key.length > 128) continue;
      budget.approxBytes += key.length + 4;
      if (budget.approxBytes > INSTANCE_MAX_PAYLOAD_BYTES) {
        budget.aborted = true;
        return undefined;
      }
      const child = sanitizePayloadNode(
        (value as Record<string, unknown>)[key],
        depth + 1,
        ancestors,
        budget
      );
      if (budget.aborted) return undefined;
      if (child === undefined) continue;
      Object.defineProperty(out, key, {
        value: child,
        enumerable: true,
        writable: true,
        configurable: true
      });
      added += 1;
    }
    return out;
  } finally {
    ancestors.delete(obj);
  }
}

export function sanitizeInstancePayload(
  raw: unknown
): Record<string, unknown> | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const proto = Object.getPrototypeOf(raw);
  if (proto !== null && proto !== Object.prototype) return undefined;
  const budget: PayloadBudget = { nodes: 0, approxBytes: 0, aborted: false };
  const cleaned = sanitizePayloadNode(raw, 0, new Set(), budget);
  if (
    budget.aborted ||
    !cleaned ||
    typeof cleaned !== 'object' ||
    Array.isArray(cleaned)
  ) {
    return undefined;
  }
  let encoded = '';
  try {
    encoded = JSON.stringify(cleaned);
  } catch {
    return undefined;
  }
  if (!encoded) return undefined;
  const bytes =
    typeof TextEncoder === 'function'
      ? new TextEncoder().encode(encoded).byteLength
      : encoded.length;
  if (bytes > INSTANCE_MAX_PAYLOAD_BYTES) {
    return undefined;
  }
  return JSON.parse(encoded) as Record<string, unknown>;
}

export function appendInstanceParamsToPreviewSrc(
  baseSrc: string,
  params: Record<string, string> | null | undefined
): string {
  const safeParams = sanitizeInstanceParams(params);
  const keys = Object.keys(safeParams);
  if (!baseSrc || keys.length === 0) return baseSrc;
  const isAbsolute = /^[a-z][a-z0-9+.-]*:/i.test(baseSrc);
  try {
    const parsed = new URL(baseSrc, 'https://preview.lumine.app');
    for (const key of keys) {
      if (RESERVED_INSTANCE_PARAM_KEYS.has(key.toLowerCase())) continue;
      parsed.searchParams.set(key, safeParams[key]);
    }
    return isAbsolute
      ? parsed.toString()
      : `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return baseSrc;
  }
}

export function createInstanceGate({
  useGlobalCooldown = true
}: { useGlobalCooldown?: boolean } = {}) {
  let open = false;
  let nextAllowedAt = 0;

  return {
    begin(
      now: number
    ): { allowed: true } | { allowed: false; reason: 'not_allowed' } {
      if (open) {
        return { allowed: false, reason: 'not_allowed' };
      }
      const effectiveNextAllowedAt = useGlobalCooldown
        ? Math.max(nextAllowedAt, globalInstanceNextAllowedAt)
        : nextAllowedAt;
      if (now < effectiveNextAllowedAt) {
        return { allowed: false, reason: 'not_allowed' };
      }
      open = true;
      return { allowed: true };
    },
    end({ shown, now }: { shown: boolean; now: number }) {
      open = false;
      const cooldownMs = shown
        ? INSTANCE_STALE_ACTIVATION_WINDOW_MS
        : INSTANCE_FAILED_ATTEMPT_COOLDOWN_MS;
      const until = now + cooldownMs;
      nextAllowedAt = Math.max(nextAllowedAt, until);
      if (useGlobalCooldown) {
        globalInstanceNextAllowedAt = Math.max(
          globalInstanceNextAllowedAt,
          until
        );
      }
    },
    isOpen() {
      return open;
    }
  };
}

export type InstanceGate = ReturnType<typeof createInstanceGate>;

export async function runEnterInstanceBridgeRequest({
  payload,
  isInstance,
  host,
  currentBuildId,
  agentControlled,
  capture,
  disabled = false,
  hostVisible = true,
  otherFrameActive = false,
  modalOpenCount = 0,
  userActivationActive,
  lastHostInputAt = 0,
  gate,
  instanceHost,
  releasePointerLock,
  now = Date.now
}: {
  payload: any;
  isInstance: boolean;
  host: 'website' | 'lite';
  currentBuildId: number;
  agentControlled: boolean;
  capture: boolean;
  disabled?: boolean;
  hostVisible?: boolean;
  otherFrameActive?: boolean;
  modalOpenCount?: number;
  userActivationActive: boolean;
  lastHostInputAt?: number;
  gate: InstanceGate;
  instanceHost: EnterInstanceHost | null | undefined;
  releasePointerLock?: () => void;
  now?: () => number;
}): Promise<EnterInstanceResult> {
  if (isInstance) {
    return { ok: false, reason: 'nested_limit' };
  }
  if (host === 'lite') {
    return { ok: false, reason: 'open_on_twinkle' };
  }
  if (
    agentControlled ||
    capture ||
    disabled ||
    !hostVisible ||
    otherFrameActive ||
    modalOpenCount > 0 ||
    isGlobalInstanceActive() ||
    !instanceHost
  ) {
    return { ok: false, reason: 'not_allowed' };
  }
  const targetBuildId = sanitizeInstanceBuildId(payload?.buildId);
  if (!targetBuildId) {
    return { ok: false, reason: 'not_found' };
  }
  if (targetBuildId === Number(currentBuildId)) {
    return { ok: false, reason: 'not_allowed' };
  }
  const currentTime = now();
  if (!userActivationActive) {
    return { ok: false, reason: 'not_allowed' };
  }
  // Never trust top-window user activation while any trusted host-document
  // input (Home card, Mute, Comment, scrollbar release, Return pill) is still
  // inside the browser's ~5s transient activation window—do not rely on
  // window.blur/focus heuristics because an iframe can trigger blur via
  // <input autofocus> or input.focus(). Combined with top-level bootstrap
  // tracking (fail-closed Date.now() default), dedicated host gating
  // (!mountContext), and rejecting when another iframe owns focus
  // (otherFrameActive), neither host clicks nor sibling iframes can hijack
  // enterInstance while 3D canvases calling preventDefault() still work.
  if (
    lastHostInputAt > 0 &&
    currentTime - lastHostInputAt < INSTANCE_STALE_ACTIVATION_WINDOW_MS
  ) {
    return { ok: false, reason: 'not_allowed' };
  }
  const begun = gate.begin(currentTime);
  if (!begun.allowed) {
    return { ok: false, reason: begun.reason };
  }
  let shown = false;
  try {
    const result = await instanceHost.enter({
      buildId: targetBuildId,
      params: sanitizeInstanceParams(payload?.params),
      title: sanitizeInstanceTitle(payload?.title)
    });
    shown = result.ok === true || result.shown === true;
    if (result.ok) {
      const safePayload =
        result.payload !== undefined
          ? sanitizeInstancePayload(result.payload)
          : undefined;
      return {
        ok: true,
        returned: true,
        reason: result.reason,
        ...(safePayload !== undefined ? { payload: safePayload } : {})
      };
    }
    return { ok: false, reason: result.reason };
  } catch {
    return { ok: false, reason: 'cancelled' };
  } finally {
    if (shown) {
      try {
        releasePointerLock?.();
      } catch {
        // Best-effort pointer lock release on exit.
      }
    }
    gate.end({ shown, now: now() });
  }
}

export function runExitInstanceBridgeRequest({
  payload,
  isInstance,
  onExitInstance
}: {
  payload: any;
  isInstance: boolean;
  onExitInstance:
    | ((payload?: Record<string, unknown>) => void)
    | null
    | undefined;
}): { ok: true } | { ok: false; reason: 'not_instance' } {
  if (!isInstance || !onExitInstance) {
    return { ok: false, reason: 'not_instance' };
  }
  const safePayload = sanitizeInstancePayload(payload?.payload);
  onExitInstance(safePayload);
  return { ok: true };
}

export function runInstanceEscapeBridgeRequest({
  isInstance,
  modalOpenCount,
  onEscapeInstance
}: {
  isInstance: boolean;
  modalOpenCount: number;
  onEscapeInstance: (() => void) | null | undefined;
}): { ok: true } | { ok: false; reason: 'not_instance' | 'modal_open' } {
  // Note: WHATWG HTML explicitly excludes the Escape key from granting
  // navigator.userActivation.isActive, so Escape forwarding must NOT require
  // userActivationActive (the child can already close itself via exitInstance).
  if (!isInstance || !onEscapeInstance) {
    return { ok: false, reason: 'not_instance' };
  }
  if (modalOpenCount > 0) {
    return { ok: false, reason: 'modal_open' };
  }
  onEscapeInstance();
  return { ok: true };
}
