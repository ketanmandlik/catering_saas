import Clipboard from '@react-native-clipboard/clipboard';
import { businessMediaByteLimits, type BusinessMediaKind } from '@caterly/contracts';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Image, Share } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import NativeShare from 'react-native-share';
import { useTranslation } from 'react-i18next';
import { useSession } from '../auth/session';
import { Amount, Button, Card, Copy, EmptyState, Field, Heading, Problem, Screen, SectionTitle } from '../ui';
import { useAction, type Routes } from './auth';
import { Choice, QueryState, Tick, paise, toChoices, useMoney, useScopedQuery } from './operations-ui';
import type { Listed, RecordSummary } from './operations-ui';

interface Profile {
  name: string; description: string | null; tagLine: string | null; contactPhone: string;
  city: string; state: string; serviceAreas: string; whatsapp: string | null;
  showPrices: boolean; published: boolean; publicUrl: string;
}

const profileFields = [
  ['name', 'businessName'], ['contactPhone', 'contactPhone'], ['city', 'city'], ['state', 'state'],
  ['tagLine', 'tagLine'], ['description', 'description'], ['serviceAreas', 'serviceAreas'], ['whatsapp', 'whatsapp'],
] as const;

export function BusinessProfileScreen() {
  const { t } = useTranslation();
  const lookup = useScopedQuery<Profile>('business');
  return <Screen><Heading>{t('businessProfile')}</Heading>
    <QueryState pending={lookup.isPending} error={lookup.error} retry={() => { void lookup.refetch(); }}>
      {lookup.data && <>
        <BusinessEditor initial={lookup.data} update={() => { void lookup.refetch(); }} />
        <BusinessMedia />
      </>}
    </QueryState>
  </Screen>;
}

function BusinessMedia() {
  const { t } = useTranslation();
  const { request, profile } = useSession();
  const { act, running, error, setError } = useAction();
  const list = useScopedQuery<Array<{ id: string; kind: BusinessMediaKind }>>('business/media');
  const edit = ['OWNER', 'ADMIN'].includes(profile?.activeTenant?.role ?? '');

  function choose(kind: BusinessMediaKind) {
    void act(async () => {
      const photo = await launchImageLibrary({
        mediaType: 'photo', maxWidth: 800, maxHeight: 800, quality: 0.6, selectionLimit: 1, includeBase64: true,
      });
      if (photo.didCancel) return;
      const base64 = photo.assets?.[0]?.base64;
      if (!base64) { setError('invalidImage'); return; }
      const padding = base64.endsWith('==') ? 2 : Number(base64.endsWith('='));
      if (Math.floor(base64.length * 3 / 4) - padding > businessMediaByteLimits[kind]) {
        setError(kind === 'LOGO' ? 'logoTooLarge' : 'galleryPhotoTooLarge');
        return;
      }
      await request('business/media', { method: 'POST', body: { kind, base64 } });
      await list.refetch();
    });
  }

  return <Card>
    <Heading>{t('photos')}</Heading>
    <QueryState pending={list.isPending} error={list.error} retry={() => { void list.refetch(); }}>
      {list.data?.length === 0 && <EmptyState>{t('emptyRecords')}</EmptyState>}
      {list.data?.map(({ id, kind }, index) => <Card key={id} variant="row">
        <Copy>{kind === 'LOGO' ? t('logo') : t('photoNumber', { number: index + 1 })}</Copy>
        {edit && <Button label={t('removePhoto')} secondary disabled={running} action={() => Alert.alert(t('removePhoto'), undefined, [
          { text: t('cancel'), style: 'cancel' },
          { text: t('removePhoto'), style: 'destructive', onPress: () => {
            void act(async () => { await request(`business/media/${id}`, { method: 'DELETE' }); await list.refetch(); });
          } },
        ])} />}
      </Card>)}
    </QueryState>
    {edit && <>
      <Button label={t('chooseLogo')} action={() => choose('LOGO')} disabled={running} secondary />
      <Button label={t('addPhoto')} action={() => choose('GALLERY')} disabled={running} secondary />
    </>}
    <Problem error={error} />
  </Card>;
}

function BusinessEditor({ initial, update }: { initial: Profile; update: () => void }) {
  const { t } = useTranslation();
  const { request, profile } = useSession();
  const { act, running, error } = useAction();
  const [form, setForm] = useState(initial);
  const [notice, setNotice] = useState('');
  const [qr, setQr] = useState<{ dataUrl: string } | null>(null);
  const edit = ['OWNER', 'ADMIN'].includes(profile?.activeTenant?.role ?? '');

  function save() {
    void act(async () => {
      const result = await request<Profile>('business', { method: 'PUT', body: { ...form, whatsapp: form.whatsapp || null } });
      setForm(result);
      if (!result.published) setQr(null);
      setNotice('saved');
      update();
    });
  }

  return <>
    <Card><SectionTitle>{t('businessName')}</SectionTitle>
    {profileFields.map(([key, label]) => <Field key={key} label={t(label)} value={form[key] ?? ''}
      onChangeText={(text) => setForm((previous) => ({ ...previous, [key]: text }))} editable={edit}
      keyboardType={key === 'contactPhone' || key === 'whatsapp' ? 'phone-pad' : 'default'} multiline={key === 'description'} />)}
    {edit && <>
      <Tick label={t('publish')} value={form.published} onChange={(published) => setForm({ ...form, published })} />
      <Tick label={t('showPrices')} value={form.showPrices} onChange={(showPrices) => setForm({ ...form, showPrices })} />
      <Button label={t('save')} action={save} disabled={running} />
    </>}
    </Card>
    {initial.published && <Card variant="accent">
      <SectionTitle>{t('publicBookingPage')}</SectionTitle>
      <Copy>{initial.publicUrl}</Copy>
      <Button label={t('copyLink')} secondary action={() => { Clipboard.setString(initial.publicUrl); setNotice('linkCopied'); }} />
      <Button label={t('shareLink')} secondary action={() => {
        void act(() => Share.share({ message: `${initial.publicUrl}?source=whatsapp` }));
      }} />
      <Button label={t('showQr')} secondary action={() => {
        void act(async () => setQr(await request('business/qr')));
      }} />
      {qr && <>
        <Image accessibilityLabel={t('showQr')} source={{ uri: qr.dataUrl }} style={{ width: 224, height: 224, alignSelf: 'center' }} />
        <Button label={t('shareQr')} secondary action={() => {
          void act(() => NativeShare.open({ url: qr.dataUrl, filename: 'caterly-booking-qr', type: 'image/png', failOnCancel: false }));
        }} />
      </>}
    </Card>}
    {notice && <Copy>{t(notice)}</Copy>}
    <Problem error={error} />
  </>;
}

type CatalogKind = 'customers' | 'categories' | 'items' | 'packages' | 'staff';
interface CatalogRecord extends RecordSummary {
  phone?: string | null; email?: string | null; notes?: string | null; role?: string | null;
  description?: string | null; pricePaise?: number; categoryId?: string; dietaryType?: string;
  isAddOn?: boolean; isPublic?: boolean; available?: boolean; itemIds?: string[];
}

const paths: Record<CatalogKind, string> = {
  customers: 'customers', categories: 'menu/categories', items: 'menu/items', packages: 'menu/packages', staff: 'staff',
};
const titles: Record<CatalogKind, string> = {
  customers: 'customerList', categories: 'categories', items: 'items', packages: 'packages', staff: 'staffList',
};

export function CustomersScreen() { return <Catalog initial="customers" />; }
export function MenuScreen() { return <Catalog initial="categories" />; }
export function StaffScreen() { return <Catalog initial="staff" />; }

function Catalog({ initial }: { initial: CatalogKind }) {
  const { t } = useTranslation();
  const money = useMoney();
  const [kind, setKind] = useState<CatalogKind>(initial);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<CatalogRecord | 'new' | null>(null);
  const lookup = useScopedQuery<Listed<CatalogRecord>>(`${paths[kind]}?pageSize=60&search=${encodeURIComponent(search)}`);

  return <Screen>
    <Heading>{t(initial === 'categories' ? 'menu' : titles[initial])}</Heading>
    {initial === 'categories' && <Choice label={t('menu')} selected={kind} options={(['categories', 'items', 'packages'] as const)
      .map((value) => ({ value, label: t(titles[value]) }))}
      onSelect={(value) => { setKind(value as CatalogKind); setEditing(null); setSearch(''); }} />}
    {editing ? <CatalogEditor key={editing === 'new' ? `new-${kind}` : editing.id} kind={kind} record={editing === 'new' ? null : editing}
      close={() => setEditing(null)} /> : <>
      <Field label={t('search')} value={search} onChangeText={setSearch} autoCorrect={false} />
      <Button label={t('add')} action={() => setEditing('new')} />
      <QueryState pending={lookup.isPending} error={lookup.error} retry={() => { void lookup.refetch(); }}>
        {lookup.data?.items.length === 0 && <EmptyState>{t('emptyRecords')}</EmptyState>}
        {lookup.data?.items.map((row) => <Card key={row.id} variant="row">
          <SectionTitle>{row.name}</SectionTitle>
          {row.phone && <Copy>{row.phone}</Copy>}
          {row.pricePaise !== undefined && <Amount>{money(row.pricePaise)}</Amount>}
          <Button label={t('edit')} quiet action={() => setEditing(row)} />
        </Card>)}
      </QueryState>
    </>}
  </Screen>;
}

function CatalogEditor({ kind, record, close }: { kind: CatalogKind; record: CatalogRecord | null; close: () => void }) {
  const { t } = useTranslation();
  const { request } = useSession();
  const cache = useQueryClient();
  const { act, running, error, setError } = useAction();
  const [name, setName] = useState(record?.name ?? '');
  const [phone, setPhone] = useState(record?.phone ?? '');
  const [email, setEmail] = useState(record?.email ?? '');
  const [notes, setNotes] = useState(record?.notes ?? '');
  const [role, setRole] = useState(record?.role ?? '');
  const [description, setDescription] = useState(record?.description ?? '');
  const [price, setPrice] = useState(record?.pricePaise === undefined ? '' : String(record.pricePaise / 100));
  const [categoryId, setCategory] = useState(record?.categoryId ?? '');
  const [diet, setDiet] = useState(record?.dietaryType ?? 'VEG');
  const [isAddOn, setAddOn] = useState(record?.isAddOn ?? false);
  const [isPublic, setPublic] = useState(record?.isPublic ?? false);
  const [available, setAvailable] = useState(record?.available ?? true);
  const [items, setItems] = useState(record?.itemIds ?? []);
  const categories = useScopedQuery<Listed<RecordSummary>>('menu/categories?pageSize=100', kind === 'items');
  const menuItems = useScopedQuery<Listed<RecordSummary>>('menu/items?pageSize=100', kind === 'packages');

  function save(archived = false) {
    const pricePaise = paise(price);
    if ((kind === 'items' || kind === 'packages') && Number.isNaN(pricePaise)) { setError('invalid'); return; }
    const changes = {
      customers: { phone, email: email || null, notes },
      categories: {},
      items: { categoryId, description, dietaryType: diet, pricePaise, isAddOn },
      packages: { description, pricePaise, isPublic, itemIds: items },
      staff: { phone, role, available },
    }[kind];
    void act(async () => {
      await request(record ? `${paths[kind]}/${record.id}` : paths[kind], {
        method: record ? 'PUT' : 'POST', body: { name, archived, ...changes },
      });
      await cache.invalidateQueries({ queryKey: ['operation'] });
      close();
    });
  }

  return <Card>
    <SectionTitle>{t(record ? 'edit' : 'add')} · {t(titles[kind])}</SectionTitle>
    <Field label={t('name')} value={name} onChangeText={setName} />
    {(kind === 'customers' || kind === 'staff') && <Field label={t('phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />}
    {kind === 'customers' && <>
      <Field label={t('email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <Field label={t('note')} value={notes} onChangeText={setNotes} multiline />
    </>}
    {kind === 'staff' && <>
      <Field label={t('inviteRole')} value={role} onChangeText={setRole} />
      <Tick label={t('available')} value={available} onChange={setAvailable} />
    </>}
    {(kind === 'items' || kind === 'packages') && <>
      <Field label={t('description')} value={description} onChangeText={setDescription} multiline />
      <Field label={t('price')} value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
    </>}
    {kind === 'items' && <>
      <QueryState pending={categories.isPending} error={categories.error} retry={() => { void categories.refetch(); }}>
        <Choice label={t('category')} selected={categoryId} options={toChoices(categories.data?.items)} onSelect={setCategory} />
      </QueryState>
      <Choice label={t('dietary')} selected={diet}
        options={Object.entries({ VEG: 'veg', NON_VEG: 'nonVeg', JAIN: 'jain', VEGAN: 'vegan' })
          .map(([value, key]) => ({ value, label: t(key) }))} onSelect={setDiet} />
      <Tick label={t('addon')} value={isAddOn} onChange={setAddOn} />
    </>}
    {kind === 'packages' && <>
      <Tick label={t('publicPackage')} value={isPublic} onChange={setPublic} />
      <QueryState pending={menuItems.isPending} error={menuItems.error} retry={() => { void menuItems.refetch(); }}>
        <Copy>{t('items')}</Copy>
        {menuItems.data?.items.map((item) => <Tick key={item.id} label={item.name} value={items.includes(item.id)}
          onChange={(checked) => setItems(checked ? [...items, item.id] : items.filter((id) => id !== item.id))} />)}
      </QueryState>
    </>}
    <Button label={t('save')} action={() => save()} disabled={running || !name.trim() || (kind === 'items' && !categoryId)} />
    {record && <Button label={t('archive')} secondary disabled={running} action={() => Alert.alert(t('archivePrompt'), undefined,
      [{ text: t('cancel'), style: 'cancel' }, { text: t('archive'), style: 'destructive', onPress: () => save(true) }])} />}
    <Button label={t('cancel')} secondary action={close} disabled={running} />
    <Problem error={error} />
  </Card>;
}

export type WorkspaceNavigation = NativeStackScreenProps<Routes, 'Home'>['navigation'];
