import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { colors, spacing } from '@caterly/ui-tokens';
import { useRef, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../api';
import { useSession } from '../auth/session';
import {
  formatFullDateLabelUtc,
  formatIstDate,
  formatMonthYearUtc,
  formatNumber,
  formatWeekdayNarrowUtc,
} from '../formatters';
import { requestKey } from '../request-key';
import { Amount, Button, Card, Copy, EmptyState, Field, Heading, Pill, Problem, Screen, SectionTitle } from '../ui';
import { useAction, type Routes } from './auth';
import { Choice, QueryState, Tick, bookingLabels, bookingTones, paise, toChoices, useMoney, useScopedQuery, type Listed, type RecordSummary } from './operations-ui';

interface Booking {
  id: string; eventDate: string; timeSlot: string | null; venue: string | null; status: string; totalPaise: number;
}
interface BookingDetails extends Booking {
  balancePaise: number; paidPaise: number; conflict: boolean; customer: { name: string; phone: string };
  tasks: Array<{ id: string; label: string; completedAt: string | null }>;
  payments: Array<{ id: string; amountPaise: number; paymentType: string; method: string; reference: string | null; createdAt: string }>;
  staff: RecordSummary[];
}
interface Access { planCode: string | null; features: Array<{ feature: string }> }
const paymentTypes: Record<string, string> = {
  ADVANCE: 'advance', PARTIAL: 'partial', FINAL: 'final', REFUND: 'refund', ADJUSTMENT: 'adjustment',
};
const methods: Record<string, string> = { UPI: 'upi', CASH: 'cash', BANK_TRANSFER: 'bankTransfer', CHEQUE: 'cheque' };

export function CalendarScreen({ navigation }: NativeStackScreenProps<Routes, 'Calendar'>) {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const [month, setMonth] = useState(() => {
    const now = new Date(Date.now() + 19800000);
    return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  });
  const [day, setDay] = useState('');
  const [page, setPage] = useState(1);
  const year = new Date(month).getUTCFullYear();
  const monthNumber = new Date(month).getUTCMonth();
  const monthKey = new Date(month).toISOString().slice(0, 7);
  const monthLength = new Date(Date.UTC(year, monthNumber + 1, 0)).getUTCDate();
  const offset = new Date(month).getUTCDay();
  const cells = Math.ceil((monthLength + offset) / 7) * 7;
  const list = useScopedQuery<Listed<Booking>>(`bookings?page=${page}&pageSize=20&month=${monthKey}${day ? `&day=${day}` : ''}`);

  function move(delta: number) {
    setMonth(Date.UTC(year, monthNumber + delta, 1));
    setDay('');
    setPage(1);
  }

  return <Screen><Heading>{t('calendar')}</Heading>
    <Card>
      <View style={calendarStyles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('previousMonth')} onPress={() => move(-1)} style={calendarStyles.arrow}>
          <Text style={calendarStyles.month}>‹</Text>
        </Pressable>
        <Text style={calendarStyles.month}>{formatMonthYearUtc(month, i18n.language)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('nextMonth')} onPress={() => move(1)} style={calendarStyles.arrow}>
          <Text style={calendarStyles.month}>›</Text>
        </Pressable>
      </View>
      <View style={calendarStyles.grid}>
        {Array.from({ length: 7 }, (_, index) => (
          <View key={index} style={calendarStyles.cell}><Text style={calendarStyles.label}>{formatWeekdayNarrowUtc(Date.UTC(2026, 0, 4 + index), i18n.language)}</Text></View>
        ))}
        {Array.from({ length: cells }, (_, index) => {
          const date = index - offset + 1;
          if (date < 1 || date > monthLength) return <View key={index} style={calendarStyles.cell} />;
          const instant = Date.UTC(year, monthNumber, date);
          const key = new Date(instant).toISOString().slice(0, 10);
          return <Pressable key={index} accessibilityRole="button" accessibilityLabel={formatFullDateLabelUtc(instant, i18n.language)}
            accessibilityState={{ selected: day === key }} onPress={() => { setDay(day === key ? '' : key); setPage(1); }}
            style={[calendarStyles.cell, day === key && calendarStyles.selected]}>
            <Text style={[calendarStyles.label, day === key && calendarStyles.selectedLabel]}>{formatNumber(date, i18n.language)}</Text>
          </Pressable>;
        })}
      </View>
      {day && <Button label={t('wholeMonth')} secondary action={() => { setDay(''); setPage(1); }} />}
    </Card>
    <QueryState pending={list.isPending} error={list.error} retry={() => { void list.refetch(); }}>
      {list.data?.items.length === 0 && <EmptyState>{t('emptyRecords')}</EmptyState>}
      {list.data?.items.map((booking) => <Card key={booking.id} variant="row">
        <Copy>{booking.eventDate}{booking.timeSlot ? ` · ${booking.timeSlot}` : ''}</Copy>
        <Pill label={t(bookingLabels[booking.status])} tone={bookingTones[booking.status]} />
        <Amount>{money(booking.totalPaise)}</Amount>
        {booking.venue && <Copy>{booking.venue}</Copy>}
        <Button label={t('booking')} action={() => navigation.navigate('Booking', { id: booking.id })} secondary />
      </Card>)}
      {page > 1 && <Button label={t('back')} action={() => setPage(page - 1)} secondary />}
      {list.data && list.data.total > page * 20 && <Button label={t('continue')} action={() => setPage(page + 1)} secondary />}
    </QueryState>
  </Screen>;
}

export function BookingScreen({ route }: NativeStackScreenProps<Routes, 'Booking'>) {
  const path = `bookings/${route.params.id}`;
  const lookup = useScopedQuery<BookingDetails>(path);

  return <Screen>
    <QueryState pending={lookup.isPending} error={lookup.error} retry={() => { void lookup.refetch(); }}>
      {lookup.data && <BookingEditor path={path} booking={lookup.data} />}
    </QueryState>
  </Screen>;
}

function BookingEditor({ path, booking }: { path: string; booking: BookingDetails }) {
  const { t, i18n } = useTranslation();
  const { profile, request } = useSession();
  const money = useMoney();
  const cache = useQueryClient();
  const { act, error, running } = useAction();
  const [task, setTask] = useState('');
  const [staffId, setStaff] = useState('');
  const [allowOverlap, setOverlap] = useState(false);
  const tenant = profile?.activeTenant?.id;
  const access = useScopedQuery<Access>(`tenants/${tenant}/entitlements`);
  const plan = access.data?.planCode;
  const has = (feature: string) => Boolean(access.data?.features.some((entry) => entry.feature === feature));
  const isOpen = ['CONFIRMED', 'IN_PROGRESS'].includes(booking.status);
  const roster = useScopedQuery<Listed<RecordSummary>>('staff?pageSize=50', has('STAFF_SCHEDULING') && isOpen);
  const templates = useScopedQuery<Listed<RecordSummary>>('checklist/templates?pageSize=30', has('CHECKLISTS') && isOpen);

  function mutate(suffix: string, method: string, body: object, after?: () => void) {
    void act(async () => {
      try {
        await request(`${path}/${suffix}`, { method, body });
      } catch (error) {
        if (error instanceof ApiError && error.code === 'STAFF_OVERLAP') setOverlap(true);
        throw error;
      }
      await cache.invalidateQueries({ queryKey: ['operation'] });
      after?.();
    });
  }

  function status(value: string, label: string) {
    Alert.alert(t(label), undefined, [
      { text: t('back'), style: 'cancel' },
      { text: t(label), onPress: () => mutate('status', 'PATCH', { status: value }) },
    ]);
  }

  return <>
    <Card>
      <Pill label={t(bookingLabels[booking.status])} tone={bookingTones[booking.status]} />
      <Heading>{booking.customer.name}</Heading>
      <Copy>{booking.eventDate}{booking.timeSlot ? ` · ${booking.timeSlot}` : ''}</Copy>
      {booking.venue && <Copy>{booking.venue}</Copy>}
      {booking.conflict && <Pill label={t('conflict')} tone="warning" />}
      <View style={calendarStyles.contactActions}>
        <Button label={t('callCustomer')} quiet action={() => { void act(() => Linking.openURL(`tel:${booking.customer.phone}`)); }} />
        <Button label={t('messageCustomer')} quiet action={() => { void act(() => Linking.openURL(`https://wa.me/${booking.customer.phone.replace('+', '')}`)); }} />
        {booking.venue && <Button label={t('map')} quiet action={() => { void act(() => Linking.openURL(
            `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.venue ?? '')}`)); }} />}
      </View>
      {plan && booking.status === 'CONFIRMED' && <Button label={t('startEvent')} disabled={running} action={() => status('IN_PROGRESS', 'startEvent')} />}
      {plan && booking.status === 'IN_PROGRESS' && <Button label={t('closeEvent')} disabled={running} action={() => status('COMPLETED', 'closeEvent')} />}
      {plan && isOpen && <Button label={t('cancelBooking')} secondary disabled={running} action={() => status('CANCELLED', 'cancelBooking')} />}
    </Card>
    <Card variant="accent">
      <Copy>{t('balance')}</Copy>
      <Amount prominent>{money(booking.balancePaise)}</Amount>
      <View style={calendarStyles.ledgerLine}><Copy>{t('total')}</Copy><Amount>{money(booking.totalPaise)}</Amount></View>
      <View style={calendarStyles.ledgerLine}><Copy>{t('received')}</Copy><Amount>{money(booking.paidPaise)}</Amount></View>
    </Card>
    <SectionTitle>{t('payments')}</SectionTitle>
    {booking.payments.length === 0 && <EmptyState>{t('emptyRecords')}</EmptyState>}
    {booking.payments.map((entry) => <Card key={entry.id} variant="row">
      <View style={calendarStyles.ledgerLine}>
        <Copy>{t(paymentTypes[entry.paymentType])} · {t(methods[entry.method])}</Copy>
        <Amount>{money(entry.amountPaise)}</Amount>
      </View>
      <Copy>{formatIstDate(entry.createdAt, i18n.language)}</Copy>
      {entry.reference && <Copy>{entry.reference}</Copy>}
    </Card>)}
    {plan && <PaymentEditor path={path} cancelled={booking.status === 'CANCELLED'} />}
    {(has('CHECKLISTS') || booking.tasks.length > 0) && <>
      <SectionTitle>{t('checklist')}</SectionTitle>
      {booking.tasks.map((entry) => <Tick key={entry.id} label={entry.label} value={Boolean(entry.completedAt)} readOnly={!has('CHECKLISTS') || !isOpen} onChange={(done) => {
        if (has('CHECKLISTS') && isOpen) mutate(`checklist/${entry.id}`, 'PATCH', { done });
      }} />)}
      {has('CHECKLISTS') && isOpen && <Card>
        <QueryState pending={templates.isPending} error={templates.error} retry={() => { void templates.refetch(); }}>
          {templates.data && templates.data.items.length > 0 && <Choice label={t('checklistTemplates')} selected=""
            options={toChoices(templates.data.items)} onSelect={(id) => {
              const chosen = templates.data.items.find((item) => item.id === id);
              if (chosen) setTask(chosen.name);
            }} />}
        </QueryState>
        <Field label={t('task')} value={task} onChangeText={setTask} />
        <Button label={t('addTask')} disabled={running || !task.trim()} action={() => mutate('checklist', 'POST', { label: task }, () => setTask(''))} />
        <Button label={t('saveTemplate')} secondary disabled={running || !task.trim()} action={() => {
          void act(async () => { await request('checklist/templates', { method: 'POST', body: { name: task } }); await templates.refetch(); });
        }} />
      </Card>}
    </>}
    {(has('STAFF_SCHEDULING') || booking.staff.length > 0) && <>
      <SectionTitle>{t('assigned')}</SectionTitle>
      {booking.staff.map((entry) => <Copy key={entry.id}>{entry.name}</Copy>)}
      {has('STAFF_SCHEDULING') && isOpen && <Card>
        <QueryState pending={roster.isPending} error={roster.error} retry={() => { void roster.refetch(); }}>
          <Choice label={t('assign')} selected={staffId} onSelect={(value) => { setStaff(value); setOverlap(false); }}
            options={toChoices(roster.data?.items.filter((entry) => !booking.staff.some(({ id }) => id === entry.id)))} />
        </QueryState>
        {allowOverlap && <Copy>{t('staffConflict')}</Copy>}
        <Button label={t(allowOverlap ? 'allowOverlap' : 'assign')} disabled={running || !staffId} action={() => mutate('staff', 'POST',
          { staffId, allowOverlap }, () => { setStaff(''); setOverlap(false); })} />
      </Card>}
    </>}
    <Problem error={error} />
  </>;
}

function PaymentEditor({ path, cancelled }: { path: string; cancelled: boolean }) {
  const { t } = useTranslation();
  const { request } = useSession();
  const cache = useQueryClient();
  const { act, running, error, setError } = useAction();
  const [type, setType] = useState(cancelled ? 'REFUND' : 'PARTIAL');
  const [method, setMethod] = useState('UPI');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [subtractAdjustment, setSubtract] = useState(false);
  const last = useRef({ body: '', key: '' });

  function record() {
    const amountPaise = paise(amount);
    if (!amountPaise) { setError('invalidPayment'); return; }
    const body = { amountPaise, paymentType: type, method, reference, subtractAdjustment };
    const encoded = JSON.stringify(body);
    if (encoded !== last.current.body) last.current = { body: encoded, key: requestKey() };
    void act(async () => {
      await request(`${path}/payments`, { method: 'POST', body, key: last.current.key });
      last.current = { body: '', key: '' };
      setAmount(''); setReference('');
      await cache.invalidateQueries({ queryKey: ['operation'] });
    });
  }

  return <Card>
    <SectionTitle>{t('recordPayment')}</SectionTitle>
    <Choice label={t('paymentType')} selected={type} options={Object.entries(paymentTypes)
      .filter(([value]) => !cancelled || value === 'REFUND').map(([value, key]) => ({ value, label: t(key) }))} onSelect={setType} />
    <Choice label={t('paymentMethod')} selected={method} options={Object.entries(methods)
      .map(([value, key]) => ({ value, label: t(key) }))} onSelect={setMethod} />
    <Field label={t('amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
    <Field label={t('reference')} value={reference} onChangeText={setReference} />
    {type === 'ADJUSTMENT' && <Tick label={t('subtractAdjustment')} value={subtractAdjustment} onChange={setSubtract} />}
    <Button label={t('savePayment')} action={record} disabled={running || !amount} />
    <Problem error={error} />
  </Card>;
}

export function AssignedEventsScreen() {
  const { t } = useTranslation();
  const { request } = useSession();
  const { act, running, error } = useAction();
  const events = useScopedQuery<Array<Pick<BookingDetails, 'id' | 'eventDate' | 'timeSlot' | 'venue' | 'status' | 'tasks'>>>('assigned-events');
  return <Screen>
    <Heading>{t('assignedEvents')}</Heading>
    <QueryState pending={events.isPending} error={events.error} retry={() => { void events.refetch(); }}>
      {events.data?.length === 0 && <EmptyState>{t('emptyRecords')}</EmptyState>}
      {events.data?.map((event) => <Card key={event.id}>
        <SectionTitle>{event.eventDate}{event.timeSlot ? ` · ${event.timeSlot}` : ''}</SectionTitle>
        <Pill label={t(bookingLabels[event.status])} tone={bookingTones[event.status]} />
        {event.venue && <Copy>{event.venue}</Copy>}
        {event.tasks.map((task) => <Tick key={task.id} label={task.label} value={Boolean(task.completedAt)} onChange={(done) => {
          if (running) return;
          void act(async () => {
            await request(`bookings/${event.id}/checklist/${task.id}`, { method: 'PATCH', body: { done } });
            await events.refetch();
          });
        }} />)}
      </Card>)}
    </QueryState>
    <Problem error={error} />
  </Screen>;
}

const calendarStyles = StyleSheet.create({
  contactActions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.sm },
  ledgerLine: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.sm },
  month: { color: colors.ivory, fontSize: 18, lineHeight: 28, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
  header: { backgroundColor: colors.primaryHover, borderBottomWidth: 2, borderBottomColor: colors.antiqueGold, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.28%', minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  arrow: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 16, color: colors.textPrimary, lineHeight: 24 },
  selected: { backgroundColor: colors.primary },
  selectedLabel: { color: colors.textInverse, fontWeight: '700' },
});
