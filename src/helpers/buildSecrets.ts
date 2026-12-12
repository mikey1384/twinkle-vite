import URL from '~/constants/URL';

export interface Service {
  provider: 'deepseek' | 'openai' | 'openweather';
  allowedHost: string;
  operation: string;
}
export interface SavedKey extends Omit<Service, 'operation'> {
  id: string | number;
  name: string;
  paused: boolean;
  revision: number;
  updatedAt: number;
  lastUsedAt: number | null;
}
export type ApprovalStatus =
  'pending' | 'approved' | 'declined' | 'revoked' | 'expired';
export interface ParentRequest {
  status: ApprovalStatus;
  username: string;
  buildTitle: string;
}
export type ParentAction = 'approve' | 'decline' | 'revoke' | 'delete';
export interface SecretSettings {
  secrets: SavedKey[];
  eligibility: {
    isAdult: boolean;
    parentApprovalStatus: ApprovalStatus | 'none';
    parentEmailMasked: string | null;
    canManageSecrets: boolean;
    supportedProviders: Service[];
  };
}

export type SecretChange =
  | { method: 'POST'; body: { provider: string; name: string; value: string } }
  | {
      method: 'PUT';
      id: SavedKey['id'];
      body: { revision: number; value: string };
    }
  | { method: 'PATCH'; id: SavedKey['id']; body: { paused: boolean; revision: number } }
  | { method: 'DELETE'; id: SavedKey['id']; body: { revision: number } }
  | { method: 'request'; body: { email?: string } };

// No retries, request coalescing, telemetry, or errors carrying request bodies.
// Passwords and parent links never enter the shared request queue.
async function send<T>(
  path: string,
  method: string,
  headers: Record<string, string>,
  body?: unknown
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(URL + '/build/' + path, {
      method,
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: controller.signal
    });
    const result = await response.json();
    if (!response.ok)
      throw Object.assign(new Error('App Secrets request failed'), {
        status: response.status,
        code: result?.code
      });
    return result;
  } finally {
    clearTimeout(timer);
  }
}

export function manageBuildSecrets(
  headers: Record<string, string>,
  buildId: number,
  change?: SecretChange
) {
  const path = buildId + '/secrets';
  if (!change) return send<SecretSettings>(path, 'GET', headers);
  if (change.method === 'request') {
    return send<SecretSettings>(
      path + '/parent-approval/request',
      'POST',
      headers,
      change.body
    );
  }
  return send<SecretSettings>(
    path + ('id' in change ? '/' + encodeURIComponent(change.id) : ''),
    change.method,
    headers,
    change.body
  );
}

export function appSecretParentRequest(token: string, action?: ParentAction) {
  return send<ParentRequest>(
    'secrets/parent',
    action ? 'POST' : 'GET',
    { 'x-parent-token': token },
    action && { action }
  );
}
