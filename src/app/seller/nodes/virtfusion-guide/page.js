'use client';

/**
 * VirtFusion setup guide for sellers: from an installed panel to VPS selling on NodeKPT.
 *
 * Every VirtFusion menu path follows the official docs (docs.virtfusion.com: Quick Admin
 * Setup, API, Licensing, Trusted Hosts). Every NodeKPT label and error message is quoted
 * from the live UI (sellerNodes / sellerNodeInstall / sellerPackages / sellerNodeOsImages)
 * and backend (services/hypervisor/virtfusion.js, installer verify). When one of those
 * changes, update the `vfGuide` messages too — the guide must stay true.
 * Opened from the install result card, the VirtFusion add-node form and the installer.
 *
 * Part D (NAT with a MikroTik CHR) follows the run on the owner's VirtFusion 7.0 / Debian 12
 * server on 2026-10-10: host bridges vmbr1 (LAN) + vmbr2 (routed WAN link), a CHR libvirt VM
 * outside VirtFusion (its anti-spoof filter would drop forwarded traffic), the CHR config, the
 * NAT IP block and the NodeKPT NAT router. Its commands are built from the seller's own values.
 */
import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Download, Plus, CheckCircle2, Info, AlertTriangle, Copy, Check, LifeBuoy } from 'lucide-react';
import styles from '../../../components/dashboard.module.css';
import s from './guide.module.css';
import { NODEKPT_EGRESS_V4, NODEKPT_EGRESS_V6 } from '../../../lib/nodekptEgress';
import { isIPv4 } from '../../../lib/ipv4Plan';

const RICH = {
  b: (c) => <b>{c}</b>,
  c: (c) => <code className={s.code}>{c}</code>,
  i: (c) => <i>{c}</i>, // VirtFusion's own on-screen wording, quoted verbatim
};
const DOCS = {
  a1: (c) => <a href="https://docs.virtfusion.com/administration/quick-admin-setup" target="_blank" rel="noreferrer">{c}</a>,
  a2: (c) => <a href="https://docs.virtfusion.com/api" target="_blank" rel="noreferrer">{c}</a>,
};
const TROUBLE = ['ts1', 'ts2', 'ts3', 'ts4', 'ts5', 'ts6', 'ts7', 'ts8', 'ts9', 'ts10', 'ts11', 'ts12', 'ts13', 'ts14', 'ts15', 'ts16', 'ts17', 'ts18', 'ts19', 'ts20', 'ts21'];

// ---- Part D: NAT with a MikroTik CHR. Commands are built from the seller's values; an empty or
// invalid field keeps its CAPITAL placeholder. Comments inside the commands stay English.
const CHR_VERSION = '6.49.18';
const IFACE_RE = /^[a-zA-Z0-9._-]{1,15}$/;
const PASS_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

function natValues(v) {
  const ip = (x, ph) => (isIPv4(x) ? x.trim() : ph);
  return {
    wan: IFACE_RE.test(v.wan.trim()) ? v.wan.trim() : 'WAN_IF',
    main: ip(v.main, 'MAIN_IP'),
    nat: ip(v.nat, 'NAT_IP'),
    my: ip(v.my, 'YOUR_IP'),
  };
}

const hostBlock = (n, sameSubnet) => [
  'cp /etc/network/interfaces /root/interfaces.bak-$(date +%F-%H%M)',
  'dpkg -s bridge-utils >/dev/null 2>&1 || apt-get install -y bridge-utils',
  `grep -q "^auto vmbr1" /etc/network/interfaces || cat >> /etc/network/interfaces <<'EOF'`,
  '',
  '# NAT LAN for VPS + MikroTik CHR (no host IP: the CHR is the gateway)',
  'auto vmbr1',
  'iface vmbr1 inet manual',
  '    bridge_ports none',
  '    bridge_stp off',
  '    bridge_fd 0',
  'EOF',
  `grep -q "^auto vmbr2" /etc/network/interfaces || cat >> /etc/network/interfaces <<'EOF'`,
  '',
  `# WAN link to the MikroTik CHR: ${n.nat} reaches this server and is passed on here`,
  'auto vmbr2',
  'iface vmbr2 inet static',
  `    address ${n.main}/32`,
  '    bridge_ports none',
  '    bridge_stp off',
  '    bridge_fd 0',
  `    up ip route add ${n.nat}/32 dev vmbr2`,
  `    down ip route del ${n.nat}/32 dev vmbr2`,
  // Same subnet as the main IP: the provider ARPs for the CHR IP, so this host answers for it.
  ...(sameSubnet ? [`    up ip neigh add proxy ${n.nat} dev ${n.wan}`, `    down ip neigh del proxy ${n.nat} dev ${n.wan}`] : []),
  'EOF',
  "echo 'net.ipv4.ip_forward=1' > /etc/sysctl.d/99-chr-forward.conf",
  'sysctl -p /etc/sysctl.d/99-chr-forward.conf',
  'ifup vmbr1; ifup vmbr2',
  `ufw route allow in on ${n.wan} out on vmbr2`,
  `ufw route allow in on vmbr2 out on ${n.wan}`,
  '[ "$(sysctl -n net.bridge.bridge-nf-call-iptables 2>/dev/null)" = "1" ] && ufw route allow in on vmbr1 out on vmbr1',
  `ip -br link | grep -E "vmbr|${n.wan}"`,
  'ip route | grep vmbr2',
].join('\n');

const CHR_VM_BLOCK = [
  'apt-get install -y unzip virtinst',
  'cd /var/lib/libvirt/images',
  `wget https://download.mikrotik.com/routeros/${CHR_VERSION}/chr-${CHR_VERSION}.img.zip`,
  `unzip chr-${CHR_VERSION}.img.zip && rm chr-${CHR_VERSION}.img.zip`,
  `qemu-img resize -f raw chr-${CHR_VERSION}.img +2G`,
  'virt-install --name chr-nat --memory 256 --vcpus 1 --import \\',
  `  --disk path=/var/lib/libvirt/images/chr-${CHR_VERSION}.img,format=raw,bus=sata \\`,
  '  --network bridge=vmbr2,model=virtio \\',
  '  --network bridge=vmbr1,model=virtio \\',
  '  --osinfo generic --graphics vnc,listen=127.0.0.1,port=5999 --noautoconsole',
  'virsh autostart chr-nat',
  'virsh list --all',
].join('\n');

const chrConsoleLines = (n) => [
  '/user set admin password=PASSWORD_ADMIN',
  `/ip address add address=${n.nat}/32 network=${n.main} interface=ether1`,
  `/ip route add gateway=${n.main}`,
  '/ping 8.8.8.8 count=3',
].join('\n');

const chrConfigBlock = (n, nodekptIp, apiPassword) => [
  '/ip dns set servers=1.1.1.1,8.8.8.8',
  '/ip address add address=192.168.1.1/24 interface=ether2',
  '/ip firewall nat add chain=srcnat out-interface=ether1 action=masquerade',
  '/ip service set winbox port=8292',
  '/ip service disable telnet,ftp,www,api-ssl',
  `/ip service set api address=${nodekptIp}/32`,
  '/ip firewall filter add chain=input connection-state=established,related action=accept',
  `/ip firewall filter add chain=input protocol=tcp dst-port=8728 src-address=${nodekptIp} action=accept`,
  `/ip firewall filter add chain=input protocol=tcp dst-port=22,8292 src-address=${n.my} action=accept`,
  '/ip firewall filter add chain=input in-interface=ether1 action=drop',
  '/user group add name=nodekpt policy=read,write,api',
  `/user add name=nodekpt-api group=nodekpt address=${nodekptIp}/32 password=${apiPassword || 'PASSWORD_API'}`,
].join('\n');

/** An IP the seller has to type into the token allow-list: shown in mono, one-click copy. */
function IpChip({ value }) {
  const t = useTranslations('vfGuide');
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch { /* clipboard blocked — the address stays visible to copy by hand */ }
  }
  return (
    <span className={s.ipChip}>
      <code>{value}</code>
      <button type="button" className={s.copyBtn} onClick={copy} aria-label={t('copyAria', { value })}>
        {done ? <Check size={12} /> : <Copy size={12} />} {done ? t('copied') : t('copy')}
      </button>
    </span>
  );
}

function Step({ id, n, title, where, items, check, note, warn }) {
  const t = useTranslations('vfGuide');
  return (
    <article id={id} className={s.step} aria-labelledby={`${id}-title`}>
      <span className={s.stepNum}>{n}</span>
      <div className={s.stepBody}>
        <h3 id={`${id}-title`} className={s.stepTitle}>{title}</h3>
        {where && (
          <div className={s.where}>
            <span>{t('whereLabel')}</span>
            <span className={s.path}>{where}</span>
          </div>
        )}
        <ul className={s.items}>
          {items.map((item, i) => <li key={i}>{item}</li>)}
        </ul>
        {check && <p className={s.check}><CheckCircle2 size={15} aria-hidden="true" /><span><b>{t('checkLabel')}</b> {check}</span></p>}
        {note && <p className={s.note}><Info size={15} aria-hidden="true" /><span>{note}</span></p>}
        {warn && <p className={s.warn}><AlertTriangle size={15} aria-hidden="true" /><span>{warn}</span></p>}
      </div>
    </article>
  );
}

function PartTitle({ letter, children }) {
  return <h2 className={s.partTitle}><span className={s.letter} aria-hidden="true">{letter}</span>{children}</h2>;
}

/** A command block to paste, with one-click copy (the text is selectable too). */
function CodeBlock({ text, label }) {
  const t = useTranslations('vfGuide');
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch { /* clipboard blocked — the commands stay selectable */ }
  }
  return (
    <span className={s.codeWrap}>
      <pre className={s.codeBlock}><code>{text}</code></pre>
      <button type="button" className={`${s.copyBtn} ${s.codeCopy}`} onClick={copy} aria-label={t('copyAria', { value: label })}>
        {done ? <Check size={12} /> : <Copy size={12} />} {done ? t('copied') : t('copy')}
      </button>
    </span>
  );
}

function NatField({ id, label, hint, error, ...input }) {
  return (
    <span className={s.natField}>
      <label htmlFor={id}>{label}</label>
      <input id={id} className="form-input" autoComplete="off" spellCheck={false} aria-invalid={error ? true : undefined} {...input} />
      {error ? <span className={s.natFieldErr}>{error}</span> : hint ? <span className={s.natFieldHint}>{hint}</span> : null}
    </span>
  );
}

/**
 * Part D — NAT with a MikroTik CHR on a VirtFusion hypervisor. D1–D7 build the server side and
 * register the router; D8 attaches it to the node, after which NodeKPT creates each private-IP
 * VPS's port forwards (backend: services/virtfusionNat + the provisioner).
 */
function NatPart({ r }) {
  const t = useTranslations('vfGuide');
  const [v, setV] = useState({ wan: '', main: '', nat: '', my: '', same: false });
  const [apiPassword, setApiPassword] = useState('');
  const n = natValues(v);
  const set = (key) => (e) => setV((p) => ({ ...p, [key]: key === 'same' ? e.target.checked : e.target.value }));
  const badIp = (x) => (x.trim() && !isIPv4(x) ? t('dInvalidIp') : null);
  const complete = n.wan !== 'WAN_IF' && n.main !== 'MAIN_IP' && n.nat !== 'NAT_IP' && n.my !== 'YOUR_IP';
  function generatePassword() {
    const bytes = new Uint32Array(20);
    crypto.getRandomValues(bytes);
    setApiPassword(Array.from(bytes, (x) => PASS_CHARS[x % PASS_CHARS.length]).join(''));
  }
  const values = { natIp: n.nat, nodekptIp: NODEKPT_EGRESS_V4 };

  return (
    <section id="part-d" className={s.part}>
      <PartTitle letter="D">{t('partD')}</PartTitle>
      <p className={s.partIntro}>{t('partDIntro')}</p>

      <Step id="d1" n="D1" title={t('d1Title')} where={t('d1Where')}
        items={[
          r('d1i1'),
          <>{r('d1i2')}<CodeBlock text={'ip -4 addr show\nip route'} label="D1" /></>,
          <>
            {r('d1i3')}
            <span className={s.natForm}>
              <span className={s.natFormHead}><b>{t('dFormTitle')}</b><span>{t('dFormHint')}</span></span>
              <span className={s.natGrid}>
                <NatField id="nat-wan" label={t('dFieldWan')} hint={t('dFieldWanHint')} placeholder="enp3s0" value={v.wan} onChange={set('wan')}
                  error={v.wan.trim() && !IFACE_RE.test(v.wan.trim()) ? t('dInvalidIf') : null} />
                <NatField id="nat-main" label={t('dFieldMain')} placeholder="203.0.113.10" value={v.main} onChange={set('main')} error={badIp(v.main)} />
                <NatField id="nat-ip" label={t('dFieldNat')} placeholder="203.0.113.20" value={v.nat} onChange={set('nat')} error={badIp(v.nat)} />
                <NatField id="nat-my" label={t('dFieldMy')} placeholder="198.51.100.7" value={v.my} onChange={set('my')} error={badIp(v.my)} />
              </span>
              <label className={s.natCheck}><input type="checkbox" checked={v.same} onChange={set('same')} /> <span>{t('dFieldSame')}</span></label>
              {!complete && <span className={s.natHint}>{t('dFillFirst')}</span>}
            </span>
          </>,
        ]}
        check={r('d1Check')} />

      <Step id="d2" n="D2" title={t('d2Title')} where={t('d2Where')}
        items={[<>{r('d2i1')}<CodeBlock text={hostBlock(n, v.same)} label="D2" /></>]}
        check={r('d2Check', values)} note={r('d2Note')} />

      <Step id="d3" n="D3" title={t('d3Title')} where={t('d3Where')}
        items={[<>{r('d3i1')}<CodeBlock text={CHR_VM_BLOCK} label="D3" /></>]}
        check={r('d3Check')} note={r('d3Note')} />

      <Step id="d4" n="D4" title={t('d4Title')} where={t('d4Where')}
        items={[
          <>{r('d4i1')}<CodeBlock text={`ssh -L 5999:127.0.0.1:5999 root@${n.main}`} label="D4" /></>,
          r('d4i2'),
          <>{r('d4i3')}<CodeBlock text={chrConsoleLines(n)} label="D4" /></>,
        ]}
        check={r('d4Check')} />

      <Step id="d5" n="D5" title={t('d5Title')} where={t('d5Where')}
        items={[
          <>
            {r('d5i1')}
            <CodeBlock text={`ssh admin@${n.nat}`} label="D5" />
            <span className={s.passRow}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={generatePassword}>{apiPassword ? t('dPassAgain') : t('dPassBtn')}</button>
              {apiPassword && <span className={s.natFieldHint}>{t('dPassNote')}</span>}
            </span>
            <CodeBlock text={chrConfigBlock(n, NODEKPT_EGRESS_V4, apiPassword)} label="D5" />
          </>,
          r('d5i2'),
        ]}
        check={r('d5Check', values)} warn={r('d5Warn')} />

      <Step id="d6" n="D6" title={t('d6Title')} where={t('d6Where')}
        items={[r('d6i1'), r('d6i2'), r('d6i3'), r('d6i4')]}
        check={r('d6Check')} note={r('d6Note')} />

      <Step id="d7" n="D7" title={t('d7Title')} where={t('d7Where')}
        items={[r('d7i1', values), r('d7i2', values), r('d7i3')]}
        check={r('d7Check')} />

      <Step id="d8" n="D8" title={t('d8Title')} where={t('d8Where')}
        items={[r('d8i1'), r('d8i2', values), r('d8i3')]}
        check={r('d8Check', values)} note={r('d8Note')} />
    </section>
  );
}

export default function VirtFusionGuidePage() {
  const t = useTranslations('vfGuide');
  const ips = { ip4: NODEKPT_EGRESS_V4, ip6: NODEKPT_EGRESS_V6 };
  const r = (key, values) => t.rich(key, { ...RICH, ...values });

  return (
    <div className={s.wrap}>
      <header className={s.head}>
        <div className={s.headText}>
          <h1 className={styles.pageTitle}>{t('title')}</h1>
          <p className={styles.pageSubtitle}>{t('subtitle')}</p>
        </div>
        <div className={s.headActions}>
          <Link href="/seller/nodes/install" className="btn btn-secondary btn-sm"><Download size={14} /> {t('ctaInstall')}</Link>
          <Link href="/seller/nodes" className="btn btn-primary btn-sm"><Plus size={14} /> {t('ctaAddNode')}</Link>
        </div>
      </header>

      <nav className={s.overview} aria-label={t('overviewLabel')}>
        {[['a', 'A', 'ovA', 'ovADesc'], ['b', 'B', 'ovB', 'ovBDesc'], ['c', 'C', 'ovC', 'ovCDesc'], ['d', 'D', 'ovD', 'ovDDesc']].map(([id, letter, title, desc]) => (
          <a key={id} href={`#part-${id}`} className={s.ovCard}>
            <span className={s.letter} aria-hidden="true">{letter}</span>
            <span>
              <span className={s.ovTitle}>{t(title)}</span>
              <span className={s.ovDesc}>{t(desc)}</span>
            </span>
          </a>
        ))}
      </nav>

      <section id="part-a" className={s.part}>
        <PartTitle letter="A">{t('partA')}</PartTitle>
        <Step id="a1" n="A1" title={t('a1Title')} where={t('a1Where')}
          items={[r('a1i1'), r('a1i2'), r('a1i3')]} check={r('a1Check')} note={r('a1Note')} />
      </section>

      <section id="part-b" className={s.part}>
        <PartTitle letter="B">{t('partB')}</PartTitle>
        <p className={s.partIntro}>{t('partBIntro')}</p>
        {/* Menu paths follow the VirtFusion 7 panel itself (verified 2026-10-08 against the
            panel's UI bundle) — docs.virtfusion.com still shows the v6 menus. */}
        <Step id="b1" n="B1" title={t('b1Title')} where={t('b1Where')}
          items={[r('b1i1'), r('b1i2'), r('b1i3')]} check={r('b1Check')} />
        <Step id="b2" n="B2" title={t('b2Title')} where={t('b2Where')}
          items={[r('b2i1'), r('b2i2'), r('b2i3'), r('b2i4'), r('b2i5')]} check={r('b2Check')} warn={r('b2Warn')} note={r('b2Note')} />
        <Step id="b3" n="B3" title={t('b3Title')} where={t('b3Where')}
          items={[r('b3i1'), r('b3i2'), r('b3i3')]} check={r('b3Check')} />
        <Step id="b4" n="B4" title={t('b4Title')} where={t('b4Where')}
          items={[r('b4i1'), r('b4i2'), r('b4i3'), r('b4i4'), r('b4i5')]} check={r('b4Check')} warn={r('b4Warn')} />
        <Step id="b5" n="B5" title={t('b5Title')} where={t('b5Where')}
          items={[r('b5i1'), r('b5i2'), r('b5i3')]} check={r('b5Check')} />
        <Step id="b6" n="B6" title={t('b6Title')} where={t('b6Where')}
          items={[r('b6i1'), r('b6i2'), r('b6i3')]} check={r('b6Check')} note={r('b6Note')} />
        <Step id="b7" n="B7" title={t('b7Title')} where={t('b7Where')}
          items={[
            r('b7i1'),
            r('b7i2'),
            <>
              {r('b7i3')}
              <span className={s.ipRow}><IpChip value={ips.ip4} /><IpChip value={ips.ip6} /></span>
            </>,
            r('b7i4'),
            r('b7i5'),
            r('b7i6'),
          ]}
          check={r('b7Check')} />
      </section>

      <section id="part-c" className={s.part}>
        <PartTitle letter="C">{t('partC')}</PartTitle>
        <Step id="c1" n="C1" title={t('c1Title')} where={t('c1Where')}
          items={[r('c1i1'), r('c1i2'), r('c1iPortLoc'), r('c1i3'), r('c1i4')]} check={r('c1Check')} note={r('c1Note')} />
        <Step id="c2" n="C2" title={t('c2Title')} where={t('c2Where')}
          items={[r('c2i1'), r('c2i2'), r('c2i3'), r('c2i4')]} check={r('c2Check')} />
      </section>

      <NatPart r={r} />

      <section id="troubleshooting" className={s.part} aria-labelledby="ts-title">
        <h2 id="ts-title" className={s.partTitle}><LifeBuoy size={18} aria-hidden="true" /> {t('tsTitle')}</h2>
        <p className={s.partIntro}>{t('tsIntro')}</p>
        <div className={s.ts} role="table" aria-labelledby="ts-title">
          <div className={s.tsHead} role="row">
            <span role="columnheader">{t('tsColMsg')}</span>
            <span role="columnheader">{t('tsColFix')}</span>
          </div>
          {TROUBLE.map((k) => (
            <div key={k} className={s.tsRow} role="row">
              <span className={s.tsMsg} role="cell">{t(`${k}Msg`)}</span>
              <span className={s.tsFix} role="cell">{r(`${k}Fix`, ips)}</span>
            </div>
          ))}
        </div>
      </section>

      <p className={s.ref}>{t.rich('refNote', DOCS)}</p>
    </div>
  );
}
