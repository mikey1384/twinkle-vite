import React, { Component } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import UpdateRecoveryNotice from '~/components/UpdateRecoveryNotice';
import { clientVersion } from '~/constants/defaultValues';
import { css } from '@emotion/css';
import API_URL from '~/constants/URL';
import {
  describeFailedPreloads,
  getLazyImportFailureUrl,
  isLazyImportLoadError,
  isLazyLoadConnectionError,
  type LazyLoadConnectionError,
  reloadForLazyImportRecovery
} from '~/helpers/lazyImportHelpers';
import {
  describeErrorCause,
  extractLazyAssetPathname,
  isTruncatedScriptError,
  LAZY_CHUNK_UNRECOVERABLE_MARKER,
  readErrorField,
  wasOpenedByLazyImportReload
} from '~/helpers/lazyChunkErrors';
import reportDomMutationEvent from '~/helpers/reportDomMutationEvent';
import { trackEvent } from '~/helpers/analytics';
import { isAnalyticsForegroundActive } from '~/helpers/analyticsActivity';
import { getStoredItem } from '~/helpers/userDataHelpers';
import { Color } from '~/constants/css';
import {
  recordClientTrace,
  reloadPageWithTrace
} from '~/helpers/clientTraceBus';

if (import.meta.env.SSR) {
  import('source-map-support').then(({ install }) => install()).catch(() => {});
}

const token = () => getStoredItem('token');

// Bounded auto-recovery for the third-party-DOM-mutation crash class (see
// installDomMutationGuard.ts). The guard prevents most of these throws at the
// source; this boundary is the backstop for any that still reach React (unknown
// variants / browsers where the prototype patch didn't take). We remount the
// subtree, but cap it on a sliding window so a translator that keeps re-wrapping
// can't drive an infinite remount loop — past the cap we show the error UI.
const RECOVERY_WINDOW_MS = 10000;
const MAX_RECOVERIES_PER_WINDOW = 3;
// Marker that forces the rare cap-exceeded crash through the server's email
// suppression for this otherwise-silenced class. Keep in sync with
// twinkle-api/helpers/errorReporting.ts.
const DOM_MUTATION_UNRECOVERABLE_MARKER = '[dom-mutation-unrecoverable]';
const MAX_CAUSE_STACK_CHARS = 1500;

interface State {
  hasError: boolean;
  lastErrorIsLazyImportLoadError: boolean;
  // a cut-off chunk, or one the connection kept from loading after retries:
  // both need a reload, and neither is an update
  lastErrorDidNotFinishLoading?: boolean;
  recoveryKey: number;
}
export default class ErrorBoundary extends Component<
  {
    children?: React.ReactNode;
    className?: string;
    draggable?: boolean;
    innerRef?: React.RefObject<any> | ((instance: any) => void);
    onDragStart?: (event: React.DragEvent<HTMLDivElement>) => void;
    onDragEnd?: (event: React.DragEvent<HTMLDivElement>) => void;
    userId?: number;
    username?: string;
    componentPath: string;
    style?: React.CSSProperties;
  },
  State
> {
  // Timestamps of recent DOM-mutation recoveries (sliding window). Instance
  // field, not state: it must survive the child remount and never trigger a
  // render. The boundary instance itself persists across recoveries (only its
  // children remount via recoveryKey).
  private recoveryTimestamps: number[] = [];

  constructor(props: any) {
    super(props);
    this.state = {
      hasError: false,
      lastErrorIsLazyImportLoadError: false,
      recoveryKey: 0
    };
  }

  async componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Third-party DOM corruption (translators/extensions/in-app webviews). The
    // app did nothing wrong; recover the subtree instead of emailing an alert,
    // and capture sampled telemetry instead. Bounded so a relentless mutator
    // can't loop forever.
    if (isRecoverableDomMutationError(error)) {
      const now = Date.now();
      this.recoveryTimestamps = this.recoveryTimestamps.filter(
        (timestamp) => now - timestamp < RECOVERY_WINDOW_MS
      );
      const canRecover =
        this.recoveryTimestamps.length < MAX_RECOVERIES_PER_WINDOW;

      reportDomMutationEvent({
        method: 'recover',
        surface: this.props.componentPath,
        componentPath: this.props.componentPath,
        recovered: canRecover
      });

      if (canRecover) {
        this.recoveryTimestamps.push(now);
        this.setState((state) => ({
          hasError: false,
          recoveryKey: state.recoveryKey + 1
        }));
        return;
      }

      // Cap exceeded: the guard didn't catch it AND recovery couldn't keep up,
      // so the user is about to see the error UI. That's a genuine unhandled
      // crash worth an alert — force it past the server-side suppression for
      // this class with the marker.
      if (!isLocalDevelopmentRuntime()) {
        reportError({
          componentPath: this.props.componentPath,
          message: `${DOM_MUTATION_UNRECOVERABLE_MARKER} ${buildErrorMessage(
            error
          )}`,
          info: buildErrorInfo(errorInfo)
        });
      }
      trackBoundaryException('dom_mutation');
      this.setState({
        hasError: true,
        lastErrorIsLazyImportLoadError: false,
        lastErrorDidNotFinishLoading: false
      });
      return;
    }

    const lazyImportLoadError = isLazyImportLoadError(error);
    // A LazyLoadConnectionError only carries words for the member; the
    // browser's own error, which says what went wrong, is its cause.
    const rawCause = isLazyLoadConnectionError(error)
      ? (error as LazyLoadConnectionError).cause
      : (error as Error & { cause?: unknown })?.cause;
    // Only a lazy failure is about a chunk. Safari and Firefox put a
    // sourceURL/fileName on every error, and a render error can have any cause.
    const truncatedChunk =
      isTruncatedScriptError(error) ||
      (isLazyLoadConnectionError(error) && isTruncatedScriptError(rawCause));
    const { causeName, causeMsg } = describeErrorCause(rawCause);
    const chunk = lazyImportLoadError
      ? getFailedChunkPathname(error, rawCause)
      : null;
    // the client traces: which error screen appeared (a member's error screen
    // and its Reload button are part of a reload loop's story)
    recordClientTrace('boundary-error', {
      at: String(this.props.componentPath || '').slice(0, 60),
      msg: String(error?.message || error || '').slice(0, 200),
      ...(lazyImportLoadError ? { lazy: true } : {}),
      ...(truncatedChunk ? { truncated: true } : {}),
      ...(causeName ? { causeName } : {}),
      ...(causeMsg ? { causeMsg } : {}),
      ...(chunk ? { chunk } : {})
    });
    if (!shouldSuppressErrorReport(error)) {
      reportError({
        componentPath: this.props.componentPath,
        message: buildErrorMessage(error),
        info: buildErrorInfo(errorInfo)
      });
    } else if (
      (truncatedChunk || isLazyLoadConnectionError(error)) &&
      !isLocalDevelopmentRuntime() &&
      isBrowserOnline() &&
      wasOpenedByLazyImportReload(window.location.href)
    ) {
      // A chunk normally recovers with one reload. Still failing after it, on
      // a device that is online, means something keeps serving a broken file
      // (a cache or edge): report past the server's lazy-chunk suppression.
      reportError({
        componentPath: this.props.componentPath,
        message: `${LAZY_CHUNK_UNRECOVERABLE_MARKER} ${buildErrorMessage(error, {
          cause: rawCause,
          chunk
        })}`,
        info: buildErrorInfo(errorInfo, describeFailedPreloads())
      });
    }

    trackBoundaryException(
      lazyImportLoadError ? 'stale_bundle' : 'render'
    );
    this.setState({
      hasError: true,
      lastErrorIsLazyImportLoadError: lazyImportLoadError,
      lastErrorDidNotFinishLoading:
        truncatedChunk || isLazyLoadConnectionError(error)
    });
  }

  render() {
    const { children, innerRef, componentPath, ...props } = this.props;
    const {
      hasError,
      lastErrorIsLazyImportLoadError,
      lastErrorDidNotFinishLoading,
      recoveryKey
    } = this.state;
    if (hasError) {
      if (lastErrorDidNotFinishLoading) {
        return (
          <UpdateRecoveryNotice
            buttonLabel="Reload"
            message="Part of the page didn't finish loading. Reload to try again."
            onAction={reloadForLazyImportRecovery}
            title="Didn't Finish Loading"
          />
        );
      }
      if (lastErrorIsLazyImportLoadError) {
        return (
          <UpdateRecoveryNotice
            buttonLabel="Reload to Update"
            message="The app has been updated. Reload to get the newest version."
            onAction={reloadForLazyImportRecovery}
            title="Update Available"
          />
        );
      }
      return (
        <div
          style={{
            width: '100%',
            minHeight: '30%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '3rem 1.5rem',
            ...props.style
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '44rem',
              padding: '2.4rem 2.8rem',
              borderRadius: '16px',
              border: '1px solid var(--ui-border-strong)',
              background: '#fff',
              boxShadow: '0 20px 40px -28px rgba(15, 23, 42, 0.2)',
              color: Color.darkerGray(),
              textAlign: 'center'
            }}
          >
            <p
              style={{
                fontSize: '1.9rem',
                fontWeight: 700,
                marginBottom: '1rem'
              }}
            >
              Uh oh, something went wrong
            </p>
            <div style={{ fontSize: '1.5rem', lineHeight: 1.6 }}>
              Screenshot this page and show it to{' '}
              <UsernameText
                color={Color.logoBlue()}
                user={{
                  username: 'Mikey',
                  id: 5
                }}
              />{' '}
              for a big <b style={{ color: Color.gold() }}>XP</b> bonus!
            </div>
            <div style={{ marginTop: '1.8rem', fontSize: '1.35rem' }}>
              Tap the button below once you’ve captured the screenshot.
            </div>
          </div>
          {componentPath ? (
            <div style={{ marginTop: '0.5rem', fontSize: '1.3rem' }}>
              {componentPath}
            </div>
          ) : null}
          <button
            className={css`
              display: inline-flex;
              align-items: center;
              justify-content: center;
              padding: 1rem 2.4rem;
              border-radius: 999px;
              border: 1px solid ${Color.logoBlue()};
              font-size: 1.45rem;
              font-weight: 600;
              margin-top: 2.4rem;
              background: #fff;
              color: ${Color.logoBlue()};
              cursor: pointer;
              transition:
                transform 0.2s ease,
                box-shadow 0.2s ease;

              @media (hover: hover) and (pointer: fine) {
                &:hover {
                  transform: translateY(-1px);
                  box-shadow: 0 14px 28px -22px rgba(15, 23, 42, 0.25);
                }
              }
              -webkit-tap-highlight-color: transparent;
              touch-action: manipulation;
            `}
            onClick={() =>
              reloadPageWithTrace('error-boundary-button', {
                at: String(componentPath || '').slice(0, 60)
              })
            }
          >
            Reload the page
          </button>
        </div>
      );
    }
    return Object.keys(props).length > 0 ? (
      <div key={recoveryKey} ref={innerRef} style={props.style} {...props}>
        {children}
      </div>
    ) : (
      <React.Fragment key={recoveryKey}>{children}</React.Fragment>
    );
  }
}

function buildErrorMessage(
  error: Error,
  { cause, chunk }: { cause?: unknown; chunk?: string | null } = {}
) {
  const message = error.message || String(error);
  const sections = [
    error.stack ? `Message: ${message}\n\nStack: ${error.stack}` : message
  ];
  if (chunk) sections.push(`Chunk: ${chunk}`);
  const { causeName, causeMsg } = describeErrorCause(cause);
  if (causeName || causeMsg) {
    sections.push(`Cause: ${[causeName, causeMsg].filter(Boolean).join(': ')}`);
    const causeStack = readErrorField(cause, 'stack');
    if (typeof causeStack === 'string' && causeStack.trim()) {
      sections.push(
        `Cause stack: ${causeStack.trim().slice(0, MAX_CAUSE_STACK_CHARS)}`
      );
    }
  }
  return sections.join('\n\n');
}

// The built file behind a failure, from the most to the least specific source.
function getFailedChunkPathname(error: unknown, cause: unknown) {
  const candidates: (() => unknown)[] = [
    () =>
      isLazyLoadConnectionError(error)
        ? (error as LazyLoadConnectionError).chunkUrl
        : null,
    () => getLazyImportFailureUrl(error),
    () => getLazyImportFailureUrl(cause),
    () => readErrorField(cause, 'sourceURL'),
    () => readErrorField(cause, 'fileName'),
    () => readErrorField(error, 'sourceURL'),
    () => readErrorField(error, 'fileName')
  ];
  for (const readCandidate of candidates) {
    try {
      const pathname = extractLazyAssetPathname(readCandidate());
      if (pathname) return pathname;
    } catch {
      // an unreadable cause (see readErrorField): try the next source
    }
  }
  return null;
}

function isBrowserOnline() {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

function isRecoverableDomMutationError(error: Error) {
  // Gate on the SPECIFIC NotFoundError reparenting failure ("not a child of this
  // node"), NOT the generic "Failed to execute 'removeChild'/'insertBefore' on
  // 'Node'" prefix — that prefix also covers unrelated argument TypeErrors (e.g.
  // "parameter 1 is not of type 'Node'"), which are genuine app bugs we must
  // keep reporting instead of silently remounting/suppressing.
  return String(error?.message || '').includes('not a child of this node');
}

function isLocalDevelopmentRuntime() {
  if (import.meta.env.DEV) return true;
  if (typeof window === 'undefined') return false;
  return ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
}

function shouldSuppressErrorReport(error: Error) {
  return isLazyImportLoadError(error) || isLocalDevelopmentRuntime();
}

function buildErrorInfo(errorInfo: React.ErrorInfo, failedFiles = '') {
  const info = [
    failedFiles ? `Failed files: ${failedFiles}` : '',
    getCurrentLocation(),
    getCurrentUserAgent(),
    errorInfo.componentStack
      ? `Component stack:\n${errorInfo.componentStack}`
      : ''
  ].filter(Boolean);

  return info.join('\n\n');
}

function getCurrentLocation() {
  if (typeof window === 'undefined') {
    return '';
  }
  return `URL: ${window.location.href}`;
}

function getCurrentUserAgent() {
  if (typeof navigator === 'undefined') {
    return '';
  }
  return `User agent: ${navigator.userAgent}`;
}

async function reportError({
  componentPath,
  info,
  message
}: {
  componentPath: string;
  info?: string;
  message: string;
}) {
  try {
    const { default: request } = await import('axios');
    const {
      data: { success }
    } = await request.post(
      `${API_URL}/user/error`,
      { componentPath, info, message, clientVersion },
      {
        headers: {
          authorization: token()
        }
      }
    );
    return Promise.resolve(success);
  } catch (error) {
    return console.error(error);
  }
}

// The user is now looking at the error screen. GA gets where it happened and
// the error class only; messages can quote user content.
function trackBoundaryException(
  kind: 'dom_mutation' | 'stale_bundle' | 'render'
) {
  if (!isAnalyticsForegroundActive()) return;
  trackEvent('exception', {
    fatal: true,
    error_kind: kind
  });
}
