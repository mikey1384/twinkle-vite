// Deep link into Creator Promoter Analytics (/settings?panel=promoters),
// shared by the notification row that opens it and the Settings page that
// reads it. Pure: no app-env imports.

export const PROMOTER_ANALYTICS_PANEL = 'promoters';

export interface PromoterFocus {
  promoterUserId: number | null;
  buildId: number | null;
}

function positiveId(value: unknown): number | null {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

// Only the server's own "promotion.started" notice opens Promoter
// Analytics; a generic Build app event that merely reuses the event key
// keeps opening the app.
export function isLumineAppPromotionStartedNotification(
  actionObj: unknown
): boolean {
  if (!actionObj || typeof actionObj !== 'object') return false;
  const a = actionObj as Record<string, unknown>;
  return (
    a.contentType === 'buildApp' &&
    a.sourceType === 'lumineAppPromotion' &&
    a.eventKey === 'promotion.started'
  );
}

// /settings?panel=promoters[&promoterId=..][&buildId=..]
export function buildPromoterAnalyticsUrl({
  promoterUserId,
  buildId
}: {
  promoterUserId?: number | null;
  buildId?: number | null;
}): string {
  const params = new URLSearchParams({ panel: PROMOTER_ANALYTICS_PANEL });
  const promoterId = positiveId(promoterUserId);
  const build = positiveId(buildId);
  if (promoterId) params.set('promoterId', String(promoterId));
  if (build) params.set('buildId', String(build));
  return `/settings?${params.toString()}`;
}

// The same search without the promoters deep link (panel, promoterId,
// buildId); other params stay. Returns '' or '?…'.
export function stripPromoterAnalyticsParams(
  search: string | null | undefined
): string {
  const params = new URLSearchParams(String(search || ''));
  params.delete('panel');
  params.delete('promoterId');
  params.delete('buildId');
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}

// The URL is the durable source (it survives reloads); router state from a
// notification tap only fills ids the URL left out. Returns null unless the
// URL asks for the promoters panel.
export function parsePromoterAnalyticsFocus(
  search: string | null | undefined,
  state?: unknown
): PromoterFocus | null {
  const params = new URLSearchParams(String(search || ''));
  if (params.get('panel') !== PROMOTER_ANALYTICS_PANEL) return null;
  const fromState =
    state && typeof state === 'object'
      ? ((state as Record<string, any>).openPromoterAnalytics as
          Record<string, unknown> | undefined)
      : undefined;
  return {
    promoterUserId:
      positiveId(params.get('promoterId')) ??
      positiveId(fromState?.promoterUserId),
    buildId: positiveId(params.get('buildId')) ?? positiveId(fromState?.buildId)
  };
}
