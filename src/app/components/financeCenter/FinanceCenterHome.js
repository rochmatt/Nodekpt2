'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import FinanceCenterPanel from '../FinanceCenterPanel';
import ExplorerTab from './ExplorerTab';
import ReconcileTab from './ReconcileTab';
import SafeWithdrawalTab from './SafeWithdrawalTab';
import LedgerTab from './LedgerTab';
import ReportsTab from './ReportsTab';
import ProviderPayablesTab from './ProviderPayablesTab';
import FreeFundsBox from './FreeFundsBox';
import FundOriginTab from './FundOriginTab';
import { API, Resource, s, useResource } from './shared';
import page from '../financeCenter.module.css';

/**
 * Finance Center host: the page header and the tab bar.
 *
 * Only the active tab is mounted, so a tab fetches nothing until it is opened. The overview needs no
 * capabilities and keeps working if /capabilities fails; every other tab waits for it, because what the
 * admin may do (import, reconcile, attest, post) is decided by the server and only mirrored here.
 */
const TABS = [
  { key: 'overview' },
  { key: 'origin', Component: FundOriginTab },
  { key: 'providers', Component: ProviderPayablesTab },
  { key: 'explorer', Component: ExplorerTab },
  { key: 'reconcile', Component: ReconcileTab },
  { key: 'safe', Component: SafeWithdrawalTab },
  { key: 'ledger', Component: LedgerTab },
  { key: 'reports', Component: ReportsTab },
];
const KEYS = TABS.map(tab => tab.key);

const fromHash = () => {
  const hash = typeof window === 'undefined' ? '' : window.location.hash.replace(/^#/, '');
  return KEYS.includes(hash) ? hash : 'overview';
};

/**
 * The Finance Center is switched off on the server unless FINANCE_CENTER_ENABLED=true. The page asks first and shows
 * nothing else while it is off or unknown: the workspace below (and every request it makes) is only mounted after the server
 * answers `enabled: true`, so a switched-off server is never sent a finance request from this page.
 */
export default function FinanceCenterHome() {
  const availability = useResource(`${API}/availability`);
  return (
    <Resource resource={availability}>
      {state => (state.enabled === true ? <FinanceCenterWorkspace /> : <NotEnabled />)}
    </Resource>
  );
}

function NotEnabled() {
  const t = useTranslations('financeCenter');
  return (
    <div className={s.root}>
      <header className={page.header}>
        <div>
          <p className={page.eyebrow}>{t('eyebrow')}</p>
          <h1 className={page.title}>{t('title')}</h1>
        </div>
      </header>
      <div className={s.notice} data-tone="warn" role="status">
        <p><strong>{t('disabled.title')}</strong></p>
        <p>{t('disabled.body')}</p>
      </div>
    </div>
  );
}

function FinanceCenterWorkspace() {
  const t = useTranslations('financeCenter');
  const [active, setActive] = useState('overview');
  // Bumped after a withdrawal is recorded so the cards below the free-funds box reload: one answer on the page.
  const [version, setVersion] = useState(0);
  const capabilities = useResource(`${API}/capabilities`);
  const buttons = useRef({});

  // The URL hash is only known in the browser; read it after mount and follow back/forward.
  useEffect(() => {
    const sync = () => setActive(fromHash());
    const timer = setTimeout(sync, 0);
    window.addEventListener('hashchange', sync);
    return () => { clearTimeout(timer); window.removeEventListener('hashchange', sync); };
  }, []);

  const select = useCallback(key => {
    setActive(key);
    window.history.replaceState(null, '', `#${key}`);
  }, []);

  const onKeyDown = event => {
    const index = KEYS.indexOf(active);
    let next = null;
    if (event.key === 'ArrowRight') next = KEYS[(index + 1) % KEYS.length];
    else if (event.key === 'ArrowLeft') next = KEYS[(index - 1 + KEYS.length) % KEYS.length];
    else if (event.key === 'Home') next = KEYS[0];
    else if (event.key === 'End') next = KEYS[KEYS.length - 1];
    if (!next) return;
    event.preventDefault();
    select(next);
    const node = buttons.current[next];
    if (node) node.focus();
  };

  const current = TABS.find(tab => tab.key === active) || TABS[0];
  return (
    <div className={s.root}>
      <header className={page.header}>
        <div>
          <p className={page.eyebrow}>{t('eyebrow')}</p>
          <h1 className={page.title}>{t('title')}</h1>
          <p className={page.subtitle}>{t('subtitle')}</p>
        </div>
      </header>

      <div className={s.tabs} role="tablist" aria-label={t('tabs.label')} onKeyDown={onKeyDown}>
        {TABS.map(tab => (
          <button
            key={tab.key}
            ref={node => { buttons.current[tab.key] = node; }}
            type="button"
            role="tab"
            id={`fc-tab-${tab.key}`}
            aria-selected={active === tab.key}
            aria-controls={`fc-panel-${tab.key}`}
            tabIndex={active === tab.key ? 0 : -1}
            className={s.tab}
            onClick={() => select(tab.key)}
          >
            {t(`tabs.${tab.key}`)}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`fc-panel-${current.key}`} aria-labelledby={`fc-tab-${current.key}`} tabIndex={0} className={s.panel}>
        {current.Component ? (
          <Resource resource={capabilities}>{caps => <current.Component capabilities={caps} />}</Resource>
        ) : (
          <>
            {/* The free-funds answer first; recording a withdrawal waits for the server's capabilities. */}
            <FreeFundsBox capabilities={capabilities.data} onOpen={select} onChanged={() => setVersion(v => v + 1)} />
            <FinanceCenterPanel key={version} />
          </>
        )}
      </div>
    </div>
  );
}
