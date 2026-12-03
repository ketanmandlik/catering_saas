import { PhoneSchema } from '@caterly/contracts';
import type { SupportedLanguage } from '@caterly/contracts';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import { useSession, type Membership } from '../auth/session';
import { languages } from '../locale';
import { requestKey } from '../request-key';
import { Button, Card, Copy, Field, Heading, Problem, Screen, Spinner } from '../ui';

export type Routes = {
  Login: undefined; Setup: undefined; Register: undefined; Join: undefined; Businesses: undefined;
  Home: undefined; Settings: undefined; Team: undefined;
  BusinessProfile: undefined; Customers: undefined; Menu: undefined; Staff: undefined;
  Inquiries: undefined; Inquiry: { id: string }; Calendar: undefined; Booking: { id: string };
  Assigned: undefined;
};

export function LanguageSelection({ pick }: { pick: (language: SupportedLanguage) => void }) {
  const { t } = useTranslation();
  return <Card>
    <Copy>{t('chooseLanguage')}</Copy>
    {Object.entries(languages).map(([code, label]) =>
      <Button key={code} label={label} action={() => pick(code as SupportedLanguage)} secondary />)}
  </Card>;
}

export function useAction() {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const locked = useRef(false);
  async function act(operation: () => Promise<unknown>) {
    if (locked.current) return;
    locked.current = true;
    setRunning(true);
    setError(null);
    try { await operation(); } catch (failure) { setError(failure); } finally {
      locked.current = false;
      setRunning(false);
    }
  }
  return { act, running, error, setError };
}

export function LoginScreen() {
  const { t } = useTranslation();
  const session = useSession();
  const { act, running, error, setError } = useAction();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState<{ id: string; resendAt: number }>();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!challenge) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [challenge]);

  function requestCode() {
    const normalized = PhoneSchema.safeParse(phone);
    if (!normalized.success) { setError('phoneHint'); return; }
    void act(async () => {
      const result = await api<{ challengeId: string; resendAvailableInSeconds: number }>('auth/otp/request', {
        method: 'POST', body: { phone: normalized.data },
      });
      setNow(Date.now());
      setCode('');
      setChallenge({ id: result.challengeId, resendAt: Date.now() + result.resendAvailableInSeconds * 1000 });
    });
  }

  if (!session.hasLanguage) return <Screen>
    <LanguageSelection pick={(language) => { void act(() => session.setLanguage(language)); }} />
    <Problem error={error} />
  </Screen>;

  const seconds = challenge ? Math.max(0, Math.ceil((challenge.resendAt - now) / 1000)) : 0;
  return <Screen>
    <Heading>{t(challenge ? 'verifyTitle' : 'hello')}</Heading>
    {challenge ? <>
      <Copy>{phone}</Copy>
      <Field label={t('otp')} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} />
      <Button label={t('verify')} action={() => { void act(() => session.signIn(challenge.id, code)); }} disabled={running || !/^\d{6}$/.test(code)} />
      <Button label={seconds ? t('resendWait', { seconds }) : t('resent')} action={requestCode} disabled={running || seconds > 0} secondary />
      <Button label={t('changeNumber')} action={() => { setChallenge(undefined); setError(null); }} disabled={running} secondary />
    </> : <>
      <Copy>{t('intro')}</Copy>
      <Field label={t('phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
      <Button label={t('sendCode')} action={requestCode} disabled={running || !phone.trim()} />
    </>}
    {running && <Spinner />}
    <Problem error={error} />
  </Screen>;
}

export function SetupScreen({ navigation }: NativeStackScreenProps<Routes, 'Setup'>) {
  const { t } = useTranslation();
  const session = useSession();
  const { act, running, error } = useAction();
  const memberships = useQuery({ queryKey: ['memberships', session.profile?.user.id], queryFn: () => session.request<Membership[]>('me/tenants') });
  if (memberships.isPending) return <Screen><Spinner /></Screen>;
  if (memberships.isError) return <Screen><Problem error={memberships.error} />
    <Button label={t('retry')} action={() => { void memberships.refetch(); }} /></Screen>;
  return <Screen>
    <Heading>{t(memberships.data.length ? 'business' : 'onboarding')}</Heading>
    {memberships.data.map((membership) => <Button key={membership.tenantId} label={membership.tenantName}
      action={() => { void act(() => session.switchBusiness(membership.tenantId)); }} disabled={running} />)}
    <Button label={t('register')} action={() => navigation.navigate('Register')} secondary />
    <Button label={t('join')} action={() => navigation.navigate('Join')} secondary />
    <Button label={t('signOut')} action={() => { void act(() => session.signOut()); }} disabled={running} secondary />
    <Problem error={error} />
  </Screen>;
}

export function RegisterScreen() {
  const { t } = useTranslation();
  const session = useSession();
  const { act, running, error } = useAction();
  const [form, setForm] = useState({
    businessName: '', ownerFullName: session.profile?.user.fullName ?? '', city: '',
    state: '', contactPhone: session.profile?.user.phone ?? '',
  });
  const last = useRef({ payload: '', key: '' });

  function register() {
    const details = { ...form, state: form.state || 'Maharashtra' };
    const payload = JSON.stringify(details);
    if (payload !== last.current.payload) last.current = { payload, key: requestKey() };
    void act(() => session.register(details, last.current.key));
  }

  return <Screen>
    <Heading>{t('register')}</Heading>
    {Object.entries({ businessName: 'businessName', ownerFullName: 'fullName', city: 'city', state: 'state', contactPhone: 'contactPhone' })
      .map(([name, label]) => {
        const key = name as keyof typeof form;
        return <Field key={name} label={t(label)} value={form[key]} onChangeText={(text) => setForm((current) => ({ ...current, [key]: text }))}
          keyboardType={name === 'contactPhone' ? 'phone-pad' : 'default'} placeholder={name === 'state' ? 'Maharashtra' : undefined} />;
      })}
    <Button label={t('continue')} action={register} disabled={running || !form.businessName.trim() || !form.ownerFullName.trim() || !form.city.trim()} />
    {running && <Spinner />}
    <Problem error={error} />
  </Screen>;
}

export function JoinScreen() {
  const { t } = useTranslation();
  const session = useSession();
  const { act, running, error } = useAction();
  const [token, setToken] = useState('');
  return <Screen>
    <Heading>{t('join')}</Heading>
    <Copy>{t('joinHelp')}</Copy>
    <Field label={t('inviteCode')} value={token} onChangeText={setToken} autoCapitalize="none" autoCorrect={false} />
    <Button label={t('accept')} disabled={running || token.trim().length !== 43}
      action={() => { void act(() => session.accept(token.trim())); }} />
    {running && <Spinner />}
    <Problem error={error} />
  </Screen>;
}

export function BusinessesScreen({ navigation }: NativeStackScreenProps<Routes, 'Businesses'>) {
  const { t } = useTranslation();
  const session = useSession();
  const { act, running, error } = useAction();
  const memberships = useQuery({ queryKey: ['memberships', session.profile?.user.id], queryFn: () => session.request<Membership[]>('me/tenants') });
  return <Screen>
    <Heading>{t('business')}</Heading>
    {memberships.isPending && <Spinner />}
    <Problem error={memberships.error ?? error} />
    {memberships.isError && <Button label={t('retry')} action={() => { void memberships.refetch(); }} />}
    {memberships.data?.map(({ tenantId, tenantName }) =>
      <Button key={tenantId} label={tenantName} disabled={running || session.profile?.activeTenant?.id === tenantId}
        action={() => { void act(async () => { await session.switchBusiness(tenantId); navigation.popToTop(); }); }} />)}
    <Button label={t('register')} action={() => navigation.navigate('Register')} secondary />
    <Button label={t('join')} action={() => navigation.navigate('Join')} secondary />
  </Screen>;
}
