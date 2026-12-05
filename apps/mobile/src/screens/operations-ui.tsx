import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Text, Pressable, Switch, View, StyleSheet } from 'react-native';
import { colors, spacing } from '@caterly/ui-tokens';
import { useTranslation } from 'react-i18next';
import { useSession } from '../auth/session';
import { formatInrPaise } from '../formatters';
import { Button, Copy, Problem, RecordSkeleton } from '../ui';

export interface Listed<T> { items: T[]; total: number }
export interface PickItem { value: string; label: string }
export interface RecordSummary { id: string; name: string }

export function useScopedQuery<T>(path: string, enabled = true) {
  const session = useSession();
  const tenant = session.profile?.activeTenant?.id;
  return useQuery({
    enabled: Boolean(tenant) && enabled, queryKey: ['operation', tenant, path],
    queryFn: () => session.request<T>(path),
  });
}

export function QueryState({ pending, error, retry, children }: {
  pending: boolean; error: unknown; retry: () => void; children: ReactNode;
}) {
  const { t } = useTranslation();
  if (pending) return <RecordSkeleton />;
  if (error) return <><Problem error={error} /><Button label={t('retry')} action={retry} /></>;
  return children;
}

export function Choice({ label, selected, options, onSelect }: {
  label: string; selected: string; options: PickItem[]; onSelect: (selected: string) => void;
}) {
  return <View style={styles.group} accessibilityLabel={label}>
    <Copy>{label}</Copy>
    <View style={styles.choices}>{options.map((item) => <Pressable key={item.value} accessibilityRole="button" accessibilityState={{ selected: item.value === selected }}
      onPress={() => onSelect(item.value)} style={({ pressed }) => [styles.option, item.value === selected && styles.chosen, pressed && styles.pressed]}>
      <Text style={[styles.optionLabel, item.value === selected && styles.chosenLabel]}>{item.label}</Text>
    </Pressable>)}</View>
  </View>;
}

export function Tick({ label, value, onChange, readOnly = false }: { label: string; value: boolean; onChange: (value: boolean) => void; readOnly?: boolean }) {
  return <View style={styles.toggle}>
    <Text style={styles.label}>{label}</Text>
    <Switch accessibilityLabel={label} value={value} disabled={readOnly} onValueChange={onChange} trackColor={{ true: colors.primary }} />
  </View>;
}

export function paise(value: string): number {
  const input = value.trim().replace(',', '.');
  if (!input) return 0;
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(input)) return Number.NaN;
  const [rupees, remainder = ''] = input.split('.');
  return Number(rupees) * 100 + Number(remainder.padEnd(2, '0'));
}

export function useMoney() {
  const { i18n } = useTranslation();
  return (value: number) => formatInrPaise(value, i18n.language);
}

export function toChoices(records: RecordSummary[] | undefined): PickItem[] {
  return records?.map(({ id, name }) => ({ value: id, label: name })) ?? [];
}

export const inquiryLabels: Record<string, string> = {
  NEW_INQUIRY: 'newInquiry', QUOTATION_SENT: 'quoteSent', NEGOTIATION: 'negotiation',
  AWAITING_CONFIRMATION: 'awaiting', CONFIRMED: 'confirmed', CANCELLED: 'cancelled',
};
export const inquiryTones: Record<string, 'info' | 'brand' | 'warning' | 'success' | 'neutral'> = {
  NEW_INQUIRY: 'info', QUOTATION_SENT: 'brand', NEGOTIATION: 'warning', AWAITING_CONFIRMATION: 'warning', CONFIRMED: 'success', CANCELLED: 'neutral',
};
export const bookingTones: Record<string, 'brand' | 'info' | 'success' | 'neutral'> = {
  CONFIRMED: 'brand', IN_PROGRESS: 'info', COMPLETED: 'success', CANCELLED: 'neutral',
};
export const bookingLabels: Record<string, string> = { CONFIRMED: 'confirmed', IN_PROGRESS: 'inProgress', COMPLETED: 'completed', CANCELLED: 'cancelled' };

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  choices: { flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap', gap: spacing.xs },
  option: { maxWidth: '100%', minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: 22, borderWidth: 1, borderColor: colors.borderStrong, justifyContent: 'center', backgroundColor: colors.surface },
  chosen: { backgroundColor: colors.primaryHover, borderColor: colors.primaryHover },
  optionLabel: { fontSize: 14, lineHeight: 22, color: colors.textPrimary },
  chosenLabel: { color: colors.ivory, fontWeight: '600' },
  pressed: { opacity: 0.8 },
  toggle: { display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.base },
  label: { flex: 1, color: colors.textPrimary, fontSize: 15, lineHeight: 24 },
});
