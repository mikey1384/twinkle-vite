import { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';

interface HistoryUser {
  id: number;
  username: string | null;
}

export interface CardHistoryEvent {
  key: string;
  type: 'summoned' | 'listed' | 'sold' | 'moved';
  timeStamp: number;
  user: HistoryUser | null;
  to?: HistoryUser | null;
  price?: number;
  previousPrice?: number;
}

export interface CardAcquisition {
  type: 'summoned' | 'bought' | 'moved';
  timeStamp: number;
  price?: number;
}

export interface CardHistoryData {
  events: CardHistoryEvent[];
  acquisition: CardAcquisition | null;
  truncated: boolean;
}

// marketKey changes whenever the card is listed, repriced or changes hands, so
// an open modal never keeps showing the history from before the sale.
export function useCardHistory({
  cardId,
  marketKey,
  enabled
}: {
  cardId: number;
  marketKey: string;
  enabled: boolean;
}) {
  const loadAICardHistory = useAppContext(
    (v) => v.requestHelpers.loadAICardHistory
  );
  const [retry, setRetry] = useState(0);
  const key = `${cardId}:${marketKey}:${retry}`;
  const [result, setResult] = useState<{
    key: string;
    data: CardHistoryData | null;
  } | null>(null);
  const current = result?.key === key ? result : null;
  const loaded = !!current;

  useEffect(() => {
    if (!enabled || loaded) return;
    let cancelled = false;
    void load();
    return () => {
      cancelled = true;
    };

    async function load() {
      let data: CardHistoryData | null = null;
      try {
        data = await loadAICardHistory(cardId);
      } catch {
        // The History tab shows the failure with a retry.
      }
      if (!cancelled) setResult({ key, data: data?.events ? data : null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, loaded]);

  return {
    data: current?.data || null,
    failed: loaded && !current?.data,
    onRetry: () => setRetry((value) => value + 1)
  };
}

export function formatHistoryDate(timeStamp: number) {
  const date = new Date(timeStamp * 1000);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() === new Date().getFullYear()
      ? {}
      : { year: 'numeric' })
  });
}
