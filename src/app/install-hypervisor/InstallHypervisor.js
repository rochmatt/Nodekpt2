'use client';

/**
 * Install Hypervisor — the public page for people who own a dedicated server (redesign, live 2026-10-06).
 *
 * THESIS: the visitor's server is the logo's hexagon, carved into a honeycomb of sellable VPS for
 * the RAM and VPS size they pick. It replaces the old form-in-a-card page.
 * OWN-WORLD: the homepage marketing world (DESIGN.md "Homepage"): Plus Jakarta Sans display,
 * pointy-top hexagons, the logo's blue → green run for brand moments, deep navy → teal bands,
 * 7px buttons, JetBrains Mono for every machine value.
 * STORY: NodeKPT installs the panel for free over SSH (checked first, logged live), the server
 * becomes a node, the owner sells VPS on the marketplace. They fill in the server and continue.
 * FIRST VIEWPORT: copy and the two actions on the left; the carve, its two chip rows and the
 * readout on the right. Phones stack them.
 * FORM: grounded structure #5 of 7 ("honeycomb carve"), concept seed a3576014.
 * FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the
 * verdict, and DESIGN.md.
 *
 * Truth: 90% of RAM = NodeKPT's default per-node RAM ceiling (services/nodeSelector.js); install
 * times come from real jobs (Proxmox VE and Virtualizor: 5–10 min); seller and location counts
 * are the public marketplace stats; the sample log uses the orchestrator's real line formats and
 * the Proxmox recipe's real step labels, with RFC 5737 example values.
 *
 * SECURITY: never collect the SSH password / private key here. They go in on the authenticated
 * wizard (/seller/nodes/install), where they are stored encrypted and purged when the job ends.
 * sessionStorage carries only the non-secret draft below.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AlertTriangle, ArrowRight, Check, ChevronDown, Info, Lock, RotateCcw } from 'lucide-react';
import { useAuth } from '../components/AuthProvider';
import { useToast } from '../components/Toast';
import { hexPoints } from '../lib/hexNetwork';
import s from './installHypervisor.module.css';

const DRAFT_KEY = 'installHypervisorDraft';
const WIZARD = '/seller/nodes/install';

// osKey → installHypervisor.* (translated); os = literal product names.
const PLATFORMS = [
  { id: 'PROXMOX', name: 'Proxmox VE', osKey: 'osPve', port: '8006', node: 'nodeAuto', cost: 'costPve', fit: 'fitPve', recommended: true },
  { id: 'VIRTUALIZOR', name: 'Virtualizor', os: 'AlmaLinux / Rocky / Ubuntu', port: '4085', node: 'nodeAuto', cost: 'costVz', fit: 'fitVz' },
  { id: 'VIRTFUSION', name: 'VirtFusion', osKey: 'osVf', port: '443', node: 'nodeToken', cost: 'costVf', fit: 'fitVf' },
];
const VF_ROLES = [['allinone', 'vfRoleAllinone'], ['control', 'vfRoleControl'], ['hypervisor', 'vfRoleHypervisor']];

// ── The carve: one server → a honeycomb of VPS ─────────────────────────────
const RAM_OPTIONS = [32, 64, 128, 256];
const SIZE_OPTIONS = [1, 2, 4, 8];
const RAM_CEILING = 0.9; // NodeKPT's default per-node RAM limit
const SQRT3 = Math.sqrt(3);
const PLATE_R = 200;
const UNIT_HEX = hexPoints(0, 0, 1);
const MAX_RING = 9; // 3·9·10 + 1 = 271 cells ≥ 256 GB / 1 GB
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

// Axial cells ring by ring — the centre, then ring 1, ring 2, … — so the host system sits in
// the middle and the VPS fill outwards. Inside a ring: top first, then right / left alternately,
// so a partly filled ring is a near-symmetric arc growing from the top, never a stray tail.
const SPIRAL = (() => {
  const out = [{ q: 0, r: 0, ring: 0 }];
  for (let k = 1; k <= MAX_RING; k++) {
    const ring = [];
    let q = -k;
    let r = k;
    for (let side = 0; side < 6; side++) {
      for (let j = 0; j < k; j++) {
        const a = Math.atan2(SQRT3 * (q + r / 2), -1.5 * r); // 0 = straight up, clockwise +
        ring.push({ q, r, ring: k, rank: Math.round(Math.abs(a) * 1e4) * 2 + (a < 0 ? 1 : 0) });
        q += DIRS[side][0];
        r += DIRS[side][1];
      }
    }
    ring.sort((x, y) => x.rank - y.rank);
    out.push(...ring);
  }
  return out;
})();

function carve(ram, size) {
  const total = Math.floor(ram / size);
  const vps = Math.floor((ram * RAM_CEILING) / size);
  let ring = 0;
  while (3 * ring * (ring + 1) + 1 < total) ring++;
  // The honeycomb's corners face the plate's flat sides: keep them inside its inradius.
  const cell = Math.min(46, (PLATE_R * (SQRT3 / 2) * 0.92) / (SQRT3 * ring + 1));
  const cells = SPIRAL.slice(0, total).map((p, i) => ({
    i,
    x: cell * SQRT3 * (p.q + p.r / 2),
    y: cell * 1.5 * p.r,
    host: i < total - vps,
    k: ring > 1 ? Math.min(1, Math.max(0, (p.ring - 1) / (ring - 1))) : 0,
  }));
  return { vps, hostGb: ram - vps * size, cell, cells };
}

function ChipRow({ label, name, options, value, onChange }) {
  const id = useId();
  return (
    <div className={s.chipRow} role="radiogroup" aria-labelledby={id}>
      <span id={id} className={s.chipLabel}>{label}</span>
      <span className={s.chips}>
        {options.map((v) => (
          <label key={v} className={s.chip}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
            <span>{v} GB</span>
          </label>
        ))}
      </span>
    </div>
  );
}

function Carve() {
  const t = useTranslations('installHypervisor');
  const ids = useId();
  const [ram, setRam] = useState(128);
  const [size, setSize] = useState(2);
  const c = useMemo(() => carve(ram, size), [ram, size]);
  const scale = (c.cell * 0.9).toFixed(3);
  const m = (chunks) => <b className={s.mono}>{chunks}</b>;
  return (
    <figure className={s.carve}>
      <figcaption className={s.carveTitle}>{t('carveTitle')}</figcaption>
      <svg className={s.carveSvg} viewBox="-180 -206 360 412" role="img" aria-label={t('carveAria', { ram, n: c.vps, size })}>
        <polygon className={s.plate} points={hexPoints(0, 0, PLATE_R)} />
        {c.cells.map((cell) => (
          <g key={cell.i} className={s.cellPos}
            style={{ transform: `translate(${cell.x.toFixed(2)}px, ${cell.y.toFixed(2)}px) scale(${scale})` }}>
            <polygon className={cell.host ? `${s.cell} ${s.cellHost}` : s.cell} points={UNIT_HEX}
              style={{ '--k': cell.k.toFixed(3), animationDelay: `${Math.min(cell.i * 4, 640)}ms` }} />
          </g>
        ))}
      </svg>
      <ul className={s.legend}>
        <li><i className={`${s.sw} ${s.swVps}`} aria-hidden="true" /><span>{t.rich('carveVps', { n: c.vps, size, m })}</span></li>
        <li><i className={`${s.sw} ${s.swHost}`} aria-hidden="true" /><span>{t.rich('carveHost', { gb: c.hostGb, m })}</span></li>
      </ul>
      <div className={s.carveControls}>
        <ChipRow label={t('carveRam')} name={`${ids}ram`} options={RAM_OPTIONS} value={ram} onChange={setRam} />
        <ChipRow label={t('carveSize')} name={`${ids}size`} options={SIZE_OPTIONS} value={size} onChange={setSize} />
      </div>
      <p className={s.carveNote}>{t('carveNote')}</p>
    </figure>
  );
}

function Hero() {
  const t = useTranslations('installHypervisor');
  return (
    <section className={s.hero}>
      <div className={s.heroCopy}>
        <h1 className={s.h1}>{t('heroTitle1')} <span>{t('heroTitle2')}</span></h1>
        <p className={s.heroSub}>{t('heroSub')}</p>
        <div className={s.ctas}>
          <a href="#start" className={s.btnPrimary}>{t('ctaStart')} <ArrowRight size={18} aria-hidden="true" /></a>
          <a href="#how" className={s.btnGhost}>{t('ctaHow')}</a>
        </div>
        <ul className={s.trust}>
          {['trustCheck', 'trustLog', 'trustNoPass'].map((k) => (
            <li key={k}><Check size={15} strokeWidth={2.5} aria-hidden="true" />{t(k)}</li>
          ))}
        </ul>
      </div>
      <Carve />
    </section>
  );
}

// ── Start form: the non-secret draft the wizard hydrates ────────────────────
function Field({ id, label, hint, required, children }) {
  return (
    <div className={s.field}>
      <label className={s.fieldLabel} htmlFor={id}>
        {label}{required && <span className={s.req} aria-hidden="true">*</span>}
      </label>
      {children}
      {hint && <span className={s.hint} id={`${id}-hint`}>{hint}</span>}
    </div>
  );
}

function HexMark() {
  return (
    <span className={s.hexMark} aria-hidden="true">
      <svg viewBox="-12 -13 24 26"><polygon points={hexPoints(0, 0, 11)} /></svg>
      <Check size={12} strokeWidth={3.2} />
    </span>
  );
}

function StartForm() {
  const t = useTranslations('installHypervisor');
  const router = useRouter();
  const { user } = useAuth();
  const { addToast } = useToast();
  const ids = useId();
  const [form, setForm] = useState({
    platform: 'PROXMOX',
    host: '',
    port: 22,
    sshUser: 'root',
    fqdn: '',
    ip: '',
    // VirtFusion: what goes on the box + optional panel domain
    vfRole: 'allinone',
    vfDomain: '',
  });
  const update = (patch) => setForm((f) => ({ ...f, ...patch }));
  const b = (chunks) => <b>{chunks}</b>;

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.host.trim()) return addToast(t('hostRequired'), 'error');
    // Persist non-secret form state so the authenticated wizard can prefill.
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...form, savedAt: Date.now() }));
    } catch { /* sessionStorage disabled — non-fatal */ }
    if (user) {
      router.push(WIZARD);
    } else {
      addToast(t('registerFirst'), 'success');
      router.push(`/auth/register?role=seller&next=${WIZARD}`);
    }
  }

  return (
    <section id="start" className={s.start} aria-labelledby={`${ids}h`}>
      <div className={s.startHead}>
        <h2 id={`${ids}h`} className={s.h2}>{t('startTitle')}</h2>
        <p className={s.lead}>{user ? t('startSubUser') : t('startSub')}</p>
      </div>

      <form className={s.form} onSubmit={handleSubmit}>
        <div role="radiogroup" aria-labelledby={`${ids}p`}>
          <h3 id={`${ids}p`} className={s.groupHead}>{t('groupPanel')}</h3>
          <div className={s.platforms}>
            {PLATFORMS.map((p) => {
              const active = form.platform === p.id;
              return (
                <label key={p.id} className={s.platform} data-active={active || undefined}>
                  <input type="radio" name={`${ids}platform`} value={p.id} checked={active}
                    onChange={() => update({ platform: p.id })} className={s.srOnly}
                    aria-labelledby={`${ids}${p.id}n`} aria-describedby={`${ids}${p.id}d`} />
                  <span className={s.platformTop}>
                    <HexMark />
                    <span id={`${ids}${p.id}n`} className={s.platformName}>{p.name}</span>
                    {p.recommended && <span className={s.pill}>{t('recommended')}</span>}
                  </span>
                  <span id={`${ids}${p.id}d`} className={s.platformBody}>
                    <span className={s.platformFit}>{t(p.fit)}</span>
                    <span className={s.specs}>
                      <span><span className={s.k}>{t('rowOs')}</span><span className={s.v}>{p.osKey ? t(p.osKey) : p.os}</span></span>
                      <span><span className={s.k}>{t('rowPort')}</span><span className={`${s.v} ${s.mono}`}>{p.port}</span></span>
                      <span><span className={s.k}>{t('rowNode')}</span><span className={s.v}>{t(p.node)}</span></span>
                      <span><span className={s.k}>{t('rowCost')}</span><span className={s.v}>{t(p.cost)}</span></span>
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <p className={s.soon}>{t('solusSoon')}</p>
        </div>

        <div>
          <h3 className={s.groupHead}>{t('groupServer')}</h3>
          <div className={s.fields}>
            <Field id={`${ids}host`} label={t('hostLabel')} required>
              <input id={`${ids}host`} className={`form-input ${s.monoInput}`} placeholder="203.0.113.10"
                autoComplete="off" spellCheck={false} required aria-required="true"
                value={form.host} onChange={(e) => update({ host: e.target.value })} />
            </Field>
            <Field id={`${ids}port`} label={t('portLabel')}>
              <input id={`${ids}port`} className={`form-input ${s.monoInput}`} type="number" min={1} max={65535}
                value={form.port} onChange={(e) => update({ port: e.target.value })} />
            </Field>
            <Field id={`${ids}user`} label={t('userLabel')}>
              <input id={`${ids}user`} className={`form-input ${s.monoInput}`} placeholder="root"
                autoComplete="off" spellCheck={false}
                value={form.sshUser} onChange={(e) => update({ sshUser: e.target.value })} />
            </Field>
          </div>

          {form.platform === 'PROXMOX' && (
            <div className={s.fields2}>
              <Field id={`${ids}fqdn`} label={t('fqdnLabel')} hint={t('fqdnHint')}>
                <input id={`${ids}fqdn`} className={`form-input ${s.monoInput}`} placeholder="pve.example.com"
                  autoComplete="off" spellCheck={false} aria-describedby={`${ids}fqdn-hint`}
                  value={form.fqdn} onChange={(e) => update({ fqdn: e.target.value })} />
              </Field>
              <Field id={`${ids}ip`} label={t('publicIpLabel')} hint={t('publicIpHint')}>
                <input id={`${ids}ip`} className={`form-input ${s.monoInput}`} placeholder="203.0.113.10"
                  autoComplete="off" spellCheck={false} aria-describedby={`${ids}ip-hint`}
                  value={form.ip} onChange={(e) => update({ ip: e.target.value })} />
              </Field>
            </div>
          )}

          {form.platform === 'VIRTUALIZOR' && (
            <p className={s.inlineNote}><Info size={16} aria-hidden="true" />{t('vzNote')}</p>
          )}

          {form.platform === 'VIRTFUSION' && (
            <div className={s.vf}>
              <div role="radiogroup" aria-labelledby={`${ids}role`}>
                <span id={`${ids}role`} className={s.fieldLabel}>{t('vfRoleSection')}</span>
                <span className={s.seg}>
                  {VF_ROLES.map(([v, k]) => (
                    <label key={v} className={s.segOpt}>
                      <input type="radio" name={`${ids}vfrole`} value={v} checked={form.vfRole === v}
                        onChange={() => update({ vfRole: v })} />
                      <span>{t(k)}</span>
                    </label>
                  ))}
                </span>
              </div>
              {form.vfRole !== 'hypervisor' && (
                <Field id={`${ids}domain`} label={t('vfDomainLabel')} hint={t('vfDomainHint')}>
                  <input id={`${ids}domain`} className={`form-input ${s.monoInput}`} placeholder="cp.example.com"
                    autoComplete="off" spellCheck={false} aria-describedby={`${ids}domain-hint`}
                    value={form.vfDomain} onChange={(e) => update({ vfDomain: e.target.value })} />
                </Field>
              )}
            </div>
          )}
        </div>

        <div className={s.notes}>
          <p className={s.note}><Lock size={16} aria-hidden="true" /><span>{t.rich('noteSecret', { b })}</span></p>
          <p className={`${s.note} ${s.noteWarn}`}><AlertTriangle size={16} aria-hidden="true" /><span>{t.rich('noteFresh', { b })}</span></p>
        </div>

        <div className={s.submitRow}>
          <button type="submit" className={s.btnPrimary}>
            {user ? t('btnContinueInstall') : t('btnRegisterToInstall')} <ArrowRight size={18} aria-hidden="true" />
          </button>
          {!user && (
            <p className={s.loginLine}>
              {t('alreadyAccount')}{' '}
              <Link href={`/auth/login?next=${encodeURIComponent(WIZARD)}`}>{t('loginArrow')}</Link>
            </p>
          )}
        </div>
      </form>
    </section>
  );
}

// ── How it works: the steps beside a replay of the installer's log ──────────
// s = the step (HOW index) each line belongs to. Lines and step labels are the real formats
// (installer/index.js, ssh.js waitForReboot, preflight checks, recipes/proxmox.js), shortened.
const LOG = [
  { s: 0, kind: 'sys', text: '› Starting PROXMOX install on 203.0.113.10:22' },
  { s: 1, kind: 'sys', text: '› Running preflight checks…' },
  { s: 1, kind: 'pass', text: '› [pass] Root access — uid=0' },
  { s: 1, kind: 'pass', text: '› [pass] Operating system — Debian GNU/Linux 12 (bookworm) → Proxmox VE 8' },
  { s: 1, kind: 'pass', text: '› [pass] CPU architecture — x86_64' },
  { s: 1, kind: 'pass', text: '› [pass] Hardware virtualization — VT-x / AMD-V flags present' },
  { s: 1, kind: 'pass', text: '› [pass] Memory — 62.7 GB' },
  { s: 2, kind: 'step', text: '› ──▶ Step 1/12: Preparing base packages' },
  { s: 2, kind: 'step', text: '› ──▶ Step 3/12: Adding Proxmox VE repository' },
  { s: 2, kind: 'step', text: '› ──▶ Step 5/12: Installing the Proxmox kernel' },
  { s: 2, kind: 'step', text: '› ──▶ Step 6/12: Rebooting into the Proxmox kernel' },
  { s: 2, kind: 'sys', text: '› Waiting ~15s for the server to go down…', pause: 1100 },
  { s: 2, kind: 'sys', text: '› Server is back after 4 attempt(s), uptime 38s.' },
  { s: 2, kind: 'step', text: '› ──▶ Step 7/12: Installing Proxmox VE' },
  { s: 2, kind: 'step', text: '› ──▶ Step 9/12: Final reboot onto Proxmox' },
  { s: 2, kind: 'step', text: '› ──▶ Step 12/12: Verifying the installation' },
  { s: 2, kind: 'done', text: '› ✔ Install complete. Control panel: https://203.0.113.10:8006' },
  { s: 3, kind: 'done', text: '› ✔ Added to your nodes: pve-01' },
];
// [i18n key, illustration in public/home/icons] — the owner's own artwork (*-v2, 2026-10-07).
const HOW = [['how1', 'i1-ssh-v2'], ['how2', 'i2-check-v2'], ['how3', 'i3-log-v2'], ['how4', 'i4-node-v2'], ['how5', 'i5-sell-v2']];
const LINE_MS = 380;

// Can the log replay itself? false on the server (and so during hydration) and under reduced
// motion: those get the whole log as static text.
const REDUCE = '(prefers-reduced-motion: reduce)';
function subscribeMotion(cb) {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
const motionOk = () => !window.matchMedia(REDUCE).matches && typeof IntersectionObserver !== 'undefined';

function HowItWorks() {
  const t = useTranslations('installHypervisor');
  const headId = useId();
  const logRef = useRef(null);
  const timer = useRef(null);
  const animate = useSyncExternalStore(subscribeMotion, motionOk, () => false);
  const [started, setStarted] = useState(false);
  const [shown, setShown] = useState(0);
  const [playing, setPlaying] = useState(false);

  const play = useCallback(() => {
    clearTimeout(timer.current);
    let i = 0;
    setStarted(true);
    setShown(0);
    setPlaying(true);
    const tick = () => {
      i += 1;
      setShown(i);
      if (i >= LOG.length) { setPlaying(false); return; }
      timer.current = setTimeout(tick, LOG[i - 1].pause || LINE_MS);
    };
    timer.current = setTimeout(tick, 450);
  }, []);

  // Play once when the log scrolls into view.
  useEffect(() => {
    const el = logRef.current;
    if (!animate || !el) return undefined;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); play(); }
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [animate, play]);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Waiting for the first view = empty log; static (server, reduced motion) = the whole log.
  const visible = started ? shown : (animate ? 0 : LOG.length);
  const finished = visible >= LOG.length;
  const active = finished ? HOW.length - 1 : (visible > 0 ? LOG[visible - 1].s : 0);

  return (
    <section id="how" className={s.how} aria-labelledby={headId}>
      <div className={s.howHead}>
        <h2 id={headId} className={`${s.h2} ${s.onBand}`}>{t('howTitle')}</h2>
        <p className={s.howSub}>{t('howSub')}</p>
      </div>
      <div className={s.howGrid}>
        <ol className={s.steps}>
          {HOW.map(([k, art], i) => (
            <li key={k} data-state={i < active ? 'done' : i === active ? 'now' : 'next'}
              style={{ '--st': `var(--step-${i + 1})`, '--st-next': `var(--step-${Math.min(i + 2, HOW.length)})` }}>
              <span className={s.stepHex} aria-hidden="true">
                <span className={s.stepPlate}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/home/icons/${art}.webp`} width={48} height={48} alt="" loading="lazy" decoding="async" />
                </span>
                <b>{i + 1}</b>
              </span>
              <div className={s.stepText}>
                <h3 className={s.stepT}>{t(`${k}t`)}</h3>
                <p className={s.stepD}>{t(`${k}d`)}</p>
              </div>
            </li>
          ))}
        </ol>
        <figure className={s.log} ref={logRef}>
          <figcaption className={s.logBar}>
            <span className={s.logTitle}>{t('logTitle')} <span className={s.logTag}>{t('logExample')}</span></span>
            <button type="button" className={s.logReplay} onClick={play} disabled={playing}>
              <RotateCcw size={14} aria-hidden="true" /> {t('logReplay')}
            </button>
          </figcaption>
          <div className={s.logBody}>
            {LOG.slice(0, visible).map((l, i) => (
              <div key={i} className={`${s.logLine} ${s[`l_${l.kind}`]}`}>{l.text}</div>
            ))}
            {playing && <div className={s.logLine}><span className={s.caret} aria-hidden="true" /></div>}
          </div>
        </figure>
      </div>
    </section>
  );
}

function Faq() {
  const t = useTranslations('installHypervisor');
  const headId = useId();
  return (
    <section className={s.faqSec} aria-labelledby={headId}>
      <h2 id={headId} className={`${s.h2} ${s.center}`}>{t('faqTitle')}</h2>
      <div className={s.faq}>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <details key={n} className={s.faqItem}>
            <summary className={s.faqQ}>{t(`faq${n}q`)}<ChevronDown size={18} className={s.faqChevron} aria-hidden="true" /></summary>
            <p className={s.faqA}>{t(`faq${n}a`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

// Closing visual: the marketplace honeycomb (logo hub, seller nodes, faint outer ring) with one
// open slot lit — the visitor's server. Decoration only.
const CLUSTER_R = 30;
const RING1 = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const RING2 = [[2, 0], [2, -1], [2, -2], [1, -2], [0, -2], [-1, -1], [-2, 0], [-2, 1], [-2, 2], [-1, 2], [0, 2], [1, 1]];
const OPEN_SLOTS = new Set([5, 9]);
const YOUR_SLOT = 1;
const axial = ([q, r]) => [CLUSTER_R * SQRT3 * (q + r / 2), CLUSTER_R * 1.5 * r];

function SlotHoneycomb() {
  const r = CLUSTER_R * 0.92;
  const [yx, yy] = axial(RING2[YOUR_SLOT]);
  return (
    <svg className={s.slotNet} viewBox="-150 -125 300 250" aria-hidden="true">
      <defs>
        <linearGradient id="ihHubGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--run-a)' }} />
          <stop offset="1" style={{ stopColor: 'var(--run-b)' }} />
        </linearGradient>
      </defs>
      {RING2.map((c, i) => {
        if (i === YOUR_SLOT) return null;
        const [x, y] = axial(c);
        return OPEN_SLOTS.has(i) ? (
          <g key={i} className={s.slotOpen}>
            <polygon points={hexPoints(x, y, r)} />
            <path d={`M${x - 6},${y}H${x + 6}M${x},${y - 6}V${y + 6}`} />
          </g>
        ) : <polygon key={i} className={s.slotFaint} points={hexPoints(x, y, r)} />;
      })}
      {RING1.map((c) => {
        const [x, y] = axial(c);
        return <line key={`l${c}`} className={s.slotSpoke} x1="0" y1="0" x2={x} y2={y} />;
      })}
      <line className={s.slotSpokeYou} x1="0" y1="0" x2={yx} y2={yy} />
      {RING1.map((c, i) => {
        const [x, y] = axial(c);
        return <polygon key={`n${c}`} className={s.slotNode} style={{ '--sn': `var(--step-${(i % 5) + 1})` }} points={hexPoints(x, y, r)} />;
      })}
      <polygon points={hexPoints(0, 0, r)} fill="url(#ihHubGrad)" />
      <circle className={s.slotHubDot} cx="0" cy="0" r="4.5" />
      <g className={s.slotYou}>
        <polygon className={s.slotYouPulse} points={hexPoints(yx, yy, r)} />
        <polygon className={s.slotYouCell} points={hexPoints(yx, yy, r)} />
        <path d={`M${yx - 7},${yy}H${yx + 7}M${yx},${yy - 7}V${yy + 7}`} />
      </g>
    </svg>
  );
}

function Closing({ stats }) {
  const t = useTranslations('installHypervisor');
  const headId = useId();
  const sub = stats && stats.sellers > 0 && stats.locations > 0
    ? t('endSub', { sellers: stats.sellers, locations: stats.locations })
    : t('endSubPlain');
  return (
    <section className={s.end} aria-labelledby={headId}>
      <div className={s.endCopy}>
        <h2 id={headId} className={s.endTitle}>{t('endTitle1')} <span>{t('endTitle2')}</span></h2>
        <p className={s.endSub}>{sub}</p>
        <div className={s.ctas}>
          <a href="#start" className={s.btnMint}>{t('ctaStart')} <ArrowRight size={18} aria-hidden="true" /></a>
          <Link href="/docs/seller" className={s.btnOutlineLight}>{t('endGuide')}</Link>
        </div>
      </div>
      <SlotHoneycomb />
    </section>
  );
}

/** stats = { sellers, locations } from /api/marketplace/stats, or null when it could not load. */
export default function InstallHypervisor({ stats = null }) {
  return (
    <div className={s.page}>
      <Hero />
      <StartForm />
      <HowItWorks />
      <Faq />
      <Closing stats={stats} />
    </div>
  );
}
