import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import {
  approvePrimaryBtnClass,
  composerInputClass,
  memberBubbleClass,
  secondaryActionBtnClass
} from '~/components/Build/ProjectChannel/styles';
import * as movieApi from './api';
import type { Movie, MovieCharacter, Shot } from './api';
import { CharacterPicture } from './Characters';
import { inShotClass } from './styles';

export type ProposalStatus = 'pending' | 'withdrawn' | 'approved' | 'returned';

export type ProductionStatus =
  'rendering' | 'checking' | 'awaiting_release' | 'ready' | 'failed';

type ShotCharacter = Pick<MovieCharacter, 'id' | 'name' | 'url'>;

export interface Proposal {
  id: number;
  buildId: number;
  revision: number;
  shotId: number;
  title: string;
  prompt: string;
  characters?: ShotCharacter[];
  status: ProposalStatus;
  createdAt: number;
  // A member's shot: read it or send it back, but it can't be filmed yet.
  filmLocked?: boolean;
  movieTitle?: string;
  // The producer's own movie of this request, once made.
  ownMovieId?: number;
  ownerName?: string;
  productionStatus?: ProductionStatus;
  producerNote?: string;
}

export type ProducerProductionStage =
  'approved' | 'rendering' | 'checking' | 'awaiting_release';

export interface ProducerProductionQuote {
  model: string;
  seconds: number;
  energyUnits: number;
}

export interface ProducerProductionItem {
  stage: ProducerProductionStage;
  proposalId: number;
  buildId: number;
  movieTitle: string;
  revision: number;
  shotId: number;
  title: string;
  prompt: string;
  characters?: ShotCharacter[];
  createdAt: number;
  own?: boolean;
  fundSpendableUnits: number;
  jobId?: number;
  priceUnits?: number;
  expiry?: number;
  previewUrl?: string;
}

export interface ProducerProductionInbox {
  enabled: boolean;
  quote: ProducerProductionQuote | null;
  items: ProducerProductionItem[];
}

const EMPTY_PRODUCTION: ProducerProductionInbox = {
  enabled: false,
  quote: null,
  items: []
};

const PREVIEW_CACHE_TTL_MS = 300000;
const PREVIEW_EXPIRY_BUFFER_MS = 30000;

interface CachedPreview {
  url: string;
  receivedAt: number;
  expiryMs?: number;
}

type ProducerAction =
  | { kind: 'proposal'; id: number; action: 'approve' | 'return' }
  | { kind: 'copy'; id: number }
  | { kind: 'generate'; proposalId: number }
  | { kind: 'job'; jobId: number; action: 'release' | 'discard' };

interface RequestErrorShape {
  code?: string;
  response?: {
    status?: number;
    data?: {
      error?: string;
      code?: string;
    };
  };
}

function asRequestError(err: unknown): RequestErrorShape {
  return typeof err === 'object' && err !== null
    ? (err as RequestErrorShape)
    : {};
}

function getErrorMessage(err: unknown, fallback: string): string {
  const msg = asRequestError(err).response?.data?.error;
  return typeof msg === 'string' && msg.trim() ? msg : fallback;
}

function getErrorStatus(err: unknown): number | undefined {
  const status = asRequestError(err).response?.status;
  return typeof status === 'number' ? status : undefined;
}

function getErrorCode(err: unknown): string | undefined {
  const reqErr = asRequestError(err);
  const code = reqErr.response?.data?.code ?? reqErr.code;
  return typeof code === 'string' && code.trim() ? code : undefined;
}

function isConfirmedClientRejection(status: number | undefined): boolean {
  return (
    typeof status === 'number' &&
    status >= 400 &&
    status < 500 &&
    status !== 408 &&
    status !== 425 &&
    status !== 429
  );
}

function isProductionStatus(value: unknown): value is ProductionStatus {
  return (
    value === 'rendering' ||
    value === 'checking' ||
    value === 'awaiting_release' ||
    value === 'ready' ||
    value === 'failed'
  );
}

function isProposal(value: unknown): value is Proposal {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'number' &&
    typeof v.buildId === 'number' &&
    typeof v.revision === 'number' &&
    typeof v.shotId === 'number' &&
    typeof v.title === 'string' &&
    typeof v.prompt === 'string' &&
    (v.status === 'pending' ||
      v.status === 'withdrawn' ||
      v.status === 'approved' ||
      v.status === 'returned') &&
    typeof v.createdAt === 'number' &&
    (v.productionStatus === undefined ||
      isProductionStatus(v.productionStatus)) &&
    (v.producerNote === undefined ||
      v.producerNote === null ||
      typeof v.producerNote === 'string')
  );
}

function isProductionQuote(value: unknown): value is ProducerProductionQuote {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.model === 'string' &&
    typeof v.seconds === 'number' &&
    Number.isFinite(v.seconds) &&
    typeof v.energyUnits === 'number' &&
    Number.isFinite(v.energyUnits)
  );
}

export function isProductionItem(
  value: unknown
): value is ProducerProductionItem {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    (v.stage === 'approved' ||
      v.stage === 'rendering' ||
      v.stage === 'checking' ||
      v.stage === 'awaiting_release') &&
    typeof v.proposalId === 'number' &&
    typeof v.buildId === 'number' &&
    typeof v.movieTitle === 'string' &&
    typeof v.revision === 'number' &&
    typeof v.shotId === 'number' &&
    typeof v.title === 'string' &&
    typeof v.prompt === 'string' &&
    typeof v.createdAt === 'number' &&
    typeof v.fundSpendableUnits === 'number' &&
    (v.jobId === undefined || typeof v.jobId === 'number') &&
    (v.priceUnits === undefined || typeof v.priceUnits === 'number') &&
    (v.expiry === undefined || typeof v.expiry === 'number') &&
    (v.previewUrl === undefined || typeof v.previewUrl === 'string')
  );
}

// Who is in a member's shot, as the camera will be shown them.
function InThisShot({ characters }: { characters?: ShotCharacter[] }) {
  if (!characters?.length) return null;
  return (
    <div className={inShotClass}>
      {characters.map((c) => (
        <figure key={c.id}>
          <CharacterPicture character={c} />
          <figcaption>{c.name}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function parseProductionInbox(raw: unknown): ProducerProductionInbox {
  if (typeof raw !== 'object' || raw === null) return EMPTY_PRODUCTION;
  const v = raw as Record<string, unknown>;
  return {
    enabled: v.enabled === true,
    quote: isProductionQuote(v.quote) ? v.quote : null,
    items: Array.isArray(v.items) ? v.items.filter(isProductionItem) : []
  };
}

function resolvePreviewUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  return typeof movieApi.resolveMovieMediaUrl === 'function'
    ? movieApi.resolveMovieMediaUrl(url)
    : url;
}

function toTimestampMs(timestamp: number): number {
  return timestamp > 1e12 ? timestamp : timestamp * 1000;
}

function formatDate(timestamp: number): string {
  return new Date(toTimestampMs(timestamp)).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
}

const styles: Record<string, React.CSSProperties> = {
  box: {
    marginTop: '14px',
    marginBottom: '14px',
    padding: '14px 16px',
    background: '#f8fafc',
    border: '1px solid #d7e0ea',
    borderRadius: '12px',
    color: '#1e293b',
    fontSize: '1.45rem',
    lineHeight: 1.5,
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    minWidth: 0,
    maxWidth: '100%'
  },
  sectionDivider: {
    marginTop: '4px',
    paddingTop: '12px',
    borderTop: '1px solid #d7e0ea',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    minWidth: 0
  },
  sectionTitle: {
    margin: 0,
    fontSize: '1.6rem',
    fontWeight: 700,
    color: '#0f172a'
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '10px',
    flexWrap: 'wrap',
    minWidth: 0
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    flexWrap: 'wrap',
    minWidth: 0
  },
  heading: {
    margin: 0,
    fontSize: '1.7rem',
    fontWeight: 700,
    color: '#0f172a'
  },
  cardTitle: {
    fontSize: '1.6rem',
    color: '#0f172a',
    overflowWrap: 'anywhere',
    minWidth: 0
  },
  text: {
    margin: 0,
    fontSize: '1.45rem',
    color: '#334155',
    overflowWrap: 'anywhere'
  },
  meta: {
    fontSize: '1.45rem',
    color: '#475569',
    overflowWrap: 'anywhere',
    minWidth: 0
  },
  prompt: {
    margin: 0,
    fontSize: '1.45rem',
    color: '#1e293b',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere'
  },
  card: {
    padding: '12px 14px',
    background: '#ffffff',
    border: '1px solid #dbe2ea',
    borderRadius: '10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    minWidth: 0,
    maxWidth: '100%'
  },
  detailRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    flexWrap: 'wrap',
    padding: '8px 10px',
    borderRadius: '8px',
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    fontSize: '1.45rem',
    color: '#334155',
    minWidth: 0
  },
  previewVideo: {
    width: '100%',
    maxWidth: '640px',
    aspectRatio: '16 / 9',
    borderRadius: '8px',
    background: '#0b151c',
    display: 'block'
  },
  badgeNeutral: {
    display: 'inline-block',
    padding: '2px 10px',
    borderRadius: '999px',
    fontSize: '1.45rem',
    fontWeight: 600,
    background: '#f1f5f9',
    color: '#334155',
    border: '1px solid #cbd5e1',
    maxWidth: '100%',
    overflowWrap: 'anywhere'
  },
  badgePending: {
    display: 'inline-block',
    padding: '2px 10px',
    borderRadius: '999px',
    fontSize: '1.45rem',
    fontWeight: 600,
    background: '#eff6ff',
    color: '#1d4ed8',
    border: '1px solid #bfdbfe',
    maxWidth: '100%',
    overflowWrap: 'anywhere'
  },
  badgeApproved: {
    display: 'inline-block',
    padding: '2px 10px',
    borderRadius: '999px',
    fontSize: '1.45rem',
    fontWeight: 600,
    background: '#eef2ff',
    color: '#3730a3',
    border: '1px solid #c7d2fe',
    maxWidth: '100%',
    overflowWrap: 'anywhere'
  },
  badgeReady: {
    display: 'inline-block',
    padding: '2px 10px',
    borderRadius: '999px',
    fontSize: '1.45rem',
    fontWeight: 600,
    background: '#ecfdf5',
    color: '#065f46',
    border: '1px solid #a7f3d0',
    maxWidth: '100%',
    overflowWrap: 'anywhere'
  },
  badgeReturned: {
    display: 'inline-block',
    padding: '2px 10px',
    borderRadius: '999px',
    fontSize: '1.45rem',
    fontWeight: 600,
    background: '#fff7ed',
    color: '#9a3412',
    border: '1px solid #fed7aa',
    maxWidth: '100%',
    overflowWrap: 'anywhere'
  },
  button: {
    padding: '8px 14px',
    minHeight: '40px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    background: '#ffffff',
    color: '#1e293b',
    fontSize: '1.45rem',
    fontWeight: 600,
    cursor: 'pointer',
    maxWidth: '100%',
    whiteSpace: 'normal',
    textAlign: 'center'
  },
  primaryButton: {
    padding: '8px 14px',
    minHeight: '40px',
    borderRadius: '8px',
    border: '1px solid #1d6fd6',
    background: '#1d6fd6',
    color: '#ffffff',
    fontSize: '1.45rem',
    fontWeight: 600,
    cursor: 'pointer',
    maxWidth: '100%',
    whiteSpace: 'normal',
    textAlign: 'center'
  },
  disabledButton: {
    opacity: 0.55,
    cursor: 'not-allowed'
  },
  alert: {
    margin: 0,
    padding: '10px 12px',
    borderRadius: '8px',
    background: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#991b1b',
    fontSize: '1.45rem',
    overflowWrap: 'anywhere'
  },
  notice: {
    margin: 0,
    padding: '10px 12px',
    borderRadius: '8px',
    background: '#eff6ff',
    border: '1px solid #bfdbfe',
    color: '#1e3a8a',
    fontSize: '1.45rem',
    overflowWrap: 'anywhere'
  },
  noteInput: {
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
    padding: '8px 10px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    background: '#ffffff',
    color: '#1e293b',
    fontSize: '1.45rem',
    lineHeight: 1.4,
    boxSizing: 'border-box'
  },
  producerNote: {
    margin: 0,
    padding: '10px 12px',
    borderRadius: '8px',
    background: '#fff7ed',
    border: '1px solid #fed7aa',
    color: '#7c2d12',
    fontSize: '1.45rem',
    lineHeight: 1.45,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere'
  }
};

function buttonStyle(
  primary: boolean,
  isDisabled: boolean
): React.CSSProperties {
  const base = primary ? styles.primaryButton : styles.button;
  return isDisabled ? { ...base, ...styles.disabledButton } : base;
}

function statusBadge(
  status: ProposalStatus | undefined,
  productionStatus?: ProductionStatus
): {
  label: string;
  style: React.CSSProperties;
} {
  if (status === 'pending') {
    return { label: 'Waiting for producer', style: styles.badgePending };
  }
  if (status === 'approved') {
    if (productionStatus === 'rendering') {
      return { label: 'Rendering', style: styles.badgePending };
    }
    if (productionStatus === 'checking') {
      return { label: 'Checking safety', style: styles.badgePending };
    }
    if (productionStatus === 'awaiting_release') {
      return { label: 'Producer preview', style: styles.badgeApproved };
    }
    if (productionStatus === 'ready') {
      return { label: 'Take released', style: styles.badgeReady };
    }
    if (productionStatus === 'failed') {
      return { label: 'Take not released', style: styles.badgeReturned };
    }
    return { label: 'Creative sign-off', style: styles.badgeApproved };
  }
  if (status === 'returned') {
    return { label: 'Needs changes', style: styles.badgeReturned };
  }
  if (status === 'withdrawn') {
    return { label: 'Withdrawn', style: styles.badgeNeutral };
  }
  return { label: 'Not sent', style: styles.badgeNeutral };
}

// What waits for the viewer, at the top of Movies: `children` are their own new
// takes, then the shots a producer is asked to film. Nothing waiting, no panel.
export function ProducerInbox({
  userId,
  refreshKey = 0,
  children
}: {
  userId: number;
  refreshKey?: number;
  children?: React.ReactNode;
}) {
  const request = movieApi.useMovieRequest();
  const navigate = useNavigate();
  // A copy whose words didn't save yet: pressing again fills it, not another.
  const copies = useRef(new Map<number, Movie>());
  const requestRef = useRef(request);
  requestRef.current = request;

  const [isProducer, setIsProducer] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [items, setItems] = useState<Proposal[]>([]);
  const [production, setProduction] =
    useState<ProducerProductionInbox>(EMPTY_PRODUCTION);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState<ProducerAction | null>(null);
  const [returnNotes, setReturnNotes] = useState<Record<number, string>>({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [openId, setOpenId] = useState(0);
  const { key, search } = useLocation();
  const rawId = new URLSearchParams(search).get('proposal');
  const proposalId =
    rawId && /^[1-9]\d*$/.test(rawId) && Number.isSafeInteger(Number(rawId))
      ? Number(rawId)
      : 0;
  const requested = useRef(0);
  const linkedRow = useRef<HTMLDivElement>(null);
  const [scrollId, setScrollId] = useState(0);

  useEffect(() => {
    if (!scrollId || scrollId !== openId) return;
    const frame = requestAnimationFrame(() => {
      linkedRow.current?.scrollIntoView({ block: 'center' });
      setScrollId(0);
    });
    return () => cancelAnimationFrame(frame);
  }, [scrollId, openId]);

  const epochRef = useRef(0);
  const loadSeqRef = useRef(0);
  const actionSeqRef = useRef(0);
  const actingRef = useRef<ProducerAction | null>(null);
  actingRef.current = acting;
  const productionItemsRef = useRef<ProducerProductionItem[]>([]);
  productionItemsRef.current = production.items;
  const previewCacheRef = useRef(new Map<number, CachedPreview>());
  const previewRetryRef = useRef(new Set<number>());

  const stabilizeProductionItems = useCallback(
    (nextProduction: ProducerProductionInbox): ProducerProductionInbox => {
      const now = Date.now();
      const activeJobIds = new Set<number>();
      const stabilizedItems = nextProduction.items.map((item) => {
        if (
          item.stage !== 'awaiting_release' ||
          typeof item.jobId !== 'number'
        ) {
          return item;
        }
        activeJobIds.add(item.jobId);
        const resolved = resolvePreviewUrl(item.previewUrl);
        if (!resolved) return { ...item, previewUrl: undefined };

        const cached = previewCacheRef.current.get(item.jobId);
        const cachedFresh =
          cached &&
          now >= cached.receivedAt &&
          now - cached.receivedAt < PREVIEW_CACHE_TTL_MS &&
          (!cached.expiryMs ||
            now < cached.expiryMs - PREVIEW_EXPIRY_BUFFER_MS);
        if (cachedFresh) {
          return { ...item, previewUrl: cached.url };
        }

        const expiryMs =
          typeof item.expiry === 'number'
            ? toTimestampMs(item.expiry)
            : undefined;
        previewCacheRef.current.set(item.jobId, {
          url: resolved,
          receivedAt: now,
          expiryMs
        });
        return { ...item, previewUrl: resolved };
      });

      for (const jobId of Array.from(previewCacheRef.current.keys())) {
        if (!activeJobIds.has(jobId)) {
          previewCacheRef.current.delete(jobId);
        }
      }

      return { ...nextProduction, items: stabilizedItems };
    },
    []
  );

  const loadInbox = useCallback(
    async (options?: { preserveError?: boolean; quiet?: boolean }) => {
      const epoch = epochRef.current;
      const seq = ++loadSeqRef.current;
      if (!options?.quiet) {
        setLoading(true);
      }
      if (!options?.preserveError) {
        setError('');
      }
      try {
        const path = proposalId
          ? '/producer/inbox?proposal=' + proposalId
          : '/producer/inbox';
        const res = (await requestRef.current(userId, path)) as {
          producer?: unknown;
          items?: unknown;
          production?: unknown;
        };
        if (epoch !== epochRef.current || seq !== loadSeqRef.current) return;
        if (res?.producer !== true) {
          previewCacheRef.current.clear();
          productionItemsRef.current = [];
          setIsProducer(false);
          setLoadFailed(false);
          setItems([]);
          setReturnNotes({});
          setProduction(EMPTY_PRODUCTION);
          setError('');
          setNotice('');
          return;
        }
        const pending = Array.isArray(res.items)
          ? res.items.filter(
              (entry): entry is Proposal =>
                isProposal(entry) && entry.status === 'pending'
            )
          : [];
        const parsed = parseProductionInbox(res.production);
        const nextProduction = stabilizeProductionItems({
          ...parsed,
          items: parsed.items.filter((item) => !item.own)
        });
        if (options?.quiet) {
          const prevStages = new Map<number, ProducerProductionStage>(
            productionItemsRef.current.map((entry) => [
              entry.proposalId,
              entry.stage
            ])
          );
          const stageChanged = nextProduction.items.some((entry) => {
            const prevStage = prevStages.get(entry.proposalId);
            return prevStage !== undefined && prevStage !== entry.stage;
          });
          if (stageChanged) {
            setNotice('');
          }
        }
        productionItemsRef.current = nextProduction.items;
        setIsProducer(true);
        setLoadFailed(false);
        setItems(pending);
        const pendingIds = new Set(pending.map((entry) => entry.id));
        // Consume the link once per navigation, after the authorized inbox
        // arrives. Polling and Refresh must respect a subsequent manual close.
        const target = requested.current;
        if (target) {
          requested.current = 0;
          if (pendingIds.has(target)) {
            setOpenId(target);
            setScrollId(target);
          } else {
            setNotice('This shot is no longer waiting for review.');
          }
        }
        setReturnNotes((prev) => {
          const keys = Object.keys(prev);
          if (keys.length === 0) return prev;
          let changed = false;
          const next: Record<number, string> = {};
          for (const key of keys) {
            const id = Number(key);
            if (pendingIds.has(id)) {
              next[id] = prev[id];
            } else {
              changed = true;
            }
          }
          return changed ? next : prev;
        });
        setProduction(nextProduction);
      } catch (err: unknown) {
        if (epoch !== epochRef.current || seq !== loadSeqRef.current) return;
        const status = getErrorStatus(err);
        if (
          status === 401 ||
          status === 403 ||
          status === 404 ||
          asRequestError(err).code === 'account_changed'
        ) {
          previewCacheRef.current.clear();
          productionItemsRef.current = [];
          setIsProducer(false);
          setLoadFailed(false);
          setItems([]);
          setReturnNotes({});
          setProduction(EMPTY_PRODUCTION);
          setError('');
          setNotice('');
          return;
        }
        if (!options?.quiet) {
          setLoadFailed(!isConfirmedClientRejection(status));
          setError(
            getErrorMessage(
              err,
              'Couldn’t refresh the producer review inbox. Click Refresh to try again.'
            )
          );
        }
      } finally {
        if (epoch === epochRef.current && seq === loadSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [userId, stabilizeProductionItems, proposalId]
  );

  useEffect(() => {
    epochRef.current += 1;
    loadSeqRef.current += 1;
    actionSeqRef.current += 1;
    previewCacheRef.current.clear();
    previewRetryRef.current.clear();
    copies.current.clear();
    productionItemsRef.current = [];
    setIsProducer(false);
    setLoadFailed(false);
    setItems([]);
    setReturnNotes({});
    setProduction(EMPTY_PRODUCTION);
    setActing(null);
    setError('');
    setNotice('');
    // Leaving the page ends its requests' say: a late answer must not navigate.
    return () => {
      epochRef.current += 1;
    };
  }, [userId]);

  useEffect(() => {
    requested.current = proposalId;
    setOpenId(0);
    setScrollId(0);
    setNotice('');
  }, [key, proposalId, userId]);

  useEffect(() => {
    void loadInbox();
  }, [key, loadInbox, refreshKey]);

  const hasActiveProduction = production.items.some(
    (item) => item.stage === 'rendering' || item.stage === 'checking'
  );

  useEffect(() => {
    if (!isProducer || !hasActiveProduction || acting !== null) return;
    let timer: number | undefined;
    let active = true;

    const schedule = () => {
      if (!active || document.hidden) return;
      timer = window.setTimeout(() => {
        if (!active || document.hidden) return;
        void loadInbox({ preserveError: true, quiet: true }).finally(() => {
          if (active && !document.hidden) {
            schedule();
          }
        });
      }, 5000);
    };

    const onVisibilityChange = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
      if (!active || document.hidden) return;
      void loadInbox({ preserveError: true, quiet: true }).finally(() => {
        if (active && !document.hidden) {
          schedule();
        }
      });
    };

    schedule();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isProducer, hasActiveProduction, acting, loadInbox]);

  if (!isProducer) {
    if (!loadFailed && !children) return null;
    return (
      <ReadyPanel>
        {children}
        {loadFailed && (
          <div className="row">
            <div role="status">Couldn’t check for shot requests.</div>
            <button
              type="button"
              className={secondaryActionBtnClass}
              disabled={loading}
              onClick={() => void loadInbox()}
            >
              {loading ? 'Trying…' : 'Try again'}
            </button>
          </div>
        )}
      </ReadyPanel>
    );
  }

  const busy = loading || acting !== null;
  const hasProductionSection = production.items.length > 0;

  async function decide(item: Proposal, action: 'approve' | 'return') {
    if (busy) return;
    const epoch = epochRef.current;
    const actionSeq = ++actionSeqRef.current;
    const note = action === 'return' ? (returnNotes[item.id] ?? '').trim() : '';
    setActing({ kind: 'proposal', id: item.id, action });
    setError('');
    setNotice('');
    let shouldReload = false;
    let shouldQuietReload = false;
    try {
      const payload =
        action === 'return'
          ? { action: 'return', ...(note ? { note } : {}) }
          : { action, revision: item.revision };
      const res = (await requestRef.current(
        userId,
        `/${item.buildId}/proposals/${item.id}`,
        'post',
        payload
      )) as { item?: unknown };
      if (epoch !== epochRef.current || actionSeq !== actionSeqRef.current)
        return;
      const updated = isProposal(res?.item) ? res.item : null;
      if (!updated) {
        shouldReload = true;
        return;
      }
      loadSeqRef.current += 1;
      setLoading(false);
      setItems((prev) =>
        updated.status === 'pending'
          ? prev.map((entry) => (entry.id === updated.id ? updated : entry))
          : prev.filter((entry) => entry.id !== updated.id)
      );
      if (updated.status !== 'pending') {
        setReturnNotes((prev) => {
          if (!(updated.id in prev)) return prev;
          const next = { ...prev };
          delete next[updated.id];
          return next;
        });
      }
      if (updated.status === 'approved') {
        setNotice(
          `Creative sign-off saved for “${item.title}” (v${item.revision}). No video was generated and no Battery was reserved.`
        );
        shouldQuietReload = true;
      } else if (updated.status === 'returned') {
        setNotice(
          `Returned “${item.title}” (v${item.revision}) to the director.`
        );
      } else {
        setNotice(`Updated “${item.title}”.`);
      }
    } catch (err: unknown) {
      if (epoch !== epochRef.current || actionSeq !== actionSeqRef.current)
        return;
      const status = getErrorStatus(err);
      if (status === 404 || status === 409) {
        setError(
          getErrorMessage(
            err,
            'This shot idea is no longer waiting for review. Refreshing your inbox.'
          )
        );
        shouldReload = true;
      } else {
        setError(
          getErrorMessage(
            err,
            'Couldn’t save your decision. Click Refresh or try again.'
          )
        );
      }
    } finally {
      if (epoch === epochRef.current && actionSeq === actionSeqRef.current) {
        setActing(null);
      }
    }
    if (shouldReload && epoch === epochRef.current) {
      void loadInbox({ preserveError: true });
    } else if (shouldQuietReload && epoch === epochRef.current) {
      void loadInbox({ preserveError: true, quiet: true });
    }
  }

  // The member's movie stays as it is: this makes the producer's own movie with
  // the same scene, and filming there starts with its own press and price.
  async function filmAsMine(item: Proposal) {
    // The ref answers a second tap before the button has had time to turn off.
    if (busy || actingRef.current) return;
    const epoch = epochRef.current;
    const here = () => epoch === epochRef.current;
    const action: ProducerAction = { kind: 'copy', id: item.id };
    actingRef.current = action;
    setActing(action);
    setError('');
    setNotice('');
    try {
      // The server makes it in one step: the same movie on every press, with
      // the member as its Director.
      const made = await requestRef
        .current(userId, `/producer/proposals/${item.id}/film`, 'post', {})
        .catch((err: unknown) => {
          // An older server doesn't know this address, and says so without a
          // reason of its own.
          if (getErrorStatus(err) === 404 && !getErrorMessage(err, ''))
            return undefined;
          throw err;
        });
      if (!here()) return;
      if (made) {
        navigate(`/build/movies/${made.movie.buildId}`);
        return;
      }
      let mine = copies.current.get(item.id);
      if (mine) {
        // The last try may have saved after all, or the copy may be gone.
        const id = mine.buildId;
        mine = await requestRef
          .current(userId, `/${id}`)
          .then((r: any) => r.movie as Movie)
          .catch((err: unknown) => {
            if ([403, 404].includes(getErrorStatus(err) || 0)) return undefined;
            throw err;
          });
        if (!here()) return;
      }
      if (!mine) {
        const credit = item.ownerName ? ` (idea by ${item.ownerName})` : '';
        const name = Array.from(item.movieTitle?.trim() || item.title);
        while (name.join('').length + credit.length > 100) name.pop();
        const created = (await requestRef.current(userId, '', 'post', {
          title: name.join('').trim() + credit
        })) as { movie: Movie };
        mine = created.movie;
        // Having left, still finish the save: no empty movie stays behind.
        if (here()) copies.current.set(item.id, mine);
      }
      if (!mine.shots.length) {
        await requestRef.current(userId, `/${mine.buildId}`, 'put', {
          revision: mine.revision,
          shots: [
            {
              title: item.title,
              prompt: item.prompt,
              seconds: 5,
              assetId: null
            }
          ]
        });
      }
      if (here()) navigate(`/build/movies/${mine.buildId}`);
    } catch (err: unknown) {
      if (here())
        setError(
          getErrorMessage(err, 'Couldn’t make your copy. Please try again.')
        );
    } finally {
      if (here()) setActing(null);
    }
  }

  async function generateTake(item: ProducerProductionItem) {
    if (
      busy ||
      !production.enabled ||
      !production.quote ||
      item.fundSpendableUnits < production.quote.energyUnits
    ) {
      return;
    }
    const quotedUnits = production.quote.energyUnits;
    const epoch = epochRef.current;
    const actionSeq = ++actionSeqRef.current;
    setActing({ kind: 'generate', proposalId: item.proposalId });
    setError('');
    setNotice('');
    let shouldReload = false;
    try {
      await requestRef.current(
        userId,
        `/${item.buildId}/proposals/${item.proposalId}/generate`,
        'post',
        { quotedUnits }
      );
      if (epoch !== epochRef.current || actionSeq !== actionSeqRef.current)
        return;
      setNotice(
        `Started rendering “${item.title}” (${quotedUnits.toLocaleString()} Energy reserved from the movie fund).`
      );
      shouldReload = true;
    } catch (err: unknown) {
      if (epoch !== epochRef.current || actionSeq !== actionSeqRef.current)
        return;
      const code = getErrorCode(err);
      const status = getErrorStatus(err);
      if (code === 'movie_quote_changed') {
        setError(
          getErrorMessage(
            err,
            'The render quote changed. Refreshing your inbox with the latest Energy price.'
          )
        );
        shouldReload = true;
      } else if (code === 'movie_fund_shortfall') {
        setError(
          getErrorMessage(
            err,
            'The movie production fund does not have enough Energy for this take.'
          )
        );
        shouldReload = true;
      } else if (
        code === 'movie_revision_conflict' ||
        status === 409 ||
        status === 404
      ) {
        setError(
          getErrorMessage(
            err,
            'This shot or cut changed before rendering started. Refreshing your inbox.'
          )
        );
        shouldReload = true;
      } else {
        setError(
          getErrorMessage(
            err,
            'Couldn’t start rendering this take. Click Refresh or try again.'
          )
        );
      }
    } finally {
      if (epoch === epochRef.current && actionSeq === actionSeqRef.current) {
        setActing(null);
      }
    }
    if (shouldReload && epoch === epochRef.current) {
      void loadInbox({ preserveError: true });
    }
  }

  async function decideJob(
    item: ProducerProductionItem,
    action: 'release' | 'discard'
  ) {
    if (busy || typeof item.jobId !== 'number') return;
    const jobId = item.jobId;
    const epoch = epochRef.current;
    const actionSeq = ++actionSeqRef.current;
    setActing({ kind: 'job', jobId, action });
    setError('');
    setNotice('');
    let shouldReload = false;
    try {
      await requestRef.current(
        userId,
        `/producer/jobs/${jobId}/decide`,
        'post',
        { action }
      );
      if (epoch !== epochRef.current || actionSeq !== actionSeqRef.current)
        return;
      previewCacheRef.current.delete(jobId);
      if (action === 'release') {
        setNotice(
          `Released “${item.title}” to the director. It is now available in Takes.`
        );
      } else {
        setNotice(
          `Discarded take for “${item.title}” and refunded reserved Energy to the movie fund.`
        );
      }
      shouldReload = true;
    } catch (err: unknown) {
      if (epoch !== epochRef.current || actionSeq !== actionSeqRef.current)
        return;
      const status = getErrorStatus(err);
      if (status === 404 || status === 409) {
        setError(
          getErrorMessage(
            err,
            'This take is no longer awaiting a decision. Refreshing your inbox.'
          )
        );
        shouldReload = true;
      } else {
        setError(
          getErrorMessage(
            err,
            'Couldn’t save your decision for this take. Click Refresh or try again.'
          )
        );
      }
    } finally {
      if (epoch === epochRef.current && actionSeq === actionSeqRef.current) {
        setActing(null);
      }
    }
    if (shouldReload && epoch === epochRef.current) {
      void loadInbox({ preserveError: true });
    }
  }

  if (!children && !items.length && !hasProductionSection && !error && !notice)
    return null;

  return (
    <ReadyPanel
      action={
        <button
          type="button"
          className={secondaryActionBtnClass}
          disabled={busy}
          onClick={() => {
            previewRetryRef.current.clear();
            setNotice('');
            void loadInbox();
          }}
        >
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      }
    >
      {children}
      {error && (
        <p role="alert" style={styles.alert}>
          {error}
        </p>
      )}
      {notice && (
        <p role="status" style={styles.notice}>
          {notice}
        </p>
      )}
      {items.map((item) => {
        const open = openId === item.id;
        const acts = (action: 'approve' | 'return') =>
          acting?.kind === 'proposal' &&
          acting.id === item.id &&
          acting.action === action;
        const who = item.ownerName || 'A teammate';
        return (
          <React.Fragment key={item.id}>
            <div className="row" ref={scrollId === item.id ? linkedRow : null}>
              <div>
                <b>{item.title}</b>
                <span>
                  {who} wants to make this shot
                  {item.movieTitle ? ` · ${item.movieTitle}` : ''}
                </span>
              </div>
              <button
                type="button"
                className={secondaryActionBtnClass}
                aria-expanded={open}
                onClick={() => {
                  requested.current = 0;
                  setScrollId(0);
                  setOpenId(open ? 0 : item.id);
                }}
              >
                {open ? 'Close' : 'Look'}
              </button>
            </div>
            {open && (
              <div className="ask">
                <p className={memberBubbleClass}>{item.prompt}</p>
                <InThisShot characters={item.characters} />
                <input
                  type="text"
                  maxLength={400}
                  className={composerInputClass}
                  aria-label={`Note for ${who}`}
                  placeholder="Want a change? Say what."
                  value={returnNotes[item.id] ?? ''}
                  disabled={busy}
                  onChange={(e) => {
                    const value = e.target.value;
                    setReturnNotes((prev) => ({ ...prev, [item.id]: value }));
                  }}
                />
                <div>
                  {item.filmLocked ? (
                    <button
                      type="button"
                      className={approvePrimaryBtnClass}
                      disabled={busy}
                      onClick={() => void filmAsMine(item)}
                    >
                      {acting?.kind === 'copy' && acting.id === item.id
                        ? 'Opening…'
                        : item.ownMovieId
                          ? 'Open my video of it'
                          : 'Film it as my own video'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={approvePrimaryBtnClass}
                      disabled={busy}
                      onClick={() => void decide(item, 'approve')}
                    >
                      {acts('approve') ? 'Approving…' : 'Approve'}
                    </button>
                  )}
                  <button
                    type="button"
                    className={secondaryActionBtnClass}
                    disabled={busy}
                    onClick={() => void decide(item, 'return')}
                  >
                    {acts('return') ? 'Sending back…' : 'Send it back'}
                  </button>
                </div>
                {item.filmLocked && (
                  <small>
                    {item.ownMovieId
                      ? 'You already have a private copy of this one.'
                      : 'Your own video is a private copy, filmed with your Battery.'}
                    {item.ownerName ? ` ${item.ownerName}’s` : ' Their'} request
                    stays here until you answer it.
                  </small>
                )}
              </div>
            )}
          </React.Fragment>
        );
      })}
      {hasProductionSection && (
        <div style={styles.sectionDivider}>
          <h3 style={styles.sectionTitle}>Production queue</h3>
          {production.items.map((item) => {
            const movieLabel = item.movieTitle.trim()
              ? item.movieTitle
              : `Movie #${item.buildId}`;
            const itemKey =
              typeof item.jobId === 'number'
                ? `job-${item.jobId}`
                : `proposal-${item.proposalId}`;
            const generating =
              acting?.kind === 'generate' &&
              acting.proposalId === item.proposalId;
            const releasing =
              acting?.kind === 'job' &&
              acting.jobId === item.jobId &&
              acting.action === 'release';
            const discarding =
              acting?.kind === 'job' &&
              acting.jobId === item.jobId &&
              acting.action === 'discard';

            if (item.stage === 'approved') {
              const quote = production.quote;
              const shortfall = quote
                ? Math.max(0, quote.energyUnits - item.fundSpendableUnits)
                : 0;
              const canGenerate =
                production.enabled && quote !== null && shortfall === 0;
              return (
                <article key={itemKey} style={styles.card}>
                  <div style={styles.row}>
                    <div style={styles.actions}>
                      <strong style={styles.cardTitle}>{item.title}</strong>
                      <span style={styles.badgeApproved}>
                        Ready to generate
                      </span>
                    </div>
                    <span style={styles.meta}>
                      {movieLabel} · v{item.revision} · Shot #{item.shotId} ·{' '}
                      {formatDate(item.createdAt)}
                    </span>
                  </div>
                  <p style={styles.prompt}>{item.prompt}</p>
                  <InThisShot characters={item.characters} />
                  <div style={styles.detailRow}>
                    {quote && (
                      <span>
                        Kling 4.5 · {quote.seconds}s · 1080p audio ·{' '}
                        {quote.energyUnits.toLocaleString()} Energy
                      </span>
                    )}
                    <span>
                      Fund available: {item.fundSpendableUnits.toLocaleString()}{' '}
                      Energy
                    </span>
                  </div>
                  <div style={styles.actions}>
                    {production.enabled && quote ? (
                      canGenerate ? (
                        <button
                          type="button"
                          disabled={busy}
                          style={buttonStyle(true, busy)}
                          onClick={() => void generateTake(item)}
                        >
                          {generating
                            ? 'Starting…'
                            : `Generate take (${quote.energyUnits.toLocaleString()} Energy)`}
                        </button>
                      ) : (
                        <>
                          <span style={styles.badgeReturned}>
                            Fund needs {shortfall.toLocaleString()} more Energy
                          </span>
                          <button
                            type="button"
                            disabled
                            style={buttonStyle(true, true)}
                          >
                            Generate take ({quote.energyUnits.toLocaleString()}{' '}
                            Energy)
                          </button>
                        </>
                      )
                    ) : (
                      <span style={styles.badgeNeutral}>Generation paused</span>
                    )}
                  </div>
                </article>
              );
            }

            if (item.stage === 'rendering' || item.stage === 'checking') {
              return (
                <article key={itemKey} style={styles.card}>
                  <div style={styles.row}>
                    <div style={styles.actions}>
                      <strong style={styles.cardTitle}>{item.title}</strong>
                      <span style={styles.badgePending}>
                        {item.stage === 'rendering'
                          ? 'Rendering with Kling 4.5…'
                          : 'Checking video & audio safety…'}
                      </span>
                    </div>
                    <span style={styles.meta}>
                      {movieLabel} · v{item.revision} · Shot #{item.shotId} ·{' '}
                      {formatDate(item.createdAt)}
                    </span>
                  </div>
                  <p style={styles.prompt}>{item.prompt}</p>
                  <InThisShot characters={item.characters} />
                  {typeof item.priceUnits === 'number' && (
                    <div style={styles.detailRow}>
                      <span>
                        {item.priceUnits.toLocaleString()} Energy reserved
                      </span>
                    </div>
                  )}
                  {typeof item.jobId === 'number' && (
                    <div style={styles.actions}>
                      <button
                        type="button"
                        disabled={busy}
                        style={buttonStyle(false, busy)}
                        onClick={() => void decideJob(item, 'discard')}
                      >
                        {discarding ? 'Discarding…' : 'Discard & refund'}
                      </button>
                    </div>
                  )}
                </article>
              );
            }

            const previewSrc = item.previewUrl;
            return (
              <article key={itemKey} style={styles.card}>
                <div style={styles.row}>
                  <div style={styles.actions}>
                    <strong style={styles.cardTitle}>{item.title}</strong>
                    <span style={styles.badgeReady}>
                      Safety passed · video + audio
                    </span>
                  </div>
                  <span style={styles.meta}>
                    {movieLabel} · v{item.revision} · Shot #{item.shotId} ·{' '}
                    {formatDate(item.createdAt)}
                  </span>
                </div>
                <p style={styles.prompt}>{item.prompt}</p>
                <InThisShot characters={item.characters} />
                {typeof item.priceUnits === 'number' && (
                  <div style={styles.detailRow}>
                    <span>
                      {item.priceUnits.toLocaleString()} Energy reserved
                    </span>
                  </div>
                )}
                {previewSrc && (
                  <video
                    key={item.jobId ?? item.proposalId}
                    controls
                    playsInline
                    preload="metadata"
                    src={previewSrc}
                    style={styles.previewVideo}
                    onError={() => {
                      if (
                        !actingRef.current &&
                        typeof item.jobId === 'number' &&
                        !previewRetryRef.current.has(item.jobId)
                      ) {
                        previewRetryRef.current.add(item.jobId);
                        previewCacheRef.current.delete(item.jobId);
                        void loadInbox({ preserveError: true, quiet: true });
                      }
                    }}
                  />
                )}
                {typeof item.jobId === 'number' && (
                  <div style={styles.actions}>
                    <button
                      type="button"
                      disabled={busy}
                      style={buttonStyle(true, busy)}
                      onClick={() => void decideJob(item, 'release')}
                    >
                      {releasing
                        ? 'Releasing…'
                        : typeof item.priceUnits === 'number'
                          ? `Release to director (${item.priceUnits.toLocaleString()} Energy)`
                          : 'Release to director'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      style={buttonStyle(false, busy)}
                      onClick={() => void decideJob(item, 'discard')}
                    >
                      {discarding ? 'Discarding…' : 'Discard & refund'}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </ReadyPanel>
  );
}

function ReadyPanel({
  action,
  children
}: {
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="panel" aria-label="Ready for you">
      <header>
        <h2>
          <Icon icon="bell" /> Ready for you
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

export interface DirectorProposalPanelProps {
  userId: number;
  buildId: number;
  revision: number;
  shot?: Shot;
  disabled?: boolean;
  hideForDraft?: boolean;
  refreshKey?: number;
  onModeChange?: (enabled: boolean) => void;
  onReloadCut?: () => void;
}

export function DirectorProposalPanel({
  userId,
  buildId,
  revision,
  shot,
  disabled = false,
  hideForDraft = false,
  refreshKey = 0,
  onModeChange,
  onReloadCut
}: DirectorProposalPanelProps) {
  const request = movieApi.useMovieRequest();
  const requestRef = useRef(request);
  requestRef.current = request;

  const onModeChangeRef = useRef(onModeChange);
  onModeChangeRef.current = onModeChange;

  const [enabled, setEnabled] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [items, setItems] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<'submit' | 'withdraw' | null>(null);
  const [error, setError] = useState('');
  const [staleConflict, setStaleConflict] = useState(false);
  const [unresolvedShots, setUnresolvedShots] = useState<
    Record<number, string>
  >({});

  const epochRef = useRef(0);
  const loadSeqRef = useRef(0);
  const actionSeqRef = useRef(0);
  const unresolvedRef = useRef(
    new Map<number, { revision: number; requestId: string }>()
  );
  const enabledRef = useRef(false);
  enabledRef.current = enabled;

  const loadProposals = useCallback(async () => {
    const epoch = epochRef.current;
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setError('');
    setStaleConflict(false);
    try {
      const res = (await requestRef.current(
        userId,
        `/${buildId}/proposals`
      )) as {
        enabled?: unknown;
        items?: unknown;
      };
      if (epoch !== epochRef.current || seq !== loadSeqRef.current) return;
      const isEnabled = res?.enabled === true;
      setEnabled(isEnabled);
      setLoadFailed(false);
      onModeChangeRef.current?.(isEnabled);
      if (!isEnabled) {
        setItems([]);
        unresolvedRef.current.clear();
        setUnresolvedShots({});
        return;
      }
      const validItems = Array.isArray(res.items)
        ? res.items.filter(
            (entry): entry is Proposal =>
              isProposal(entry) &&
              entry.buildId === buildId &&
              entry.revision === revision
          )
        : [];
      setItems(validItems);
      const settledIds = new Set<number>();
      for (const item of validItems) {
        if (item.status === 'pending' || item.status === 'approved') {
          unresolvedRef.current.delete(item.shotId);
          settledIds.add(item.shotId);
        }
      }
      if (settledIds.size > 0) {
        setUnresolvedShots((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const id of settledIds) {
            if (id in next) {
              delete next[id];
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }
    } catch (err: unknown) {
      if (epoch !== epochRef.current || seq !== loadSeqRef.current) return;
      const status = getErrorStatus(err);
      if (
        status === 401 ||
        status === 403 ||
        status === 404 ||
        asRequestError(err).code === 'account_changed'
      ) {
        setEnabled(false);
        setLoadFailed(false);
        onModeChangeRef.current?.(false);
        setItems([]);
        unresolvedRef.current.clear();
        setUnresolvedShots({});
        setError('');
        return;
      }
      if (enabledRef.current) {
        setError(
          getErrorMessage(
            err,
            'Couldn’t refresh producer review status. Click Refresh to try again.'
          )
        );
      } else {
        setLoadFailed(!isConfirmedClientRejection(status));
      }
    } finally {
      if (epoch === epochRef.current && seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, [userId, buildId, revision]);

  useEffect(() => {
    enabledRef.current = false;
    setEnabled(false);
    setLoadFailed(false);
    onModeChangeRef.current?.(false);
  }, [userId, buildId]);

  useEffect(() => {
    epochRef.current += 1;
    loadSeqRef.current += 1;
    actionSeqRef.current += 1;
    unresolvedRef.current.clear();
    setLoadFailed(false);
    setItems([]);
    setUnresolvedShots({});
    setActing(null);
    setError('');
    setStaleConflict(false);
  }, [userId, buildId, revision]);

  useEffect(() => {
    void loadProposals();
  }, [loadProposals, refreshKey]);

  useEffect(() => {
    setError('');
    setStaleConflict(false);
  }, [shot?.id]);

  const isSavedShot = Boolean(shot && Number.isInteger(shot.id) && shot.id > 0);
  if (hideForDraft || !isSavedShot || !shot) return null;
  if (!enabled) {
    if (!loadFailed) return null;
    const retryDisabled = disabled || loading;
    return (
      <section
        aria-label="Producer review for selected shot"
        style={styles.box}
      >
        <div style={styles.row}>
          <span role="status" style={styles.meta}>
            Couldn’t check producer review right now.
          </span>
          <button
            type="button"
            disabled={retryDisabled}
            style={buttonStyle(false, retryDisabled)}
            onClick={() => void loadProposals()}
          >
            {loading ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      </section>
    );
  }

  const currentProposal = items
    .filter(
      (item) =>
        item.buildId === buildId &&
        item.revision === revision &&
        item.shotId === shot.id
    )
    .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id)[0];

  const hasUnresolvedRetry = Boolean(unresolvedShots[shot.id]);
  const hasSavedPrompt = shot.prompt.trim().length > 0;
  const isReleased =
    currentProposal?.status === 'approved' &&
    currentProposal.productionStatus === 'ready';
  const canWithdraw =
    currentProposal?.status === 'pending' ||
    (currentProposal?.status === 'approved' &&
      currentProposal.productionStatus !== 'ready');
  const canSubmit = !canWithdraw && !isReleased && hasSavedPrompt;
  const busy = disabled || loading || acting !== null;
  const badge = statusBadge(
    currentProposal?.status,
    currentProposal?.productionStatus
  );

  async function submitProposal() {
    if (busy || !canSubmit || !shot) return;
    const epoch = epochRef.current;
    const actionSeq = ++actionSeqRef.current;
    const shotId = shot.id;
    const prior = unresolvedRef.current.get(shotId);
    const requestId =
      prior && prior.revision === revision
        ? prior.requestId
        : crypto.randomUUID();

    unresolvedRef.current.set(shotId, { revision, requestId });
    setUnresolvedShots((prev) => ({ ...prev, [shotId]: requestId }));
    setActing('submit');
    setError('');
    setStaleConflict(false);
    let shouldReload = false;

    try {
      const res = (await requestRef.current(
        userId,
        `/${buildId}/proposals`,
        'post',
        { revision, shotId, requestId }
      )) as { item?: unknown };
      if (epoch !== epochRef.current || actionSeq !== actionSeqRef.current)
        return;
      unresolvedRef.current.delete(shotId);
      setUnresolvedShots((prev) => {
        if (!(shotId in prev)) return prev;
        const next = { ...prev };
        delete next[shotId];
        return next;
      });
      const created = isProposal(res?.item) ? res.item : null;
      if (
        created &&
        created.buildId === buildId &&
        created.revision === revision
      ) {
        loadSeqRef.current += 1;
        setLoading(false);
        setItems((prev) => [
          ...prev.filter((entry) => entry.shotId !== created.shotId),
          created
        ]);
      } else {
        shouldReload = true;
      }
    } catch (err: unknown) {
      if (epoch !== epochRef.current || actionSeq !== actionSeqRef.current)
        return;
      const status = getErrorStatus(err);
      if (isConfirmedClientRejection(status)) {
        unresolvedRef.current.delete(shotId);
        setUnresolvedShots((prev) => {
          if (!(shotId in prev)) return prev;
          const next = { ...prev };
          delete next[shotId];
          return next;
        });
        if (status === 409) {
          setStaleConflict(true);
        }
        setError(
          getErrorMessage(
            err,
            status === 409
              ? 'This shot or cut changed. Refresh or reload the cut before trying again.'
              : 'Couldn’t send this shot right now. Check your saved direction and try again.'
          )
        );
      } else {
        setError(
          getErrorMessage(
            err,
            'Couldn’t confirm if this shot was sent. Click Retry sending to check the same request safely, or click Refresh.'
          )
        );
      }
    } finally {
      if (epoch === epochRef.current && actionSeq === actionSeqRef.current) {
        setActing(null);
      }
    }
    if (shouldReload && epoch === epochRef.current) {
      void loadProposals();
    }
  }

  async function withdrawProposal() {
    if (busy || !canWithdraw || !currentProposal) return;
    const epoch = epochRef.current;
    const actionSeq = ++actionSeqRef.current;
    const proposalId = currentProposal.id;
    const shotId = currentProposal.shotId;

    setActing('withdraw');
    setError('');
    setStaleConflict(false);
    let shouldReload = false;

    try {
      const res = (await requestRef.current(
        userId,
        `/${buildId}/proposals/${proposalId}`,
        'post',
        { action: 'withdraw' }
      )) as { item?: unknown };
      if (epoch !== epochRef.current || actionSeq !== actionSeqRef.current)
        return;
      unresolvedRef.current.delete(shotId);
      setUnresolvedShots((prev) => {
        if (!(shotId in prev)) return prev;
        const next = { ...prev };
        delete next[shotId];
        return next;
      });
      const updated = isProposal(res?.item) ? res.item : null;
      if (
        updated &&
        updated.buildId === buildId &&
        updated.revision === revision
      ) {
        loadSeqRef.current += 1;
        setLoading(false);
        setItems((prev) => [
          ...prev.filter((entry) => entry.shotId !== updated.shotId),
          updated
        ]);
      } else {
        shouldReload = true;
      }
    } catch (err: unknown) {
      if (epoch !== epochRef.current || actionSeq !== actionSeqRef.current)
        return;
      const status = getErrorStatus(err);
      if (status === 404 || status === 409) {
        setStaleConflict(true);
      }
      setError(
        getErrorMessage(
          err,
          'Couldn’t withdraw this shot right now. Click Refresh to check its latest status.'
        )
      );
    } finally {
      if (epoch === epochRef.current && actionSeq === actionSeqRef.current) {
        setActing(null);
      }
    }
    if (shouldReload && epoch === epochRef.current) {
      void loadProposals();
    }
  }

  let description = '';
  if (!hasSavedPrompt && !canWithdraw && !isReleased) {
    description =
      'Write what happens in this shot first, then send it to the producer.';
  } else if (currentProposal?.status === 'pending') {
    description =
      'Your shot idea is waiting for the producer, and you can withdraw it anytime.';
  } else if (currentProposal?.status === 'approved') {
    if (currentProposal.productionStatus === 'rendering') {
      description = 'The producer started rendering this shot.';
    } else if (currentProposal.productionStatus === 'checking') {
      description =
        'Your shot finished rendering and is going through video and audio safety checks.';
    } else if (currentProposal.productionStatus === 'awaiting_release') {
      description =
        'Safety checks passed. Waiting for the producer to review and release the take.';
    } else if (currentProposal.productionStatus === 'ready') {
      description = 'Your take is ready! Open Takes to watch it and use it.';
    } else if (currentProposal.productionStatus === 'failed') {
      description =
        'That take wasn’t released. Withdraw and resend this shot if you want to try again.';
    } else {
      description =
        'The producer approved your shot idea, and no video has been made yet.';
    }
  } else if (currentProposal?.status === 'returned') {
    description =
      'The producer sent this shot idea back, so tweak your direction or send it again whenever you’re ready.';
  } else if (currentProposal?.status === 'withdrawn') {
    description =
      'You withdrew this shot idea, and you can send it again whenever you’re ready.';
  } else {
    description =
      'Send your saved shot idea to the producer whenever you’re ready for them to check it out.';
  }

  const submitLabel =
    acting === 'submit'
      ? 'Sending…'
      : hasUnresolvedRetry
        ? 'Retry sending'
        : currentProposal?.status === 'returned' ||
            currentProposal?.status === 'withdrawn'
          ? 'Send again'
          : 'Send to producer';

  return (
    <section aria-label="Producer review for selected shot" style={styles.box}>
      <div style={styles.row}>
        <div style={styles.actions}>
          <strong style={{ fontSize: '1.6rem', color: '#0f172a' }}>
            Producer review
          </strong>
          <span style={badge.style}>{badge.label}</span>
        </div>
        <button
          type="button"
          disabled={busy}
          style={{ ...buttonStyle(false, busy), marginLeft: 'auto' }}
          onClick={() => void loadProposals()}
        >
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      <p style={styles.text}>{description}</p>
      {currentProposal?.status === 'returned' &&
        currentProposal.producerNote?.trim() && (
          <p style={styles.producerNote}>
            <strong>Producer note:</strong>{' '}
            {currentProposal.producerNote.trim()}
          </p>
        )}
      {hasUnresolvedRetry && !error && (
        <p role="status" style={styles.notice}>
          Your last send wasn’t confirmed. Click Retry sending to check the same
          request safely, or click Refresh.
        </p>
      )}
      {error && (
        <div role="alert" style={styles.alert}>
          <span>{error}</span>
          {staleConflict && onReloadCut && (
            <div style={{ marginTop: '8px' }}>
              <button
                type="button"
                disabled={busy}
                style={buttonStyle(false, busy)}
                onClick={onReloadCut}
              >
                Reload current cut
              </button>
            </div>
          )}
        </div>
      )}
      {!isReleased && (
        <div style={styles.actions}>
          {canWithdraw ? (
            <button
              type="button"
              disabled={busy}
              style={buttonStyle(false, busy)}
              onClick={() => void withdrawProposal()}
            >
              {acting === 'withdraw' ? 'Withdrawing…' : 'Withdraw'}
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || !canSubmit}
              style={buttonStyle(true, busy || !canSubmit)}
              onClick={() => void submitProposal()}
            >
              {submitLabel}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
