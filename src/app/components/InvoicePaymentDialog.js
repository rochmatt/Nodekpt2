'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Wallet, CreditCard, X, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import ChannelPicker from './ChannelPicker';
import QrPayModal from './QrPayModal';
import EscapeToClose from './EscapeToClose';
import { payable, renewalLinkOnly, qrOutcome, qrPaid } from '../lib/invoiceBuyer';
import s from './buyerInvoices.module.css';
const rp=n=>'Rp '+Number(n||0).toLocaleString('id-ID');

export default function InvoicePaymentDialog({ invoice, onClose, onChanged }) {
  const t=useTranslations('buyerInvoices'),{addToast}=useToast();
  const [inv,setInv]=useState(null),[gateways,setGateways]=useState([]),[wallet,setWallet]=useState(null);
  const [loading,setLoading]=useState(true),[error,setError]=useState(false),[method,setMethod]=useState('wallet');
  const [gateway,setGateway]=useState(''),[channel,setChannel]=useState('qris'),[busy,setBusy]=useState(false),[qr,setQr]=useState(null);
  const pending=useRef(false),alive=useRef(false),root=useRef(null),callbacks=useRef({});
  useEffect(()=>{callbacks.current={onClose,onChanged};},[onClose,onChanged]);
  const load=useCallback(async()=>{
    setLoading(true);setError(false);
    const [detail,providers,balance]=await Promise.allSettled([
      api.get(`/api/buyer/invoices/${invoice.id}`),api.get('/api/buyer/payment/gateways'),api.get('/api/buyer/wallet'),
    ]);
    if(!alive.current)return;
    if(detail.status!=='fulfilled'){setError(true);setLoading(false);return;}
    const fresh=detail.value.invoice;
    if(!payable(fresh)||renewalLinkOnly(fresh)){
      addToast(t('invoiceClosed'),'error');callbacks.current.onChanged?.();callbacks.current.onClose();return;
    }
    const available=providers.status==='fulfilled'?providers.value.gateways||[]:[];
    const preferred=fresh.checkout?.gateway||available.find(g=>Number(g.minAmountIdr||0)<=Number(fresh.totalAmount))?.id||'';
    setInv(fresh);setGateways(available);setGateway(preferred);setChannel(fresh.checkout?.channel||'qris');
    const spendable=balance.status==='fulfilled'?Number(balance.value.spendableBalance):NaN;
    setWallet(Number.isFinite(spendable)?{amount:spendable,locked:Number(balance.value.hourlyLocked?.total||0)}:null);
    setLoading(false);
  },[invoice.id,addToast,t]);
  useEffect(()=>{
    alive.current=true;const prior=document.activeElement;const timer=setTimeout(load,0);
    return()=>{clearTimeout(timer);alive.current=false;prior?.focus?.();};
  },[load]);
  useEffect(()=>{if(!loading)root.current?.querySelector('button')?.focus();},[loading]);
  const close=()=>{if(!pending.current)callbacks.current.onClose();};
  const changed=()=>{callbacks.current.onChanged?.();callbacks.current.onClose();};
  const frozen=!!inv?.checkout;
  const provider=gateways.find(g=>g.id===gateway);
  const gatewayAllowed=!!provider && (frozen||Number(provider.minAmountIdr||0)<=Number(inv?.totalAmount||0)) && inv?.checkout?.state!=='CREATING';
  async function pay(){
    if(pending.current||!inv||loading)return;
    pending.current=true;setBusy(true);
    try{
      if(method==='wallet'){
        if(!wallet||wallet.amount<Number(inv.totalAmount))return;
        if(!confirm(t('confirmWallet',{amount:rp(inv.totalAmount)})))return;
        await api.post(`/api/buyer/invoices/${inv.id}/pay`,{method:'wallet',expectedAmount:Number(inv.totalAmount)});
        addToast(t('paid'),'success');changed();
      }else{
        if(!gatewayAllowed)return;
        const selectedChannel=frozen?(inv.checkout.channel||undefined):gateway==='ipaymu'?channel:undefined;
        const result=await api.post(`/api/buyer/invoices/${inv.id}/pay`,{method:'gateway',gateway,channel:selectedChannel,expectedAmount:Number(inv.totalAmount)});
        if(result.qrImage||result.vaNumber){setQr({image:result.qrImage||null,amount:result.currency==='IDR'?(result.chargeAmount??result.amount):result.amount,paymentUrl:result.paymentUrl,vaNumber:result.vaNumber,vaBank:result.vaBank});}
        else if(result.paymentUrl)window.location.assign(result.paymentUrl);
        else throw new Error(t('noPaymentUrl'));
      }
    }catch(e){
      const key={INVOICE_AMOUNT_CHANGED:'amountChanged',RENEWAL_SERVICE_ENDED:'serviceEndedRefused',INVOICE_CHECKOUT_PENDING:'checkoutPending',INVOICE_CHECKOUT_FROZEN:'checkoutFrozen',INVOICE_NOT_PAYABLE:'invoiceClosed'}[e.code];
      addToast(key?t(key,{invoice:inv.invoiceNumber}):e.message||t('payFailed'),'error');
      callbacks.current.onChanged?.();await load();
    }finally{pending.current=false;if(alive.current)setBusy(false);}
  }
  function trap(e){
    if(e.key!=='Tab')return;
    const nodes=[...root.current.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled])')].filter(n=>n.getClientRects().length);
    if(!nodes.length)return;
    if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1).focus();}
    else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0].focus();}
  }
  if(qr)return <QrPayModal qr={qr} statusUrl={`/api/buyer/invoices/${invoice.id}`} paidWhen={qrPaid} outcomeOf={qrOutcome} paidText={t('paid')} onPaid={()=>addToast(t('paid'),'success')} onClose={changed}/>;
  return <div className={`${s.overlay} no-print`}>
    <EscapeToClose onClose={busy?null:close}/>
    <section className={s.dialog} ref={root} role="dialog" aria-modal="true" aria-labelledby="invoice-pay-heading" onKeyDown={trap}>
      <div className={s.dialogHeader}><div><h2 id="invoice-pay-heading">{t('payNow')}</h2><p>{invoice.invoiceNumber}</p></div><button type="button" className="btn btn-secondary btn-sm" onClick={close} disabled={busy} aria-label={t('close')}><X size={16}/></button></div>
      {loading?<p role="status">{t('loading')}</p>:error?<div role="alert"><p>{t('loadFailed')}</p><button className="btn btn-secondary btn-sm" onClick={load}>{t('refresh')}</button></div>:inv&&<>
        <p className={s.hint}>{inv.title}</p><div className={s.value}>{rp(inv.totalAmount)}</div>
        <div className={s.methodTabs}><button type="button" className={`btn ${method==='wallet'?'btn-primary':'btn-secondary'}`} disabled={busy} aria-pressed={method==='wallet'} onClick={()=>setMethod('wallet')}><Wallet size={14}/>Wallet</button><button type="button" className={`btn ${method==='gateway'?'btn-primary':'btn-secondary'}`} disabled={busy||!gateways.length} aria-pressed={method==='gateway'} onClick={()=>setMethod('gateway')}><CreditCard size={14}/>{t('onlinePayment')}</button></div>
        {method==='wallet'?<div className={s.wallet}>
          <div>{t('spendableWallet')}: <strong>{wallet?rp(wallet.amount):'—'}</strong></div>
          {!wallet&&<p className={s.warning}>{t('walletUnavailable')}</p>}
          {wallet?.locked>0&&<p className={s.hint}>{t('walletLocked',{amount:rp(wallet.locked)})}</p>}
          {wallet&&wallet.amount<Number(inv.totalAmount)&&<p className={s.warning}>{t('walletInsufficient')}</p>}
          <Link href="/buyer/wallet">{t('openWallet')}</Link>
        </div>:<>
          <label className={s.field}>{t('chooseGateway')}<select className="form-input" value={gateway} disabled={busy||frozen} onChange={e=>setGateway(e.target.value)}>{gateways.map(g=><option key={g.id} value={g.id} disabled={!frozen&&Number(g.minAmountIdr||0)>Number(inv.totalAmount)}>{g.name||g.id}</option>)}</select></label>
          {frozen&&<p className={s.hint}>{t(inv.checkout.state==='CREATING'?'checkoutPending':'checkoutFrozen')}</p>}
          {gateway==='ipaymu'&&<ChannelPicker amount={Number(inv.totalAmount)} value={channel} onChange={setChannel} disabled={busy||frozen}/>}
          {!gatewayAllowed&&<p className={s.warning}>{t('gatewayUnavailable')}</p>}
          <p className={s.hint}>{t('gatewayFeeHint')}</p>
        </>}
        <button type="button" className={`btn btn-primary ${s.submit}`} disabled={busy||(method==='wallet'? !wallet||wallet.amount<Number(inv.totalAmount):!gatewayAllowed)} onClick={pay}>{busy?<Loader2 size={15} className="spin"/>:<Wallet size={15}/>} {method==='wallet'?t('payWallet'):t('continuePayment')}</button>
      </>}
    </section>
  </div>;
}
