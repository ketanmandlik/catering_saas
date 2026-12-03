import { Platform } from 'react-native';


const debugApi = Platform.OS === 'android' ? 'http://10.0.2.2:4000/api/v1' : 'http://localhost:4000/api/v1';
const defaultApi = typeof CATERLY_MOBILE_API_URL === 'string' ? CATERLY_MOBILE_API_URL : '';

export class ApiError extends Error {
  constructor(public readonly status: number, public readonly code: string) {
    super(code);
  }
}

export async function api<T>(path: string, options: {
  method?: string;
  body?: unknown;
  token?: string;
  key?: string;
} = {}): Promise<T> {
  const base = (defaultApi || (__DEV__ ? debugApi : '')).replace(/\/$/, '');
  if (!base || (!__DEV__ && !base.startsWith('https://'))) {
    throw new ApiError(0, 'API_CONFIGURATION');
  }

  let response: Response;
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 12000);
  try {
    response = await fetch(`${base}/${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...(options.key ? { 'Idempotency-Key': options.key } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: timeout.signal,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
  const envelope = await response.json().catch(() => null);
  if (!response.ok || !envelope?.success) {
    throw new ApiError(response.status, envelope?.error?.code ?? 'REQUEST_FAILED');
  }
  return envelope.data as T;
}
