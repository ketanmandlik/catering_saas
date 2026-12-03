import type { SupportedLanguage, TenantBusinessStatus, UserRole } from '@caterly/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { PropsWithChildren } from 'react';
import * as Keychain from 'react-native-keychain';
import { ApiError, api } from '../api';
import i18n, { languages } from '../locale';

interface Tokens { accessToken: string; refreshToken: string }
interface User { id: string; fullName: string; phone: string; preferredLanguage: SupportedLanguage }
interface Membership { tenantId: string; tenantName: string; role: UserRole; businessStatus: TenantBusinessStatus }
interface Profile { user: User; activeTenant: { id: string; name: string; role: UserRole } | null }
interface Login extends Tokens { user: User; requiresOnboarding: boolean }

const TOKEN_SERVICE = 'app.caterly.session';
const LANGUAGE_SERVICE = 'app.caterly.language';

interface SessionModel {
  profile: Profile | null;
  hasLanguage: boolean;
  starting: boolean;
  startupError: unknown;
  recover: () => Promise<void>;
  signIn: (challengeId: string, otp: string) => Promise<void>;
  switchBusiness: (tenantId: string) => Promise<void>;
  register: (details: object, requestKey: string) => Promise<void>;
  accept: (invitationToken: string) => Promise<void>;
  setLanguage: (language: SupportedLanguage) => Promise<boolean>;
  signOut: (allSessions?: boolean) => Promise<void>;
  request: <T>(path: string, options?: { method?: string; body?: unknown; key?: string }) => Promise<T>;
}

const Session = createContext<SessionModel | undefined>(undefined);

export function useSession(): SessionModel {
  const value = useContext(Session);
  if (!value) throw new Error('Missing session provider.');
  return value;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const query = useQueryClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [hasLanguage, setHasLanguage] = useState(false);
  const [starting, setStarting] = useState(true);
  const [startupError, setStartupError] = useState<unknown>(null);
  const current = useRef<Tokens | null>(null);
  const refreshing = useRef<Promise<Tokens> | null>(null);
  const scopeVersion = useRef(0);
  const changing = useRef(false);
  const preferences = useRef<{ language: SupportedLanguage; pendingUserId: string | null } | null>(null);

  async function saveLanguage(language: SupportedLanguage, pendingUserId: string | null) {
    const value = { language, pendingUserId };
    await Keychain.setGenericPassword('language', JSON.stringify(value), { service: LANGUAGE_SERVICE });
    preferences.current = value;
    await i18n.changeLanguage(language);
    setHasLanguage(true);
  }

  async function clear() {
    scopeVersion.current += 1;
    current.current = null;
    setProfile(null);
    query.clear();
    await Keychain.resetGenericPassword({ service: TOKEN_SERVICE });
  }

  async function persist(tokens: Tokens) {
    await Keychain.setGenericPassword('refresh', tokens.refreshToken, { service: TOKEN_SERVICE, accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    current.current = tokens;
    return tokens;
  }

  function refresh(token: string): Promise<Tokens> {
    if (refreshing.current) return refreshing.current;
    const pending = api<Tokens>('auth/refresh', { method: 'POST', body: { refreshToken: token } })
      .then(persist)
      .catch(async (error: unknown) => {
        if (error instanceof ApiError && error.status === 401) await clear();
        throw error;
      })
      .finally(() => { refreshing.current = null; });
    refreshing.current = pending;
    return pending;
  }

  async function request<T>(
    path: string,
    options: { method?: string; body?: unknown; key?: string } = {},
    changingScope = false,
  ): Promise<T> {
    if (changing.current && !changingScope) throw new ApiError(409, 'BUSINESS_SWITCH_IN_PROGRESS');
    const session = current.current;
    const scope = scopeVersion.current;
    if (!session) throw new ApiError(401, 'UNAUTHENTICATED');
    try {
      return await api<T>(path, { ...options, token: session.accessToken });
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401 || !current.current || scope !== scopeVersion.current) throw error;
      const updated = current.current.accessToken !== session.accessToken ? current.current : await refresh(session.refreshToken);
      if (scope !== scopeVersion.current) throw error;
      return api<T>(path, { ...options, token: updated.accessToken });
    }
  }

  async function loadProfile(newAccount = false) {
    const fresh = await request<Profile>('me');
    setProfile(fresh);
    const preference = preferences.current;
    if (preference && (newAccount || preference.pendingUserId === fresh.user.id)) {
      await request('me/preferences', { method: 'PATCH', body: { preferredLanguage: preference.language } })
        .then(() => saveLanguage(preference.language, null))
        .catch(() => saveLanguage(preference.language, fresh.user.id));
    } else {
      await saveLanguage(fresh.user.preferredLanguage, null);
    }
  }

  async function recover() {
    setStarting(true);
    setStartupError(null);
    try {
      const local = await Keychain.getGenericPassword({ service: LANGUAGE_SERVICE });
      if (local) {
        const stored = JSON.parse(local.password) as typeof preferences.current;
        if (stored && stored.language in languages) await saveLanguage(stored.language, stored.pendingUserId);
      }
      const saved = await Keychain.getGenericPassword({ service: TOKEN_SERVICE });
      if (saved) {
        await refresh(saved.password);
        await loadProfile();
      }
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) {
        if (__DEV__) {
          const code = typeof error === 'object' && error && 'code' in error ? error.code : 'UNKNOWN';
          console.warn('Caterly could not restore the local session.', code);
        }
        setStartupError(error);
      }
    } finally {
      setStarting(false);
    }
  }

  useEffect(() => { void recover(); }, []);

  async function signIn(challengeId: string, otp: string) {
    const login = await api<Login>('auth/otp/verify', { method: 'POST', body: { challengeId, otp } });
    await persist(login);
    await loadProfile(login.requiresOnboarding);
  }

  async function changeScope(path: string, body: object, key?: string) {
    if (changing.current) throw new ApiError(409, 'BUSINESS_SWITCH_IN_PROGRESS');
    changing.current = true;
    scopeVersion.current += 1;
    try {
      if (refreshing.current) await refreshing.current;
      const result = await request<{ accessToken: string }>(path, { method: 'POST', body, key }, true);
      if (!current.current) return;
      current.current = { ...current.current, accessToken: result.accessToken };
      query.clear();
    } finally {
      changing.current = false;
    }
    await loadProfile();
  }

  async function switchBusiness(tenantId: string) {
    await changeScope('auth/tenant', { tenantId });
  }

  async function register(body: object, key: string) {
    await changeScope('tenants/register', body, key);
  }

  async function accept(invitationToken: string) {
    await changeScope('tenants/invitations/accept', { invitationToken });
  }

  async function setLanguage(language: SupportedLanguage) {
    await saveLanguage(language, profile?.user.id ?? null);
    if (!profile) return true;
    try {
      await request('me/preferences', { method: 'PATCH', body: { preferredLanguage: language } });
      await saveLanguage(language, null);
      return true;
    } catch {
      return false;
    }
  }

  async function signOut(allSessions = false) {
    await request('auth/logout', { method: 'POST', body: { allSessions } });
    await clear();
  }

  return <Session.Provider value={{
    profile, hasLanguage, starting, startupError, recover, signIn, switchBusiness, register, accept, setLanguage, signOut, request,
  }}>{children}</Session.Provider>;
}

export type { Membership, Profile };
