import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Alert, Platform } from 'react-native';
import NativeShare from 'react-native-share';
import { useTranslation } from 'react-i18next';
import { useSession } from '../auth/session';
import { requestKey } from '../request-key';
import { Amount, Button, Card, Copy, EmptyState, Field, Heading, Pill, Problem, Screen, SectionTitle } from '../ui';
import { useAction, type Routes } from './auth';
import {
  Choice, QueryState, inquiryLabels, inquiryTones, paise, toChoices, useMoney, useScopedQuery,
  type Listed, type RecordSummary,
} from './operations-ui';

interface Inquiry {
  id: string; customerName: string; customerId: string; packageId: string | null;
  eventDate: string; guestCount: number; eventType: string; status: string; source: string; timeSlot?: string; venue?: string; notes?: string;
}
interface Quote {
  id: string; version: number; totalPaise: number;
  snapshot: { lines: Array<{ label: string; quantity: number; linePaise: number }>; discountPaise: number; taxPaise: number };
}
const sources: Record<string, string> = {
  PHONE: 'sourcePhone', WHATSAPP: 'sourceWhatsApp', WALK_IN: 'sourceWalk', REFERRAL: 'sourceReferral', WEB: 'sourceWeb', QR: 'sourceQr',
};

export function InquiriesScreen({ navigation }: NativeStackScreenProps<Routes, 'Inquiries'>) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const list = useScopedQuery<Listed<Inquiry>>(`inquiries?page=${page}&pageSize=15${status ? `&status=${status}` : ''}`);

  return <Screen><Heading>{t('inquiries')}</Heading>
    {editing ? <NewInquiry onCancel={() => setEditing(false)} onCustomer={() => navigation.navigate('Customers')}
      created={(id) => { setEditing(false); navigation.navigate('Inquiry', { id }); }} /> : <>
      <Button label={t('createInquiry')} action={() => setEditing(true)} />
      <Choice label={t('inquiries')} selected={status}
        options={[{ value: '', label: t('all') }, ...Object.entries(inquiryLabels).map(([value, key]) => ({ value, label: t(key) }))]}
        onSelect={(value) => { setStatus(value); setPage(1); }} />
      <QueryState pending={list.isPending} error={list.error} retry={() => { void list.refetch(); }}>
        {list.data?.items.length === 0 && <EmptyState>{t('emptyRecords')}</EmptyState>}
        {list.data?.items.map((item) => <Card key={item.id} variant="row">
          <SectionTitle>{item.customerName}</SectionTitle>
          <Copy>{item.eventType} · {item.eventDate}</Copy>
          <Pill label={t(inquiryLabels[item.status])} tone={inquiryTones[item.status]} />
          <Button label={t('inquiry')} action={() => navigation.navigate('Inquiry', { id: item.id })} quiet />
        </Card>)}
        {page > 1 && <Button label={t('back')} action={() => setPage(page - 1)} secondary />}
        {list.data && list.data.total > page * 15 && <Button label={t('continue')} action={() => setPage(page + 1)} secondary />}
      </QueryState>
    </>}
  </Screen>;
}

function NewInquiry({ onCancel, onCustomer, created, initial }: {
  onCancel: () => void; onCustomer: () => void; created: (id: string) => void; initial?: Inquiry;
}) {
  const { t } = useTranslation();
  const { request } = useSession();
  const cache = useQueryClient();
  const { act, running, error } = useAction();
  const [search, setSearch] = useState('');
  const [customerId, setCustomer] = useState(initial?.customerId ?? '');
  const [packageId, setPackage] = useState(initial?.packageId ?? '');
  const [source, setSource] = useState(initial?.source ?? 'PHONE');
  const [form, setForm] = useState({
    eventDate: initial?.eventDate ?? '', eventType: initial?.eventType ?? '', guestCount: initial ? String(initial.guestCount) : '',
    timeSlot: initial?.timeSlot ?? '', venue: initial?.venue ?? '', notes: initial?.notes ?? '',
  });
  const last = useRef({ payload: '', key: '' });
  const customers = useScopedQuery<Listed<RecordSummary>>(`customers?pageSize=20&search=${encodeURIComponent(search)}`, !initial);
  const packages = useScopedQuery<Listed<RecordSummary>>('menu/packages?pageSize=40');

  function save() {
    const body = { ...form, customerId, packageId: packageId || null, source, guestCount: Number(form.guestCount) };
    const payload = JSON.stringify(body);
    if (last.current.payload !== payload) last.current = { payload, key: requestKey() };
    void act(async () => {
      const result = await request<Inquiry>(initial ? `inquiries/${initial.id}` : 'inquiries', {
        method: initial ? 'PUT' : 'POST', body, key: initial ? undefined : last.current.key,
      });
      await cache.invalidateQueries({ queryKey: ['operation'] });
      created(result.id);
    });
  }

  return <Card>
    <SectionTitle>{t(initial ? 'edit' : 'createInquiry')}</SectionTitle>
    {!initial && <SectionTitle>{t('customerDetails')}</SectionTitle>}
    {!initial && <Field label={t('search')} value={search} onChangeText={setSearch} />}
    {!initial && <QueryState pending={customers.isPending} error={customers.error} retry={() => { void customers.refetch(); }}>
      <Choice label={t('chooseCustomer')} selected={customerId} options={toChoices(customers.data?.items)} onSelect={setCustomer} />
      {customers.data?.items.length === 0 && <Button label={t('customerList')} action={onCustomer} secondary />}
    </QueryState>}
    <SectionTitle>{t('eventDetails')}</SectionTitle>
    {(['eventDate', 'eventType', 'guestCount', 'timeSlot', 'venue', 'notes'] as const).map((key) =>
      <Field key={key} label={t(key === 'notes' ? 'note' : key)} value={form[key]}
        onChangeText={(value) => setForm({ ...form, [key]: value })} keyboardType={key === 'guestCount' ? 'number-pad' : 'default'} />)}
    <Choice label={t('choosePackage')} selected={packageId}
      options={[{ value: '', label: t('noPackage') }, ...toChoices(packages.data?.items)]} onSelect={setPackage} />
    {!initial && <Choice label={t('source')} selected={source} options={['PHONE', 'WHATSAPP', 'WALK_IN', 'REFERRAL']
      .map((value) => ({ value, label: t(sources[value]) }))} onSelect={setSource} />}
    <Button label={t('save')} action={save} disabled={running || !customerId || !form.eventDate || !form.eventType || !form.guestCount} />
    <Button label={t('cancel')} action={onCancel} secondary disabled={running} />
    <Problem error={error} />
  </Card>;
}

export function InquiryScreen({ navigation, route }: NativeStackScreenProps<Routes, 'Inquiry'>) {
  const { t } = useTranslation();
  const { request } = useSession();
  const money = useMoney();
  const cache = useQueryClient();
  const { act, running, error } = useAction();
  const [creating, setCreating] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState<Quote | null>(null);
  const [editing, setEditing] = useState(false);
  const path = `inquiries/${route.params.id}`;
  const inquiry = useScopedQuery<Inquiry>(path);
  const quotes = useScopedQuery<Quote[]>(`${path}/quotations`);
  const state = inquiry.data?.status;
  const open = state && !['CONFIRMED', 'CANCELLED'].includes(state);
  const statuses: Record<string, string[]> = {
    NEW_INQUIRY: ['NEGOTIATION'], QUOTATION_SENT: ['NEGOTIATION', 'AWAITING_CONFIRMATION'],
    NEGOTIATION: ['AWAITING_CONFIRMATION'], AWAITING_CONFIRMATION: ['NEGOTIATION'],
  };

  function status(next: string) {
    void act(async () => {
      await request(`${path}/status`, { method: 'PATCH', body: { status: next } });
      await cache.invalidateQueries({ queryKey: ['operation'] });
    });
  }

  return <Screen><Heading>{t('inquiry')}</Heading>
    <QueryState pending={inquiry.isPending} error={inquiry.error} retry={() => { void inquiry.refetch(); }}>
      {inquiry.data && <Card>
        <Pill label={t(inquiryLabels[inquiry.data.status])} tone={inquiryTones[inquiry.data.status]} />
        <SectionTitle>{inquiry.data.customerName}</SectionTitle>
        <Copy>{inquiry.data.eventType} · {inquiry.data.eventDate}</Copy>
        <Copy>{t('guestCount')} · {inquiry.data.guestCount}</Copy>
        <Copy>{t('source')} · {t(sources[inquiry.data.source])}</Copy>
        {inquiry.data.venue && <Copy>{inquiry.data.venue}</Copy>}
        {inquiry.data.notes && <Copy>{inquiry.data.notes}</Copy>}
        {open && <Button label={t('edit')} disabled={running} secondary action={() => setEditing(true)} />}
        {(statuses[inquiry.data.status] ?? []).map((next) => <Button key={next} label={t(inquiryLabels[next])}
          disabled={running} action={() => status(next)} secondary />)}
        {open && <Button label={t('cancel')} disabled={running} action={() => Alert.alert(t('cancel'), undefined,
          [{ text: t('back'), style: 'cancel' }, { text: t('cancel'), style: 'destructive', onPress: () => status('CANCELLED') }])} secondary />}
      </Card>}
    </QueryState>
    {editing && open && inquiry.data && <NewInquiry initial={inquiry.data} onCancel={() => setEditing(false)}
      onCustomer={() => navigation.navigate('Customers')} created={() => setEditing(false)} />}
    <Heading>{t('quotes')}</Heading>
    <QueryState pending={quotes.isPending} error={quotes.error} retry={() => { void quotes.refetch(); }}>
      {quotes.data?.length === 0 && <EmptyState>{t('emptyRecords')}</EmptyState>}
      {quotes.data?.map((quote) => <Card key={quote.id} variant="row">
        <SectionTitle>{t('quoteVersion', { version: quote.version })}</SectionTitle>
        <Amount>{money(quote.totalPaise)}</Amount>
        {quote.snapshot.lines.map((line, index) => <Copy key={`${line.label}-${index}`}>{line.label} × {line.quantity} · {money(line.linePaise)}</Copy>)}
        <Button label={t('sharing')} secondary disabled={running} action={() => {
          void act(async () => {
            const pdf = await request<{ filename: string; dataUrl: string }>(`quotations/${quote.id}/pdf?format=base64`);
            // iOS uses the supplied name as-is. Android appends the MIME extension.
            const filename = Platform.OS === 'ios' ? pdf.filename : pdf.filename.replace(/\.pdf$/i, '');
            await NativeShare.open({ url: pdf.dataUrl, type: 'application/pdf', filename, failOnCancel: false });
          });
        }} />
        {open && <>
          <Button label={t('markSent')} secondary disabled={running} action={() => {
            void act(async () => { await request(`quotations/${quote.id}/sent`, { method: 'POST' }); await cache.invalidateQueries({ queryKey: ['operation'] }); });
          }} />
          <Button label={t('confirmBooking')} action={() => { setSelectedQuote(quote); setConfirming(true); }} />
        </>}
      </Card>)}
    </QueryState>
    {open && inquiry.data && (creating ? <QuoteEditor path={path} inquiry={inquiry.data} close={() => setCreating(false)} />
      : <Button label={t('newQuote')} action={() => setCreating(true)} />)}
    {open && (confirming ? <Confirmation path={path} quote={selectedQuote} close={() => setConfirming(false)}
      completed={(id) => { setConfirming(false); navigation.navigate('Booking', { id }); }} />
      : <Button label={t('confirmBooking')} action={() => { setSelectedQuote(null); setConfirming(true); }} secondary />)}
    <Problem error={error} />
  </Screen>;
}

function QuoteEditor({ path, inquiry, close }: { path: string; inquiry: Inquiry; close: () => void }) {
  const { t } = useTranslation();
  const { request } = useSession();
  const cache = useQueryClient();
  const { act, running, error, setError } = useAction();
  const [packageId, setPackage] = useState(inquiry.packageId ?? '');
  const [form, setForm] = useState({ guestCount: String(inquiry.guestCount), price: '', charge: '', discount: '', tax: '', validUntil: '', terms: '' });
  const [addOns, setAddOns] = useState<Record<string, string>>({});
  const packages = useScopedQuery<Listed<RecordSummary>>('menu/packages?pageSize=40');
  const items = useScopedQuery<Listed<RecordSummary & { isAddOn: boolean }>>('menu/items?pageSize=60');

  function save() {
    const price = paise(form.price);
    const charge = paise(form.charge);
    const discount = paise(form.discount);
    const tax = paise(form.tax);
    const addOnLines = Object.entries(addOns).filter(([, quantity]) => quantity.trim() !== '')
      .map(([itemId, quantity]) => ({ itemId, quantity: Number(quantity) }));
    if ([price, charge, discount, tax].some(Number.isNaN)) { setError('invalid'); return; }
    void act(async () => {
      await request(`${path}/quotations`, { method: 'POST', body: {
        guestCount: Number(form.guestCount), packageId: packageId || null, unitPaise: packageId ? undefined : price,
        charges: charge ? [{ label: t('charge').replace(/ \(₹\)$/, ''), amountPaise: charge }] : [], addOns: addOnLines,
        discountPaise: discount, taxBps: tax, validUntil: form.validUntil, terms: form.terms,
      } });
      await cache.invalidateQueries({ queryKey: ['operation'] });
      close();
    });
  }

  return <Card>
    <SectionTitle>{t('newQuote')}</SectionTitle>
    <Choice label={t('choosePackage')} selected={packageId} onSelect={setPackage}
      options={[{ value: '', label: t('noPackage') }, ...toChoices(packages.data?.items)]} />
    {(['guestCount', 'price', 'charge', 'discount', 'tax', 'validUntil', 'terms'] as const)
      .filter((key) => key !== 'price' || !packageId).map((key) => <Field key={key} label={t(key)} value={form[key]}
        onChangeText={(value) => setForm({ ...form, [key]: value })}
        keyboardType={key === 'validUntil' || key === 'terms' ? 'default' : 'decimal-pad'} />)}
    {items.data?.items.filter((item) => item.isAddOn).map((item) => <Field key={item.id} label={item.name}
      value={addOns[item.id] ?? ''} keyboardType="number-pad" onChangeText={(value) => setAddOns({ ...addOns, [item.id]: value })} />)}
    <Button label={t('save')} action={save} disabled={running || !form.guestCount || !form.validUntil || (!packageId && !form.price)} />
    <Button label={t('cancel')} action={close} disabled={running} secondary />
    <Problem error={error} />
  </Card>;
}

function Confirmation({ path, quote, close, completed }: { path: string; quote: Quote | null; close: () => void; completed: (id: string) => void }) {
  const { t } = useTranslation();
  const { request } = useSession();
  const money = useMoney();
  const cache = useQueryClient();
  const { act, error, setError, running } = useAction();
  const [total, setTotal] = useState('');
  const [advance, setAdvance] = useState('');
  const [method, setMethod] = useState('UPI');
  const key = useRef(requestKey());

  function confirm() {
    const totalPaise = paise(total);
    const amountPaise = paise(advance);
    if (Number.isNaN(totalPaise) || Number.isNaN(amountPaise)) { setError('invalid'); return; }
    void act(async () => {
      const booking = await request<{ id: string }>(`${path}/convert`, { method: 'POST', key: key.current, body: {
        ...(quote ? { quoteId: quote.id } : { totalPaise }),
        advance: amountPaise ? { paymentType: 'ADVANCE', amountPaise, method } : undefined,
      } });
      await cache.invalidateQueries({ queryKey: ['operation'] });
      completed(booking.id);
    });
  }

  return <Card variant="accent">
    <SectionTitle>{t('confirmBooking')}</SectionTitle>
    {quote ? <Copy>{t('quoteVersion', { version: quote.version })} · {money(quote.totalPaise)}</Copy>
      : <Field label={t('bookingTotal')} value={total} onChangeText={setTotal} keyboardType="decimal-pad" />}
    <Field label={t('advanceAmount')} value={advance} onChangeText={setAdvance} keyboardType="decimal-pad" />
    {Boolean(advance) && <Choice label={t('payments')} selected={method} onSelect={setMethod}
      options={Object.entries({ UPI: 'upi', CASH: 'cash', BANK_TRANSFER: 'bankTransfer', CHEQUE: 'cheque' })
        .map(([value, key]) => ({ value, label: t(key) }))} />}
    <Button label={t('confirmBooking')} action={confirm} disabled={running || (!quote && !total)} />
    <Button label={t('cancel')} action={close} disabled={running} secondary />
    <Problem error={error} />
  </Card>;
}
