import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Loading from '~/components/Loading';
import { useAppContext } from '~/contexts';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import ShareAnalyticsView, {
  type PromoterFocusRequest
} from './ShareAnalyticsView';
import type {
  CreatedShareLink,
  ShareAnalyticsReport,
  ShareAnalyticsTab
} from './shareAnalytics';

const COPIED_MS = 2200;

async function copyText(text: string) {
  if (typeof navigator === 'undefined' || !navigator.clipboard) {
    throw new Error('Clipboard unavailable');
  }
  await navigator.clipboard.writeText(text);
}

// Container: loads the canonical report and runs create / archive. Every
// count shown comes back from the server; nothing is predicted here.
// The report is the viewer's own (campaign labels, links, promoters): it is
// read bound to `viewerId`, and a viewer change discards it, invalidates
// every pending read (first page and pagination) and re-reads.
export default function ShareAnalyticsPanel({
  viewerId,
  initialTab,
  promoterFocus = null
}: {
  viewerId: number;
  initialTab?: ShareAnalyticsTab;
  promoterFocus?: PromoterFocusRequest | null;
}) {
  const navigate = useNavigate();
  const loadKarmaShareAnalytics = useAppContext(
    (v) => v.requestHelpers.loadKarmaShareAnalytics
  );
  const createLumineShareLink = useAppContext(
    (v) => v.requestHelpers.createLumineShareLink
  );
  const archiveLumineShareLink = useAppContext(
    (v) => v.requestHelpers.archiveLumineShareLink
  );
  const seqRef = useRef(0);
  const creatingRef = useRef(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [report, setReport] = useState<ShareAnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createdLink, setCreatedLink] = useState<CreatedShareLink | null>(
    null
  );
  const [createdCopyFailed, setCreatedCopyFailed] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [archivingId, setArchivingId] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [reportViewer, setReportViewer] = useState(viewerId);
  const viewerRef = useRef(viewerId);
  viewerRef.current = viewerId;
  // Each notification tap carries a new focus token. The report must be
  // read after that tap before a target can be judged missing: the token a
  // read started under settles when that read finishes.
  const focusToken = promoterFocus?.token ?? '';
  const focusTokenRef = useRef(focusToken);
  focusTokenRef.current = focusToken;
  const requestedFocusTokenRef = useRef<string | null>(null);
  const [focusSettledToken, setFocusSettledToken] = useState<string | null>(
    null
  );

  if (reportViewer !== viewerId) {
    setReportViewer(viewerId);
    setReport(null);
    setLoading(true);
    setError('');
    setCreateError('');
    setCreatedLink(null);
    setCreatedCopyFailed(false);
    setCopiedKey(null);
    setLoadingMore(false);
    setFocusSettledToken(null);
    requestedFocusTokenRef.current = null;
    seqRef.current += 1;
  }

  const refresh = useCallback(async () => {
    const seq = ++seqRef.current;
    const token = focusTokenRef.current;
    requestedFocusTokenRef.current = token;
    try {
      setError('');
      const data = await loadKarmaShareAnalytics({
        days: 14,
        userId: viewerId
      });
      if (seq !== seqRef.current) return;
      setReport(data || null);
    } catch (err: any) {
      if (seq !== seqRef.current || isAccountChangedError(err)) return;
      setError(err?.message || 'Could not load your campaign stats.');
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
        setFocusSettledToken(token);
      }
    }
  }, [loadKarmaShareAnalytics, viewerId]);

  useEffect(() => {
    void refresh();
    return () => {
      seqRef.current += 1;
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, [refresh]);

  // Already open and a new promotion.started tap arrives: re-read for this
  // viewer so a promoter created since the last read is found, not flagged.
  useEffect(() => {
    if (!focusToken || requestedFocusTokenRef.current === focusToken) return;
    void refresh();
  }, [focusToken, refresh]);

  const loadingFocusedReport =
    !!focusToken && focusSettledToken !== focusToken;

  const flashCopied = useCallback((key: string) => {
    setCopiedKey(key);
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, COPIED_MS);
  }, []);

  const handleCopy = useCallback(
    async (url: string, key: string) => {
      try {
        await copyText(url);
        flashCopied(key);
      } catch {
        // The full address stays on screen to copy by hand.
      }
    },
    [flashCopied]
  );

  async function handleCreate({
    buildId,
    label
  }: {
    buildId: number;
    label: string;
  }) {
    if (creatingRef.current) return;
    creatingRef.current = true;
    setCreating(true);
    setCreateError('');
    setCreatedCopyFailed(false);
    try {
      const data = await createLumineShareLink({
        buildId,
        label: label.trim() || undefined
      });
      const link: CreatedShareLink | null = data?.link || null;
      if (viewerRef.current !== viewerId) return;
      setCreatedLink(link);
      if (link?.url) {
        try {
          await copyText(link.url);
          flashCopied(`created-${link.id}`);
        } catch {
          setCreatedCopyFailed(true);
        }
      }
      await refresh();
    } catch (err: any) {
      if (viewerRef.current !== viewerId) return;
      setCreateError(err?.message || 'Could not create that link right now.');
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  }

  async function handleLoadMore() {
    const cursor = report?.nextCursor;
    if (!cursor || loadingMore) return;
    const seq = seqRef.current;
    setLoadingMore(true);
    setError('');
    try {
      const page: ShareAnalyticsReport = await loadKarmaShareAnalytics({
        days: 14,
        cursor,
        userId: viewerId
      });
      if (seq !== seqRef.current) return;
      setReport((prev) => {
        if (!prev) return page;
        const seen = new Set(prev.links.map((l) => l.id));
        return {
          ...prev,
          links: [
            ...prev.links,
            ...(page?.links || []).filter((l) => !seen.has(l.id))
          ],
          nextCursor: page?.nextCursor ?? null
        };
      });
    } catch (err: any) {
      if (seq !== seqRef.current || isAccountChangedError(err)) return;
      setError(err?.message || 'Could not load more links.');
    } finally {
      if (seq === seqRef.current) setLoadingMore(false);
    }
  }

  async function handleArchive(linkId: number) {
    if (archivingId !== null) return;
    setArchivingId(linkId);
    setError('');
    try {
      await archiveLumineShareLink(linkId);
      if (createdLink?.id === linkId) setCreatedLink(null);
      await refresh();
    } catch (err: any) {
      setError(err?.message || 'Could not archive that link right now.');
    } finally {
      setArchivingId(null);
    }
  }

  if (loading && !report) {
    return (
      <Loading
        style={{ height: '8rem', marginTop: '0.75rem' }}
        text="Loading campaign stats..."
      />
    );
  }

  return (
    <ShareAnalyticsView
      report={report}
      error={error}
      creating={creating}
      createError={createError}
      createdLink={createdLink}
      createdCopyFailed={createdCopyFailed}
      copiedKey={copiedKey}
      archivingId={archivingId}
      loadingMore={loadingMore}
      onLoadMore={() => void handleLoadMore()}
      onCreate={handleCreate}
      onCopy={handleCopy}
      onArchive={handleArchive}
      onRetry={() => void refresh()}
      onOpenBuild={(buildId) => navigate(`/build/${buildId}`)}
      onOpenApp={(buildId) => navigate(`/app/${buildId}`)}
      onOpenProfile={(username) =>
        navigate(`/users/${encodeURIComponent(username)}`)
      }
      initialTab={initialTab}
      promoterFocus={promoterFocus}
      loadingFocusedReport={loadingFocusedReport}
    />
  );
}
