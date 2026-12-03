import { PhoneSchema, UserRole } from '@caterly/contracts';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { colors, radii, spacing } from '@caterly/ui-tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSession } from '../auth/session';
import { formatIstDate, formatNumber } from '../formatters';
import { Button, Card, Copy, Field, Heading, Pill, Problem, Screen, SectionTitle, Spinner } from '../ui';
import { LanguageSelection, useAction, type Routes } from './auth';

interface Access {
  code: string;
  planCode: string | null;
  subscription: { status: string; trialEndsAt: string | null } | null;
  features: Array<{ feature: string; maximum: number | null }>;
}

interface Reminders {
  newInquiries: number;
  quoteFollowUps: number;
  upcomingEvents: number;
  balancesDue: number;
}

const roleLabel: Record<UserRole, string> = {
  OWNER: 'owner',
  ADMIN: 'admin',
  MANAGER: 'manager',
  STAFF: 'staff',
};

function MetricTile({
  value,
  label,
  language,
  onPress,
}: {
  value: number;
  label: string;
  language: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.metricTile, pressed && styles.tilePressed]}
    >
      <Text style={styles.metricValue}>{formatNumber(value, language)}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </Pressable>
  );
}

function ActionTile({
  title,
  onPress,
  accent = false,
}: {
  title: string;
  onPress: () => void;
  accent?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionTile,
        accent && styles.actionTilePrimary,
        pressed && (accent ? styles.actionTilePrimaryPressed : styles.tilePressed),
      ]}
    >
      <Text style={[styles.actionTitle, accent && styles.actionTitlePrimary]}>{title}</Text>
      <Text style={[styles.actionChevron, accent && styles.actionTitlePrimary]}>›</Text>
    </Pressable>
  );
}

export function HomeScreen({ navigation }: NativeStackScreenProps<Routes, 'Home'>) {
  const { t, i18n } = useTranslation();
  const session = useSession();
  const tenant = session.profile?.activeTenant;
  const access = useQuery({
    enabled: Boolean(tenant),
    queryKey: ['entitlements', tenant?.id],
    queryFn: () => session.request<Access>(`tenants/${tenant?.id}/entitlements`),
  });
  const reminders = useQuery({
    enabled: Boolean(tenant && tenant.role !== UserRole.STAFF && access.data?.code !== 'TENANT_SUSPENDED'),
    queryKey: ['operation', tenant?.id, 'reminders'],
    queryFn: () => session.request<Reminders>('reminders'),
    refetchInterval: 60000,
  });
  if (!tenant) return null;

  const trial = access.data?.subscription?.status === 'TRIAL' && access.data.code === 'ENTITLED';
  const planTitle = trial ? 'trial' : access.data?.planCode === 'PROFESSIONAL' ? 'accessProfessional' : 'accessStarter';
  const trialEnd = access.data?.subscription?.trialEndsAt;
  const showTeam = [UserRole.OWNER, UserRole.ADMIN].includes(tenant.role) && access.data?.code !== 'TENANT_SUSPENDED';
  const showOperations = tenant.role !== UserRole.STAFF && access.data?.code !== 'TENANT_SUSPENDED';

  return (
    <Screen>
      <Card>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Heading>{tenant.name}</Heading>
            <Copy>{session.profile?.user.fullName || session.profile?.user.phone}</Copy>
          </View>
          <Pill label={t(roleLabel[tenant.role])} />
        </View>
        {access.isPending && <Spinner />}
        {access.isError && (
          <>
            <Problem error={access.error} />
            <Button label={t('retry')} action={() => { void access.refetch(); }} />
          </>
        )}
        {access.data && (
          <View style={styles.planRow}>
            {access.data.planCode ? (
              <>
                <Pill label={t(planTitle)} tone="neutral" />
                {trial && trialEnd && (
                  <Copy>{t('endsOn', { date: formatIstDate(trialEnd, i18n.language) })}</Copy>
                )}
              </>
            ) : (
              <Pill
                tone="warning"
                label={t(
                  access.data.code === 'TENANT_SUSPENDED'
                    ? 'accessSuspended'
                    : access.data.code === 'FORCE_DISABLED'
                      ? 'accessForcedOff'
                      : 'accessExpired',
                )}
              />
            )}
          </View>
        )}
      </Card>

      {showOperations && (
        <>
          {reminders.data && (
            <>
              <SectionTitle>{t('reminders')}</SectionTitle>
              <View style={styles.grid}>
                <MetricTile
                  value={reminders.data.newInquiries}
                  label={t('newInquiriesCount')}
                  language={i18n.language}
                  onPress={() => navigation.navigate('Inquiries')}
                />
                <MetricTile
                  value={reminders.data.quoteFollowUps}
                  label={t('quoteFollowUps')}
                  language={i18n.language}
                  onPress={() => navigation.navigate('Inquiries')}
                />
                <MetricTile
                  value={reminders.data.upcomingEvents}
                  label={t('upcomingEvents')}
                  language={i18n.language}
                  onPress={() => navigation.navigate('Calendar')}
                />
                <MetricTile
                  value={reminders.data.balancesDue}
                  label={t('balancesDue')}
                  language={i18n.language}
                  onPress={() => navigation.navigate('Calendar')}
                />
              </View>
            </>
          )}

          <View style={styles.actionList}>
            <ActionTile title={t('inquiries')} accent onPress={() => navigation.navigate('Inquiries')} />
            <ActionTile title={t('calendar')} accent onPress={() => navigation.navigate('Calendar')} />
            <ActionTile title={t('customerList')} onPress={() => navigation.navigate('Customers')} />
            <ActionTile title={t('menu')} onPress={() => navigation.navigate('Menu')} />
            <ActionTile title={t('businessProfile')} onPress={() => navigation.navigate('BusinessProfile')} />
            {access.data?.features.some(({ feature }) => feature === 'STAFF_SCHEDULING') && (
              <ActionTile title={t('staffList')} onPress={() => navigation.navigate('Staff')} />
            )}
          </View>
        </>
      )}

      <View style={styles.actionList}>
        {showTeam && <ActionTile title={t('team')} onPress={() => navigation.navigate('Team')} />}
        {tenant.role === UserRole.STAFF && access.data?.code !== 'TENANT_SUSPENDED' && (
          <ActionTile title={t('assignedEvents')} accent onPress={() => navigation.navigate('Assigned')} />
        )}
        <ActionTile title={t('more')} onPress={() => navigation.navigate('Settings')} />
      </View>
    </Screen>
  );
}

export function SettingsScreen({ navigation }: NativeStackScreenProps<Routes, 'Settings'>) {
  const { t } = useTranslation();
  const session = useSession();
  const { act, running, error } = useAction();
  const [pendingLanguage, setPendingLanguage] = useState(false);
  return (
    <Screen>
      <Heading>{t('more')}</Heading>
      <LanguageSelection
        pick={(language) => {
          void act(async () => {
            setPendingLanguage(!(await session.setLanguage(language)));
          });
        }}
      />
      {pendingLanguage && <Copy>{t('languageSave')}</Copy>}
      <Button
        label={t('switchBusiness')}
        action={() => navigation.navigate('Businesses')}
        disabled={running}
        secondary
      />
      <Button label={t('signOut')} action={() => { void act(() => session.signOut()); }} disabled={running} secondary />
      <Button
        label={t('signOutEverywhere')}
        action={() => { void act(() => session.signOut(true)); }}
        disabled={running}
        secondary
      />
      <Problem error={error} />
    </Screen>
  );
}

interface Member {
  userId: string;
  fullName: string;
  role: UserRole;
  phone: string;
  status: string;
}

export function TeamScreen() {
  const { t } = useTranslation();
  const session = useSession();
  const tenant = session.profile?.activeTenant;
  const { act, running, error, setError } = useAction();
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>(UserRole.STAFF);
  const [invited, setInvited] = useState(false);
  const team = useQuery({
    enabled: Boolean(tenant),
    queryKey: ['team', tenant?.id],
    queryFn: () => session.request<Member[]>(`tenants/${tenant?.id}/team`),
  });

  function sendInvitation() {
    if (!tenant) return;
    const result = PhoneSchema.safeParse(phone);
    if (!result.success) {
      setError('phoneHint');
      return;
    }
    void act(async () => {
      await session.request(`tenants/${tenant.id}/invitations`, { method: 'POST', body: { phone: result.data, role } });
      setInvited(true);
      setPhone('');
    });
  }

  return (
    <Screen>
      <Heading>{t('team')}</Heading>
      {team.isPending && <Spinner />}
      {team.isError && (
        <>
          <Problem error={team.error} />
          <Button label={t('retry')} action={() => { void team.refetch(); }} />
        </>
      )}
      {team.data?.length === 0 && <Copy>{t('emptyTeam')}</Copy>}
      {team.data?.map((member) => (
        <Card key={member.userId}>
          <View style={styles.headerRow}>
            <Copy>{member.fullName || member.phone}</Copy>
            <Pill label={t(roleLabel[member.role])} />
          </View>
        </Card>
      ))}
      <Card>
        <Copy>{t('invite')}</Copy>
        <Field
          label={t('invitePhone')}
          value={phone}
          onChangeText={(value) => {
            setInvited(false);
            setPhone(value);
          }}
          keyboardType="phone-pad"
        />
        <Copy>{t('inviteRole')}</Copy>
        {(tenant?.role === UserRole.OWNER
          ? [UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN, UserRole.OWNER]
          : [UserRole.STAFF, UserRole.MANAGER]
        ).map((item) => (
          <Button key={item} label={t(roleLabel[item])} action={() => setRole(item)} secondary={item !== role} />
        ))}
        <Button label={t('invite')} action={sendInvitation} disabled={running || !phone.trim()} />
        {invited && <Copy>{t('invitationSent')}</Copy>}
        <Problem error={error} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm },
  headerText: { flex: 1, gap: spacing.xxs },
  planRow: { gap: spacing.xs, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metricTile: {
    width: '48.5%',
    minHeight: 88,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    justifyContent: 'space-between',
  },
  metricValue: { fontSize: 24, lineHeight: 32, fontWeight: '700', color: colors.primary },
  metricLabel: { fontSize: 13, lineHeight: 20, fontWeight: '500', color: colors.textSecondary },
  actionList: { gap: spacing.sm },
  actionTile: {
    minHeight: 52,
    backgroundColor: colors.surface,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionTilePrimary: { backgroundColor: colors.primary, borderColor: colors.primary },
  actionTilePrimaryPressed: { backgroundColor: colors.primaryHover, borderColor: colors.primaryHover },
  tilePressed: { backgroundColor: colors.surfaceSubtle, borderColor: colors.mutedWine },
  actionTitle: { fontSize: 15, lineHeight: 24, fontWeight: '600', color: colors.textPrimary, flex: 1 },
  actionTitlePrimary: { color: colors.textInverse },
  actionChevron: { fontSize: 22, lineHeight: 26, color: colors.mutedWine, marginLeft: spacing.sm },
});
