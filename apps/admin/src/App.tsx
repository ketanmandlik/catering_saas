import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { AdminError, adminApi } from './admin-api';
import type { Audit, Details, Login, Metrics, Paginated, Tenant } from './admin-api';
import './admin.css';

type View = 'overview' | 'directory';
type Request = <T>(path: string, method?: string, body?: object) => Promise<T>;

const readable = (value: string) =>
  value.toLowerCase().replaceAll('_', ' ').replace(/^./, (character) => character.toUpperCase());

const date = (value: string | null | undefined) =>
  value
    ? new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      }).format(new Date(value))
    : '—';

function Icon({ path }: { path: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export function App() {
  const [session, setSession] = useState<Login | null>(null);
  const [view, setView] = useState<View>('overview');
  const [selected, setSelected] = useState<Tenant | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [compactOpen, setCompactOpen] = useState(false);
  const request = useCallback<Request>(
    async (path, method, body) => {
      try {
        return await adminApi(path, session?.accessToken, method, body);
      } catch (error) {
        if (error instanceof AdminError && error.status === 401) setSession(null);
        throw error;
      }
    },
    [session?.accessToken],
  );

  if (!session) {
    return (
      <SignIn
        onLogin={(result) => {
          setSession(result);
          setSelected(null);
          setView('overview');
        }}
      />
    );
  }

  return (
    <div className="admin-shell" data-collapsed={collapsed} data-compact-open={compactOpen}>
      <a className="skip-link" href="#admin-content">Skip to content</a>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            C
          </span>
          <div className="brand-text">
            <strong>Caterly Admin</strong>
          </div>
        </div>

        <button
          className="compact-toggle"
          type="button"
          aria-expanded={compactOpen}
          aria-controls="admin-navigation admin-account"
          onClick={() => setCompactOpen((value) => !value)}
        >
          {compactOpen ? 'Close menu' : 'Menu'}
        </button>
        <button
          className="rail-toggle"
          type="button"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          aria-controls="admin-navigation admin-account"
          onClick={() => setCollapsed((value) => !value)}
        >
          <span aria-hidden="true">{collapsed ? '›' : '‹'}</span>
        </button>
        <nav id="admin-navigation" aria-label="Admin navigation">
          <button
            aria-label="Overview"
            title="Overview"
            aria-current={view === 'overview' ? 'page' : undefined}
            onClick={() => {
              setView('overview');
              setSelected(null);
              setCompactOpen(false);
            }}
          >
            <Icon path="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z" />
            <span className="rail-label">Overview</span>
          </button>
          <button
            aria-label="Caterers"
            title="Caterers"
            aria-current={view === 'directory' ? 'page' : undefined}
            onClick={() => {
              setView('directory');
              setSelected(null);
              setCompactOpen(false);
            }}
          >
            <Icon path="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            <span className="rail-label">Caterers</span>
          </button>
        </nav>

        <div className="account" id="admin-account">
          <div>
            <div className="account-label">Signed in</div>
            <div>{session.email}</div>
          </div>
          <button
            type="button"
            aria-label="Sign out"
            title="Sign out"
            onClick={async () => {
              try {
                await request('auth/logout', 'POST');
              } finally {
                setSession(null);
              }
            }}
          >
            <Icon path="M10 17l5-5-5-5m5 5H3m13 8h4V4h-4" />
            <span className="rail-label">Sign out</span>
          </button>
        </div>
      </aside>

      <main className="admin-main" id="admin-content" tabIndex={-1}>
        {view === 'overview' && <Overview request={request} openDirectory={() => setView('directory')} />}
        {view === 'directory' &&
          (selected ? (
            <TenantDetail tenant={selected} request={request} back={() => setSelected(null)} />
          ) : (
            <Directory request={request} select={setSelected} />
          ))}
      </main>
    </div>
  );
}

function Status({ error }: { error: string }) {
  return error ? (
    <p className="error" role="alert">
      {error}
    </p>
  ) : null;
}

function SignIn({ onLogin }: { onLogin: (session: Login) => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    setPending(true);
    try {
      onLogin(
        await adminApi<Login>('auth/login', undefined, 'POST', {
          email: form.get('email'),
          password: form.get('password'),
        }),
      );
    } catch (failure) {
      setError(message(failure));
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="sign-in">
      <form className="panel" onSubmit={signIn} aria-busy={pending}>
        <div className="sign-in-head">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              C
            </span>
            <div className="brand-text">
              <strong>Caterly Admin</strong>
            </div>
          </div>
          <h1>Sign in to platform console</h1>
          <p>Manage catering businesses, trials, entitlements, and audit trails.</p>
        </div>
        <label>
          Admin email
          <input type="email" autoComplete="username" name="email" required />
        </label>
        <label>
          Password
          <input type="password" autoComplete="current-password" name="password" required />
        </label>
        <Status error={error} />
        <button className="primary" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

function Loading({ label, count = 1, metrics = false }: { label: string; count?: number; metrics?: boolean }) {
  return <div role="status" className={metrics ? 'metrics' : 'loading-stack'}>
    <span className="visually-hidden">{label}</span>
    {Array.from({ length: count }, (_, index) => <div key={index} className="skeleton" aria-hidden="true" />)}
  </div>;
}

const wholeNumber = new Intl.NumberFormat('en-IN');

function Overview({ request, openDirectory }: { request: Request; openDirectory: () => void }) {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    request<Metrics>('tenants/metrics').then(
      (result) => {
        if (active) setMetrics(result);
      },
      (failure) => {
        if (active) setError(message(failure));
      },
    );
    return () => {
      active = false;
    };
  }, [request]);

  const cards = metrics ? [
    { label: 'Catering businesses', value: metrics.businesses },
    { label: 'Active trials', value: metrics.trials },
    { label: 'Active paid plans', value: metrics.paid },
    { label: 'Suspended businesses', value: metrics.suspended },
  ] : [];

  const axisMaximum = Math.max(1, ...cards.map(({ value }) => value));

  return (
    <>
      <header className="section-title">
        <div>
          <h1>Platform Overview</h1>
          <p className="section-subtitle">Live snapshot of Caterly tenant registrations, trials, and plans.</p>
        </div>
        <button className="primary" onClick={openDirectory}>
          Manage caterers →
        </button>
      </header>
      <Status error={error} />
      {!metrics && !error && <Loading label="Loading platform activity…" count={4} metrics />}
      {metrics && (
        <section className="metrics overview-metrics" aria-label="Platform metrics">
          {cards.map((card) => (
            <article className="panel metric-card" key={card.label}>
              <div className="metric-top">
                <span>{card.label}</span>
              </div>
              <strong>{wholeNumber.format(card.value)}</strong>
              <div className="count-track" aria-hidden="true">
                <span style={{ width: `${100 * card.value / axisMaximum}%` }} />
              </div>
            </article>
          ))}
        </section>
      )}
    </>
  );
}

function Directory({ request, select }: { request: Request; select: (tenant: Tenant) => void }) {
  const [data, setData] = useState<Paginated<Tenant> | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    let active = true;
    request<Paginated<Tenant>>(`tenants?page=${page}&search=${encodeURIComponent(search)}`).then(
      (result) => {
        if (active) {
          setData(result);
          setError('');
        }
      },
      (failure) => {
        if (active) setError(message(failure));
      },
    );
    return () => {
      active = false;
    };
  }, [page, request, search]);

  return (
    <>
      <header className="section-title">
        <div>
          <h1>Caterers Directory</h1>
          <p className="section-subtitle">Search catering tenants, inspect entitlements, and manage overrides.</p>
        </div>
      </header>
      <form
        className="search"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSearch(String(new FormData(event.currentTarget).get('search') ?? ''));
        }}
      >
        <input
          name="search"
          type="search"
          aria-label="Search names or booking slugs"
          placeholder="Search by business name or booking slug…"
        />
        <button className="primary">Search</button>
        {search && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setPage(1);
            }}
          >
            Clear
          </button>
        )}
      </form>
      <Status error={error} />
      {!data && !error && <Loading label="Loading caterers…" count={3} />}
      {data && (
        <section className="panel table-panel">
          {!data.items.length ? (
            <div className="empty-state">
              <strong>No matching caterers found</strong>
              <p>Try clearing the search query or wait for a catering business to register via the mobile app.</p>
            </div>
          ) : (
            <table role="table">
              <caption className="visually-hidden">Catering businesses</caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col" role="columnheader">Business</th>
                  <th scope="col" role="columnheader">City</th>
                  <th scope="col" role="columnheader">Status</th>
                  <th scope="col" role="columnheader">Action</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {data.items.map((tenant) => (
                  <tr key={tenant.id} role="row">
                    <td role="cell">
                      <div className="biz-cell">
                        <span className="biz-avatar" aria-hidden="true">
                          {tenant.name.slice(0, 1).toUpperCase()}
                        </span>
                        <div>
                          <strong>{tenant.name}</strong>
                          <div>
                            <span className="slug-code">/c/{tenant.slug}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td role="cell"><span className="mobile-cell-label">City</span>{tenant.city}</td>
                    <td role="cell">
                      <span className="mobile-cell-label">Status</span>
                      <span className={tenant.businessStatus === 'SUSPENDED' ? 'pill warning' : 'pill active'}>
                        {readable(tenant.businessStatus)}
                      </span>
                    </td>
                    <td role="cell">
                      <button onClick={() => select(tenant)} aria-label={'Manage ' + tenant.name}>Manage <span aria-hidden="true">→</span></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="pager">
            <span>
              Page {page} · {data.total} {data.total === 1 ? 'caterer' : 'caterers'}
            </span>
            <div className="pager-controls">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              <button disabled={page * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>
                Next
              </button>
            </div>
          </div>
        </section>
      )}
    </>
  );
}

function TenantDetail({ tenant, request, back }: { tenant: Tenant; request: Request; back: () => void }) {
  const [details, setDetails] = useState<Details | null>(null);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [error, setError] = useState('');
  const [changed, setChanged] = useState(0);
  const [action, setAction] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  const actionTrigger = useRef<HTMLButtonElement | null>(null);
  const path = `tenants/${tenant.id}`;

  function openAction(next: string, trigger: HTMLButtonElement) {
    actionTrigger.current = trigger;
    setAction(next);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      request<Details>(`${path}/subscription`),
      request<Paginated<Audit>>(`${path}/subscription-audit`),
    ]).then(
      ([details, history]) => {
        if (active) {
          setDetails(details);
          setAudit(history.items);
          setError('');
          if (changed > 0) {
            const trigger = actionTrigger.current;
            requestAnimationFrame(() => {
              if (active && !trigger?.isConnected && document.activeElement === document.body) {
                title.current?.focus();
              }
            });
          }
        }
      },
      (failure) => {
        if (active) setError(message(failure));
      },
    );
    return () => {
      active = false;
    };
  }, [request, path, changed]);

  return (
    <>
      <header className="section-title">
        <div>
          <button onClick={back} style={{ marginBottom: '0.75rem' }}>
            ← All caterers
          </button>
          <h1 ref={title} tabIndex={-1}>{details?.tenant.name ?? tenant.name}</h1>
          <p className="section-subtitle">
            {tenant.city} · <span className="slug-code">/c/{tenant.slug}</span>
          </p>
        </div>
        {details && (
          <span className={details.tenant.businessStatus === 'SUSPENDED' ? 'pill warning' : 'pill active'}>
            {readable(details.tenant.businessStatus)}
          </span>
        )}
      </header>
      <Status error={error} />
      {!details && !error && <Loading label="Loading subscription details…" count={3} />}
      {details && (
        <>
          <section className="panel">
            <div className="panel-head">
              <h2>Subscription &amp; effective access</h2>
            </div>
            <dl className="facts">
              <div>
                <dt>Business status</dt>
                <dd>{readable(details.tenant.businessStatus)}</dd>
              </div>
              <div>
                <dt>Subscription</dt>
                <dd>
                  {details.subscription
                    ? `${readable(details.subscription.planCode)} · ${readable(details.subscription.status)}`
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>Effective access</dt>
                <dd>{readable(details.effectiveAccess.code)}</dd>
              </div>
              <div>
                <dt>Started</dt>
                <dd>{date(details.subscription?.startsAt)}</dd>
              </div>
              <div>
                <dt>Trial ends</dt>
                <dd>{date(details.subscription?.trialEndsAt)}</dd>
              </div>
              <div>
                <dt>Paid period ends</dt>
                <dd>{date(details.subscription?.currentPeriodEndsAt)}</dd>
              </div>
            </dl>
            <div className="action-row">
              <button className="primary" onClick={(event) => openAction('subscription', event.currentTarget)}>
                Change subscription
              </button>
              {details.subscription?.status === 'TRIAL' && (
                <button onClick={(event) => openAction('trial', event.currentTarget)}>Extend trial</button>
              )}
              <button onClick={(event) => openAction('enable', event.currentTarget)}>Grant complimentary access</button>
              <button className="danger" onClick={(event) => openAction('disable', event.currentTarget)}>
                Pause access
              </button>
              <button
                className={details.tenant.businessStatus === 'ACTIVE' ? 'danger' : undefined}
                onClick={(event) => openAction('status', event.currentTarget)}
              >
                {details.tenant.businessStatus === 'ACTIVE' ? 'Suspend business' : 'Reactivate business'}
              </button>
            </div>
          </section>

          <section className="panel">
            <h2>Access overrides</h2>
            {details.overrides.length === 0 && <p>No active overrides configured.</p>}
            {details.overrides.map((override) => (
              <div className="history-item" key={override.id}>
                <div>
                  <strong>
                    {readable(override.type)} {override.planCode ? `· ${readable(override.planCode)}` : ''}
                  </strong>
                  <p>
                    {override.reason} · {override.expiresAt ? date(override.expiresAt) : 'No expiry'}
                  </p>
                </div>
                <button className="danger" onClick={(event) => openAction(`revoke/${override.id}`, event.currentTarget)}>
                  Revoke
                </button>
              </div>
            ))}
          </section>

          {action && (
            <MutationDialog
              action={action}
              path={path}
              request={request}
              details={details}
              close={() => {
                setAction('');
                (actionTrigger.current ?? title.current)?.focus({ preventScroll: true });
              }}
              saved={() => {
                setAction('');
                setChanged((value) => value + 1);
                (actionTrigger.current ?? title.current)?.focus({ preventScroll: true });
              }}
            />
          )}

          <section className="panel">
            <p className="visually-hidden" role="status">{changed > 0 ? 'Change saved.' : ''}</p>
            <h2>Subscription audit timeline</h2>
            {audit.length === 0 && <p>No changes recorded yet.</p>}
            {audit.map((item) => (
              <div className="history-item" key={item.id}>
                <div>
                  <strong>{readable(item.action)}</strong>
                  <p>{item.reason}</p>
                  <small>Actor: {item.actorUserId || 'System'}</small>
                  <details>
                    <summary>Inspect state diff</summary>
                    {item.beforeState && (
                      <>
                        <small>Before</small>
                        <pre>{JSON.stringify(item.beforeState, null, 2)}</pre>
                      </>
                    )}
                    <small>After</small>
                    <pre>{JSON.stringify(item.afterState, null, 2)}</pre>
                  </details>
                </div>
                <span className="pill">{date(item.createdAt)}</span>
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}

function MutationDialog({
  action,
  path,
  request,
  details,
  close,
  saved,
}: {
  action: string;
  path: string;
  request: Request;
  details: Details;
  close: () => void;
  saved: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('ACTIVE');
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  function dismiss() {
    ref.current?.close();
    close();
  }

  const titles: Record<string, string> = {
    subscription: 'Change subscription',
    trial: 'Extend trial',
    enable: 'Grant complimentary access',
    disable: 'Pause access',
    status: details.tenant.businessStatus === 'ACTIVE' ? 'Suspend business' : 'Reactivate business',
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const reason = String(form.get('reason') ?? '');
    const planCode = form.get('planCode');
    const timestamp = (key: string) => {
      const value = form.get(key);
      return typeof value === 'string' && value ? new Date(value).toISOString() : undefined;
    };
    try {
      if (action === 'subscription') {
        await request(`${path}/subscription`, 'PATCH', {
          reason,
          planCode,
          status,
          currentPeriodEndsAt: timestamp('period'),
          graceEndsAt: timestamp('grace'),
          paymentReference: form.get('reference') || undefined,
        });
      } else if (action === 'trial') {
        await request(`${path}/trial/extend`, 'POST', { reason, trialEndsAt: timestamp('until') });
      } else if (action === 'status') {
        await request(`${path}/business-status`, 'PATCH', {
          reason,
          businessStatus: details.tenant.businessStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
        });
      } else if (action.startsWith('revoke/')) {
        await request(`${path}/access-overrides/${action.slice(7)}`, 'DELETE', { reason });
      } else {
        await request(`${path}/access-overrides`, 'POST', {
          reason,
          type: action === 'enable' ? 'FORCE_ENABLE' : 'FORCE_DISABLE',
          planCode: planCode || undefined,
          expiresAt: timestamp('until'),
        });
      }
      ref.current?.close();
      saved();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  }

  const selectPlan: ReactNode = (
    <label>
      Plan
      <select name="planCode" defaultValue={details.subscription?.planCode ?? 'PROFESSIONAL'}>
        <option value="STARTER">Starter</option>
        <option value="PROFESSIONAL">Professional</option>
      </select>
    </label>
  );

  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) dismiss();
      }}
      aria-labelledby="action-title"
    >
      <form onSubmit={submit} className="action-form" aria-busy={busy}>
        <div className="dialog-heading">
          <h2 id="action-title">{titles[action] ?? 'Revoke access override'}</h2>
          <p>{details.tenant.name}</p>
        </div>
        {(action === 'subscription' || action === 'enable') && selectPlan}
        {action === 'subscription' && (
          <>
            <label>
              <span id="subscription-status-label">Status</span>
              <select aria-labelledby="subscription-status-label" value={status} onChange={(event) => setStatus(event.target.value)}>
                {['ACTIVE', 'PAST_DUE', 'EXPIRED', 'CANCELLED'].map((item) => (
                  <option key={item} value={item}>
                    {readable(item)}
                  </option>
                ))}
              </select>
            </label>
            {status === 'ACTIVE' && (
              <>
                <label>
                  Paid through
                  <input name="period" type="datetime-local" required />
                </label>
                <label>
                  Manual payment reference
                  <input name="reference" maxLength={120} required />
                </label>
              </>
            )}
            {status === 'PAST_DUE' && (
              <label>
                Grace period ends
                <input name="grace" type="datetime-local" required />
              </label>
            )}
          </>
        )}
        {['enable', 'disable', 'trial'].includes(action) && (
          <label>
            {action === 'trial' ? 'New trial end' : 'Expiry (optional)'}
            <input name="until" type="datetime-local" required={action === 'trial'} />
          </label>
        )}
        <label>
          Audit reason
          <textarea name="reason" minLength={4} maxLength={500} placeholder="Explain why this change is being applied…" required />
        </label>
        <Status error={error} />
        <div className="action-row">
          <button type="button" disabled={busy} onClick={dismiss}>
            Cancel
          </button>
          <button className={action === 'disable' || action.startsWith('revoke/') || (action === 'status' && details.tenant.businessStatus === 'ACTIVE') ? 'primary destructive' : 'primary'} disabled={busy}>
            {busy ? 'Saving…' : titles[action] ?? 'Revoke override'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
