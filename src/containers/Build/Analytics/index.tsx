import React, { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useAppContext, useKeyContext } from '~/contexts';
import { BuildAnalyticsView } from './AnalyticsView';
import type {
  AnalyticsDays,
  AnalyticsSurface,
  AppAnalyticsPayload
} from './types';

export { BuildAnalyticsView } from './AnalyticsView';

export default function BuildAnalyticsRoute() {
  const { buildId: rawBuildId } = useParams();
  const buildId = Number(rawBuildId || 0);
  const userId = useKeyContext((v) => v.myState.userId);
  const loadBuildAnalytics = useAppContext(
    (v) => v.requestHelpers.loadBuildAnalytics
  );

  const [days, setDays] = useState<AnalyticsDays>(30);
  const [surface, setSurface] = useState<AnalyticsSurface>('all');
  const [host, setHost] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<AppAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ status?: number; message: string } | null>(
    null
  );

  useEffect(() => {
    setSurface('all');
    setHost(null);
    setData(null);
  }, [buildId]);

  useEffect(() => {
    if (!Number.isSafeInteger(buildId) || buildId <= 0) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    loadBuildAnalytics({ buildId, days, surface, host })
      .then((payload: AppAnalyticsPayload) => {
        if (cancelled) return;
        setData(payload);
        setLoading(false);
      })
      .catch((err: any) => {
        if (cancelled) return;
        const status = Number(err?.status || err?.response?.status || 0);
        const serverMsg =
          typeof err?.response?.data?.error === 'string'
            ? err.response.data.error
            : typeof err?.message === 'string'
              ? err.message
              : '';
        setError({
          status: status || undefined,
          message:
            (status === 403 || status === 404) && serverMsg
              ? serverMsg
              : 'Please try again in a moment.'
        });
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildId, userId, days, surface, host, attempt]);

  if (!Number.isSafeInteger(buildId) || buildId <= 0) {
    return <Navigate to="/build" replace />;
  }

  return (
    <BuildAnalyticsView
      buildId={buildId}
      data={data}
      loading={loading}
      error={error}
      days={days}
      surface={surface}
      host={host}
      onDaysChange={setDays}
      onFilterChange={(next) => {
        setSurface(next.surface);
        setHost(next.host);
      }}
      onRetry={() => setAttempt((v) => v + 1)}
    />
  );
}
