import { NativeModules, Platform } from 'react-native';

const configuredApi = typeof CATERLY_MOBILE_API_URL === 'string' ? CATERLY_MOBILE_API_URL.trim() : '';

function getDebugApi(): string {
  if (Platform.OS === 'android') return 'http://10.0.2.2:4000/api/v1';

  const bundleUrl: string = NativeModules.SourceCode?.scriptURL ?? '';
  // React Native 0.74 does not implement URL.hostname.
  const host = /^https?:\/\/([\w.-]+)(?::\d+)?\//i.exec(bundleUrl)?.[1];
  const privateIPv4 = /^(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2}$/;
  const isLocalNetwork = host && (privateIPv4.test(host) || /^[a-z0-9-]+\.local$/i.test(host));
  return `http://${isLocalNetwork ? host : 'localhost'}:4000/api/v1`;
}

const apiBase = (configuredApi || (__DEV__ ? getDebugApi() : '')).replace(/\/$/, '');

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
  if (!apiBase || (!__DEV__ && !apiBase.startsWith('https://'))) {
    throw new ApiError(0, 'API_CONFIGURATION');
  }

  let response: Response;
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 12000);
  try {
    response = await fetch(`${apiBase}/${path}`, {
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
