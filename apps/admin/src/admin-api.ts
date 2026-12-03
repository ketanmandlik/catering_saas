export interface Tenant {
  id: string;
  name: string;
  city: string;
  slug: string;
  businessStatus: 'ACTIVE' | 'SUSPENDED';
}
export interface Login { accessToken: string; email: string; expiresAt: string }
export interface Paginated<T> { items: T[]; total: number; page: number; pageSize: number }
export interface Metrics { businesses: number; suspended: number; trials: number; paid: number }
export interface Details {
  tenant: Tenant;
  subscription: { planCode: string; status: string; startsAt: string; trialEndsAt: string | null; currentPeriodEndsAt: string | null } | null;
  effectiveAccess: { planCode: string | null; code: string };
  overrides: Array<{ id: string; type: string; planCode: string | null; expiresAt: string | null; reason: string }>;
}
export interface Audit {
  id: string; action: string; reason: string; createdAt: string; actorUserId: string | null;
  beforeState: Record<string, unknown> | null; afterState: Record<string, unknown>;
}

export class AdminError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

const apiBase = ((import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:4000/api/v1').replace(/\/$/, '');

export async function adminApi<T>(path: string, token?: string, method = 'GET', body?: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBase}/admin/${path}`, { method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new AdminError(0, 'Caterly API is unavailable. Check your connection and try again.');
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    throw new AdminError(response.status, payload?.error?.message || 'The request could not be completed.');
  }
  return payload.data as T;
}
