'use client';

import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import {
  ArrowLeft, RefreshCw, Network, Server, Layers, Globe, Info, Plus, X, Link2,
  TriangleAlert, CircleCheck, CircleX, ChevronDown, LoaderCircle, BookOpen, Router,
} from 'lucide-react';
import { api } from '../../../../lib/api';
import { PageSkeleton } from '../../../../components/Skeleton';
import dash from '../../../../components/dashboard.module.css';
import { validateIpv4Plan, prefixOfMask, isIPv4, LOW_IPV4 } from '../../../../lib/ipv4Plan';
import s from './ipv4.module.css';

/**
 * VirtFusion node → IPv4: the panel's IP blocks bound to the node's hypervisor group. VirtFusion
 * gives every NodeKPT server one IPv4 from them, so their free count is the node's stock (0 =
 * plans read as sold out). Private (NAT) blocks also need a NAT router on the node: without one
 * the stock is 0 (`nat.blocked`, `sellable`). Writes go straight to the seller's panel (backend:
 * seller.js /nodes/:id/virtfusion/ipv4*); every answer carries a fresh summary.
 */

const EMPTY_FORM = { name: '', gateway: '', netmask: '255.255.255.0', start: '', end: '', primaryResolver: '1.1.1.1', secondaryResolver: '8.8.8.8' };
// [form key, label key, placeholder (documentation range, RFC 5737), full row]
const ADD_FIELDS = [
  ['name', 'fName', null, true],
  ['gateway', 'fGateway', '203.0.113.1'],
  ['netmask', 'fNetmask', '255.255.255.0'],
  ['start', 'fStart', '203.0.113.10'],
  ['end', 'fEnd', '203.0.113.250'],
  ['primaryResolver', 'fDns1', '1.1.1.1'],
  ['secondaryResolver', 'fDns2', '8.8.8.8'],
];
const RESULT_ICON = { ok: CircleCheck, warn: TriangleAlert, fail: CircleX };
const RESULT_CLASS = { ok: s.ok, warn: s.warnIc, fail: s.fail };

/** NodeKPT can only check (and so only adds) ranges for a block with a /8–/30 netmask. */
const rangeSupported = (b) => {
  const p = prefixOfMask(b.netmask || '');
  return isIPv4(b.gateway || '') && p != null && p >= 8 && p <= 30;
};
const netLabel = (n, t) => (n.bridge && n.type ? t('networkLabel', { bridge: n.bridge, type: n.type }) : (n.bridge || n.type || `#${n.id}`));

/** Result lines for an added range: { created, existing, elsewhere } or { ok: false, error }. */
function rangeLines(r, t) {
  if (r.ok === false) return [{ kind: 'fail', text: t('stepRangeFailed', { error: r.error || '' }) }];
  const out = [{ kind: r.created > 0 ? 'ok' : 'warn', text: t('stepRange', { created: r.created || 0 }) }];
  if (r.existing > 0) out.push({ kind: 'warn', text: t('stepRangeExisting', { n: r.existing }) });
  if (r.elsewhere > 0) out.push({ kind: 'warn', text: t('stepRangeElsewhere', { n: r.elsewhere }) });
  return out;
}

/** Result lines for the create / bind steps the API reports. */
function stepLines(steps, t) {
  const out = [];
  for (const st of steps || []) {
    if (st.step === 'create') out.push({ kind: 'ok', text: t('stepCreate', { id: String(st.blockId) }) });
    else if (st.step === 'range') out.push(...rangeLines(st, t));
    else if (st.step === 'bind') {
      const hv = st.hypervisorName;
      if (st.ok) out.push({ kind: 'ok', text: t(st.already ? 'stepBindAlready' : 'stepBind', { hv }) });
      else if (st.code === 'NO_NETWORK') out.push({ kind: 'warn', text: t('stepNoNetwork', { hv }) });
      else if (st.code === 'NO_HYPERVISORS') out.push({ kind: 'fail', text: t('stepNoHypervisors') });
      else out.push({ kind: 'fail', text: hv ? t('stepBindFailed', { hv, error: st.error || '' }) : t('stepBindFailedGroup', { error: st.error || '' }) });
    }
  }
  return out;
}

export default function SellerNodeIpv4Page({ params }) {
  const { id: nodeId } = use(params);
  const t = useTranslations('vfIpv4');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [busy, setBusy] = useState(null); // key of the running write: 'create' | 'range:<id>' | 'bind:<id>'
  const [result, setResult] = useState(null); // { title, lines: [{ kind, text }], free }
  const [openRange, setOpenRange] = useState(null); // block id whose "Add range" form is open
  const [showOther, setShowOther] = useState(null); // null = default (open when the node has no block)
  const [howOpen, setHowOpen] = useState(null);
  const resultRef = useRef(null);
  const base = `/api/seller/nodes/${nodeId}/virtfusion/ipv4`;

  // `fetchSummary` holds no setState (react-hooks/set-state-in-effect): the first load settles it
  // inside the effect with an unmount guard; load() (Refresh, after a write) flips `loading` first.
  const fetchSummary = useCallback(() => api.get(`/api/seller/nodes/${nodeId}/virtfusion/ipv4`), [nodeId]);
  const loaded = (d) => { setData(d); setLoadError(null); };
  const failed = (e) => setLoadError({ message: e.message, code: e.code, status: e.status });
  function load() {
    setLoading(true);
    fetchSummary().then(loaded, failed).finally(() => setLoading(false));
  }

  useEffect(() => {
    let alive = true;
    fetchSummary()
      .then((d) => { if (alive) { setData(d); setLoadError(null); } })
      .catch((e) => { if (alive) setLoadError({ message: e.message, code: e.code, status: e.status }); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [fetchSummary]);
  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [result]);

  const versionName = data?.version?.name || (data?.version?.before71 ? t('versionBefore71') : t('versionUnknown'));
  /** A known error code reads as its own sentence; anything else is shown as the server said it. */
  const errText = (e) => {
    if (e?.status === 404 && !e.code) return t('notFound');
    if (e?.code === 'PANEL_TOO_OLD') return t('tooOld', { version: versionName });
    if (e?.code && t.has(`code_${e.code}`)) return t(`code_${e.code}`);
    return e?.message || '';
  };
  const loadErrorText = (e) => (
    (e?.status === 404 && !e.code) || (e?.code && t.has(`code_${e.code}`)) ? errText(e) : t('loadFailed', { error: e?.message || '' })
  );

  /** One write at a time; the answer's summary replaces the page data (re-read if it is missing). */
  async function run(key, title, request, toLines) {
    setBusy(key);
    setResult(null);
    try {
      const r = await request();
      if (r.summary) setData((d) => ({ ...d, ...r.summary }));
      else load();
      setResult({ title, lines: toLines(r), free: r.summary?.free ?? null });
      return r;
    } catch (e) {
      const lines = [{ kind: 'fail', text: t('errFailed', { error: errText(e) }) }];
      // No answer (timeout / gateway error): the panel may still have created the block.
      if (key === 'create' && (!e.status || e.status >= 500)) lines.push({ kind: 'warn', text: t('createUncertain') });
      if (key === 'create' || e.code === 'PANEL_TOO_OLD') load();
      setResult({ title, lines, free: null });
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function createBlock(body, plan) {
    if (!window.confirm(t('confirmCreate', { name: body.name, count: plan.count, hv: data.hypervisors.length }))) return false;
    return !!(await run('create', body.name, () => api.post(`${base}/blocks`, body), (r) => stepLines(r.steps, t)));
  }
  async function addRange(block, start, end) {
    const r = await run(`range:${block.id}`, block.name, () => api.post(`${base}/blocks/${block.id}/ranges`, { start, end }), (x) => rangeLines({ ok: true, ...x.result }, t));
    if (r) setOpenRange(null);
  }
  async function bindBlock(block) {
    if (!window.confirm(t('confirmBind', { name: block.name }))) return;
    await run(`bind:${block.id}`, block.name, () => api.post(`${base}/blocks/${block.id}/bind`, {}), (r) => stepLines(r.steps, t));
  }

  if (loading && !data && !loadError) return <PageSkeleton />;

  const back = <Link href="/seller/nodes" className={s.back}><ArrowLeft size={14} /> {t('backToNodes')}</Link>;
  const refresh = (
    <button type="button" className="btn btn-secondary btn-sm" onClick={load} disabled={loading || !!busy} style={{ gap: 6 }}>
      <RefreshCw size={13} className={loading ? s.spin : undefined} /> {t('refresh')}
    </button>
  );
  const errorBanner = loadError && (
    <div className={`${s.banner} ${s.bannerBad}`} role="alert"><CircleX size={16} /><span>{loadErrorText(loadError)}</span></div>
  );

  if (!data) {
    return (
      <div className={s.wrap}>
        {back}
        <div className={s.head}>
          <div className={s.headText}><h1 className={dash.pageTitle}>{t('title')}</h1></div>
          <div className={s.headActions}>{refresh}</div>
        </div>
        {errorBanner}
      </div>
    );
  }

  const { free, used, total, hypervisors = [], blocks = [], otherBlocks = [] } = data;
  const caps = data.caps || {};
  const nat = data.nat || {};
  const usableHv = data.usableHypervisors ?? hypervisors.filter((h) => h.takesServers !== false).length;
  const otherOpen = showOther ?? blocks.length === 0;
  const howIsOpen = howOpen ?? blocks.length === 0;
  const cardProps = (b) => ({
    block: b, hypervisors, busy, canBind: !!caps.bindings, canRange: !!caps.addRange,
    rangeOpen: openRange === b.id,
    onToggleRange: () => setOpenRange((cur) => (cur === b.id ? null : b.id)),
    onAddRange: (start, end) => addRange(b, start, end),
    onBind: () => bindBlock(b),
  });

  return (
    <div className={s.wrap}>
      {back}
      <div className={s.head}>
        <div className={s.headText}>
          <h1 className={dash.pageTitle}>{t('title')}</h1>
          <p className={dash.pageSubtitle}>{t('subtitle', { node: data.node?.name || '' })}</p>
        </div>
        <div className={s.headActions}>
          <span className={s.version}><Globe size={13} /> {t('panelVersion', { version: versionName })}</span>
          {refresh}
        </div>
      </div>

      {errorBanner}
      <div ref={resultRef} className={s.resultAnchor}>
        {result && <ResultPanel result={result} onClose={() => setResult(null)} />}
      </div>

      {!caps.bindings && (
        <div className={`${s.banner} ${s.bannerInfo}`}><Info size={16} /><span>{t('v70Info')}</span></div>
      )}
      {/* Why the stock is 0 (or low): no hypervisor at all, none taking servers, private blocks
          without a NAT router, or no free IPv4. */}
      {hypervisors.length === 0 ? (
        <div className={`${s.banner} ${s.bannerBad}`}><CircleX size={16} /><span>{t('noHypervisors')}</span></div>
      ) : usableHv === 0 ? (
        <div className={`${s.banner} ${s.bannerBad}`}><CircleX size={16} /><span>{t('noUsableHv')}</span></div>
      ) : nat.blocked ? (
        <div className={`${s.banner} ${s.bannerBad}`}>
          <CircleX size={16} />
          <span>{t('natBlocked')} <Link href="/seller/nodes" className={s.bannerLink}>{t('natOpenNodes')}</Link></span>
        </div>
      ) : free === 0 ? (
        <div className={`${s.banner} ${s.bannerBad}`}><CircleX size={16} /><span>{t('soldOut')}</span></div>
      ) : free > 0 && free <= LOW_IPV4 ? (
        <div className={`${s.banner} ${s.bannerWarn}`}><TriangleAlert size={16} /><span>{t('lowStock', { n: free })}</span></div>
      ) : null}
      {nat.router && (
        <div className={`${s.banner} ${s.bannerInfo}`}><Router size={16} /><span>{t('natRouterOn', { name: nat.router.name, ip: nat.router.publicIp })}</span></div>
      )}

      <div className={s.stats}>
        <Stat main icon={Network} label={t('statFree')} value={free} hint={nat.blocked ? t('statSellableNat') : t('statFreeHint')} />
        {/* Used / total need each hypervisor's block list (7.1.0+). */}
        {used != null && <Stat icon={Server} label={t('statUsed')} value={used} />}
        {total != null && <Stat icon={Layers} label={t('statTotal')} value={total} />}
      </div>

      <details className={s.how} open={howIsOpen} onToggle={(e) => setHowOpen(e.currentTarget.open)}>
        <summary><Info size={15} /> {t('howTitle')} <ChevronDown size={15} className={s.howChevron} /></summary>
        <ul>
          <li>{t('how1')}</li>
          <li>{t('how2')}</li>
          <li>{t('how3')}</li>
          <li>{t('how4')}</li>
        </ul>
      </details>

      <section className={s.section}>
        <div className={s.sectionHead}><h2 className={s.sectionTitle}><Server size={16} /> {t('hvTitle')}</h2></div>
        {hypervisors.length === 0 ? (
          <div className={s.empty}>{t('hvEmpty')}</div>
        ) : (
          <div className={s.hvList}>
            {hypervisors.map((hv) => {
              const net = hv.networks.find((n) => n.primary) || hv.networks[0];
              return (
                <div key={hv.id} className={s.hv}>
                  <span className={s.hvName}><Server size={14} /> {hv.name}</span>
                  {hv.ip && <span className={s.mono}>{hv.ip}</span>}
                  {!hv.enabled && <span className={s.chip}>{t('hvDisabled')}</span>}
                  {hv.maintenance && <span className={`${s.chip} ${s.chipWarn}`}>{t('hvMaintenance')}</span>}
                  {hv.prohibit && <span className={`${s.chip} ${s.chipWarn}`}>{t('hvProhibit')}</span>}
                  {net
                    ? <span className={s.hvMeta}>{t('hvPrimary', { name: netLabel(net, t) })}</span>
                    : <div className={s.hvWarn}><TriangleAlert size={14} /><span>{t('hvNoNetwork')}</span></div>}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className={s.section}>
        <div className={s.sectionHead}><h2 className={s.sectionTitle}><Network size={16} /> {t('blocksTitle')}</h2></div>
        {blocks.length === 0 ? (
          <div className={s.empty}>{caps.bindings ? t('blocksEmpty') : t('blocksUnknown')}</div>
        ) : (
          <div className={s.blocks}>
            {blocks.map((b) => <BlockCard key={b.id} inGroup {...cardProps(b)} />)}
          </div>
        )}
      </section>

      {otherBlocks.length > 0 && (
        <section className={s.section}>
          <div className={s.sectionHead}>
            {/* Before 7.1.0 the panel hides the bindings, so this lists EVERY IPv4 block. */}
            <h2 className={s.sectionTitle}><Layers size={16} /> {caps.bindings ? t('otherTitle') : t('allTitle')}</h2>
            <button type="button" className={s.linkBtn} onClick={() => setShowOther(!otherOpen)} aria-expanded={otherOpen}>
              {otherOpen ? t('otherHide') : t('otherShow', { n: otherBlocks.length })}
            </button>
          </div>
          <p className={s.sectionHint}>{caps.bindings ? t('otherHint') : t('allHint')}</p>
          {otherOpen && (
            <div className={s.blocks}>
              {otherBlocks.map((b) => <BlockCard key={b.id} inGroup={false} {...cardProps(b)} />)}
            </div>
          )}
        </section>
      )}

      {caps.createBlock ? <AddBlockForm data={data} busy={busy} onCreate={createBlock} /> : <AddInPanel />}
    </div>
  );
}

function Stat({ icon: Icon, label, value, hint, main }) {
  const format = useFormatter();
  return (
    <div className={`${s.stat} ${main ? s.statMain : ''}`}>
      <div className={s.statTop}>
        <span className={s.statIcon}><Icon size={17} /></span>
        <div>
          <div className={s.statValue}>{value == null ? '—' : format.number(value)}</div>
          <div className={s.statLabel}>{label}</div>
        </div>
      </div>
      {hint && <div className={s.statHint}>{hint}</div>}
    </div>
  );
}

function ResultPanel({ result, onClose }) {
  const t = useTranslations('vfIpv4');
  const tc = useTranslations('common');
  const format = useFormatter();
  return (
    <section className={`${s.section} ${s.result}`} aria-live="polite">
      <div className={s.sectionHead}>
        <h2 className={s.sectionTitle}>
          {t('resultTitle')}{result.title ? <span className={s.resultFor}>· {result.title}</span> : null}
        </h2>
        <button type="button" className={s.iconBtn} onClick={onClose} aria-label={tc('close')}><X size={16} /></button>
      </div>
      <ul className={s.resultList}>
        {result.lines.map((l, i) => {
          const Icon = RESULT_ICON[l.kind];
          return <li key={i} className={s.resultItem}><Icon size={16} className={RESULT_CLASS[l.kind]} /><span>{l.text}</span></li>;
        })}
      </ul>
      {result.free != null && <p className={s.done}>{t('done', { free: format.number(result.free) })}</p>}
    </section>
  );
}

function BlockCard({ block, inGroup, hypervisors, canBind, canRange: rangeAllowed, busy, rangeOpen, onToggleRange, onAddRange, onBind }) {
  const t = useTranslations('vfIpv4');
  const format = useFormatter();
  const configured = !!(block.gateway && block.netmask);
  const canRange = rangeAllowed && configured && rangeSupported(block);
  const boundIds = new Set((block.boundTo || []).map((x) => x.hypervisorId));
  const missing = inGroup ? hypervisors.filter((h) => !boundIds.has(h.id)) : [];
  const showBind = canBind && (inGroup ? missing.length > 0 : true);
  const pct = block.total > 0 ? Math.min(100, Math.round((block.used / block.total) * 100)) : 0;
  const binding = busy === `bind:${block.id}`;
  return (
    <div className={s.block}>
      <div className={s.blockHead}>
        <Network size={15} />
        <span className={s.blockName}>{block.name}</span>
        <span className={s.blockId}>#{block.id}</span>
        {block.private && <span className={s.chip}>{t('blockPrivate')}</span>}
        {!block.enabled && <span className={s.chip}>{t('blockDisabled')}</span>}
        {block.enabled && block.counted === false && <span className={`${s.chip} ${s.chipWarn}`}>{t('notCountedHvOff')}</span>}
      </div>
      <div className={`${s.fields} ${inGroup ? '' : s.fieldsTwo}`}>
        <div>
          <div className={s.fieldLabel}>{t('colNet')}</div>
          <div className={s.fieldValue}>
            {configured ? <span className={s.mono}>{block.gateway} / {block.netmask}</span> : <span className={s.warnText}>{t('notConfigured')}</span>}
          </div>
        </div>
        <div>
          <div className={s.fieldLabel}>{t('colUsage')}</div>
          <div className={s.fieldValue}>{t('usage', { free: format.number(block.free), used: format.number(block.used), total: format.number(block.total) })}</div>
          <div className={s.bar} aria-hidden="true"><div className={s.barUsed} style={{ width: `${pct}%` }} /></div>
        </div>
        {inGroup && (
          <div>
            <div className={s.fieldLabel}>{t('colOn')}</div>
            <div className={s.onList}>
              {(block.boundTo || []).map((x) => (
                <span key={x.hypervisorId} className={s.chip}>{x.hypervisorName}{x.via && x.via !== 'direct' ? ` · ${t('viaGroup')}` : ''}</span>
              ))}
            </div>
          </div>
        )}
      </div>
      {inGroup && missing.length > 0 && <div className={s.blockNote}><TriangleAlert size={14} /><span>{t('notOnAll')}</span></div>}
      {configured && !canRange && <div className={s.blockNote}><Info size={14} /><span>{t('rangeUnsupported', { netmask: block.netmask })}</span></div>}
      {((canRange && !rangeOpen) || showBind) && (
        <div className={s.blockActions}>
          {canRange && !rangeOpen && (
            <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} onClick={onToggleRange} aria-expanded={false} style={{ gap: 6 }}>
              <Plus size={13} /> {t('addRange')}
            </button>
          )}
          {showBind && (
            <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy || !configured} onClick={onBind}
              title={configured ? undefined : t('notConfigured')} style={{ gap: 6 }}>
              {binding ? <LoaderCircle size={13} className={s.spin} /> : <Link2 size={13} />} {inGroup ? t('bindAll') : t('attach')}
            </button>
          )}
        </div>
      )}
      {canRange && rangeOpen && <RangeForm block={block} busy={busy} onSubmit={onAddRange} onCancel={onToggleRange} />}
    </div>
  );
}

function RangeForm({ block, busy, onSubmit, onCancel }) {
  const t = useTranslations('vfIpv4');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [touched, setTouched] = useState({});
  const [tried, setTried] = useState(false);
  const plan = validateIpv4Plan({ gateway: block.gateway, netmask: block.netmask, start, end }, { rangeOnly: true });
  const running = busy === `range:${block.id}`;
  const errsFor = (fields, shown) => (shown ? plan.errors.filter((e) => fields.includes(e.field)) : []);
  const startErrs = errsFor(['start'], tried || touched.start);
  const endErrs = errsFor(['end'], tried || touched.end);
  const otherErrs = errsFor(['gateway', 'netmask'], tried || (touched.start && touched.end));
  const id = `v4r-${block.id}`;

  async function submit(e) {
    e.preventDefault();
    setTried(true);
    if (!plan.ok || busy) return;
    await onSubmit(start.trim(), end.trim());
  }

  const input = (key, value, setValue) => (
    <input id={`${id}-${key}`} className={`form-input ${s.monoInput}`} value={value} autoComplete="off" spellCheck={false} autoFocus={key === 'start'}
      onChange={(e) => setValue(e.target.value)} onBlur={() => setTouched((p) => ({ ...p, [key]: true }))} />
  );
  return (
    <form className={s.rangeForm} onSubmit={submit} noValidate>
      <div className={s.rangeRow}>
        <div className={s.field}>
          <label htmlFor={`${id}-start`}>{t('rangeStart')}</label>
          {input('start', start, setStart)}
          {startErrs.map((er) => <div key={er.code} className={s.fieldErr}>{t(`err_${er.code}`)}</div>)}
        </div>
        <div className={s.field}>
          <label htmlFor={`${id}-end`}>{t('rangeEnd')}</label>
          {input('end', end, setEnd)}
          {endErrs.map((er) => <div key={er.code} className={s.fieldErr}>{t(`err_${er.code}`)}</div>)}
        </div>
      </div>
      {otherErrs.map((er) => <div key={er.code} className={s.fieldErr}>{t(`err_${er.code}`)}</div>)}
      <div className={s.hint}>{t('rangeHint', { gateway: block.gateway, netmask: block.netmask })}</div>
      {plan.ok && (
        <div className={s.preview}><CircleCheck size={15} /><span>{t('preview', { count: plan.count, start: start.trim(), end: end.trim(), network: plan.network, prefix: plan.prefix })}</span></div>
      )}
      <div className={s.formActions}>
        <button type="submit" className="btn btn-primary btn-sm" disabled={!!busy} style={{ gap: 6 }}>
          {running ? <LoaderCircle size={13} className={s.spin} /> : <Plus size={13} />} {running ? t('submitting') : t('rangeSubmit')}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel} disabled={running}>{t('cancel')}</button>
      </div>
    </form>
  );
}

function AddBlockForm({ data, busy, onCreate }) {
  const t = useTranslations('vfIpv4');
  const [form, setForm] = useState(EMPTY_FORM);
  const [touched, setTouched] = useState({});
  const [tried, setTried] = useState(false);
  const { blocks, otherBlocks } = data;
  // A second block with the same name is almost always a double submit — refuse it here.
  const takenNames = useMemo(
    () => new Set([...(blocks || []), ...(otherBlocks || [])].map((b) => String(b.name || '').trim().toLowerCase())),
    [blocks, otherBlocks],
  );
  const plan = validateIpv4Plan(form);
  const nameTaken = !!form.name.trim() && takenNames.has(form.name.trim().toLowerCase());
  const errors = nameTaken ? [...plan.errors, { field: 'name', code: 'NAME_TAKEN' }] : plan.errors;
  const ready = plan.ok && !nameTaken;
  const blocked = (data.hypervisors || []).length === 0 ? t('hvEmpty') : null;
  const running = busy === 'create';
  const errsFor = (field) => (tried || touched[field] ? errors.filter((e) => e.field === field) : []);

  async function submit(e) {
    e.preventDefault();
    setTried(true);
    if (!ready || blocked || busy) return;
    const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]));
    if (await onCreate(body, plan)) {
      setForm(EMPTY_FORM);
      setTouched({});
      setTried(false);
    }
  }

  return (
    <section className={s.section}>
      <div className={s.sectionHead}><h2 className={s.sectionTitle}><Plus size={16} /> {t('addTitle')}</h2></div>
      <p className={s.sectionHint}>{t('addHint')}</p>
      {blocked && <div className={`${s.banner} ${s.bannerWarn}`}><TriangleAlert size={16} /><span>{blocked}</span></div>}
      <form onSubmit={submit} noValidate>
        <fieldset className={s.fieldset} disabled={!!blocked || running}>
          <div className={s.formGrid}>
            {ADD_FIELDS.map(([key, label, placeholder, full]) => {
              const errs = errsFor(key);
              return (
                <div key={key} className={`${s.field} ${full ? s.full : ''}`}>
                  <label htmlFor={`v4-${key}`}>{t(label)}</label>
                  <input id={`v4-${key}`} className={`form-input ${key === 'name' ? '' : s.monoInput}`} value={form[key]}
                    placeholder={key === 'name' ? t('fNamePh') : placeholder} maxLength={key === 'name' ? 100 : undefined}
                    autoComplete="off" spellCheck={false} aria-invalid={errs.length ? true : undefined}
                    onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
                    onBlur={() => setTouched((p) => ({ ...p, [key]: true }))} />
                  {errs.map((er) => <div key={er.code} className={s.fieldErr}>{t(`err_${er.code}`)}</div>)}
                </div>
              );
            })}
          </div>
          {ready && (
            <div className={s.preview}>
              <CircleCheck size={15} />
              <span>{t('preview', { count: plan.count, start: form.start.trim(), end: form.end.trim(), network: plan.network, prefix: plan.prefix })}</span>
            </div>
          )}
          <div className={s.formActions}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={!!busy || !!blocked} style={{ gap: 6 }}>
              {running ? <LoaderCircle size={14} className={s.spin} /> : <Plus size={14} />} {running ? t('submitting') : t('submit')}
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}

/** Before VirtFusion 7.1.0 blocks are created and bound in the panel — say exactly where. */
function AddInPanel() {
  const t = useTranslations('vfIpv4');
  return (
    <section className={s.section}>
      <div className={s.sectionHead}><h2 className={s.sectionTitle}><Plus size={16} /> {t('addV70Title')}</h2></div>
      <p className={s.sectionHint}>{t('addV70Body')}</p>
      <Link href="/seller/nodes/virtfusion-guide#b4" className="btn btn-secondary btn-sm" style={{ gap: 6 }}>
        <BookOpen size={13} /> {t('openGuideB4')}
      </Link>
    </section>
  );
}
