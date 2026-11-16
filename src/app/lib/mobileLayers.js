'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
const layers = [];
let previousOverflow;
const inertBefore = new Map();
const focusables = panel => [...panel.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(e=>e.getClientRects().length && !e.closest('[inert]'));
function syncLayers() {
  inertBefore.forEach((value,node)=>{node.inert=value;}); inertBefore.clear();
  document.documentElement.toggleAttribute('data-mobile-layer',layers.length>0);
  const top=layers.at(-1);
  if(!top)return;
  // Inert sibling branches, never an ancestor of the active dialog.
  let branch=top.panel;
  while(branch && branch!==document.body){
    for(const sibling of branch.parentElement?.children || []){
      if(sibling!==branch && !['SCRIPT','STYLE','LINK'].includes(sibling.tagName) && !sibling.hasAttribute('data-shell-backdrop')){
        inertBefore.set(sibling,sibling.inert);sibling.inert=true;
      }
    }
    branch=branch.parentElement;
  }
  layers.forEach((layer,index)=>{layer.root.style.zIndex=String(2100+index*10);});
}
export function useMobileLayer({open,panelRef,triggerRef,onClose}) {
  const path=usePathname();
  const latest=useRef(onClose);
  useEffect(()=>{latest.current=onClose;},[onClose]);
  const initialPath=useRef(path);
  useEffect(()=>{if(initialPath.current!==path){initialPath.current=path;if(open)latest.current?.();}},[path,open]);
  useEffect(()=>{
    if(!open || !panelRef.current)return;
    const panel=panelRef.current;
    const root=panel.closest('[data-shell-overlay]') || panel;
    const layer={panel,root};const oldZ=root.style.zIndex;
    const restore=triggerRef?.current || document.activeElement;
    if(!layers.length){previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';}
    layers.push(layer);syncLayers();
    const raf=requestAnimationFrame(()=>{if(layers.at(-1)===layer)(focusables(panel)[0] || panel).focus();});
    function onKey(e){
      if(layers.at(-1)!==layer)return;
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();latest.current?.();return;}
      if(e.key!=='Tab')return;
      const list=focusables(panel),first=list[0],last=list.at(-1);
      if(!first){e.preventDefault();panel.focus();return;}
      if(!panel.contains(document.activeElement) || (e.shiftKey&&document.activeElement===first) || (!e.shiftKey&&document.activeElement===last)){e.preventDefault();(e.shiftKey?last:first).focus();}
    }
    document.addEventListener('keydown',onKey,true);
    return()=>{
      cancelAnimationFrame(raf);document.removeEventListener('keydown',onKey,true);
      const wasTop=layers.at(-1)===layer;layers.splice(layers.indexOf(layer),1);root.style.zIndex=oldZ;syncLayers();
      if(!layers.length)document.body.style.overflow=previousOverflow;
      requestAnimationFrame(()=>{if(wasTop&&restore?.isConnected&&!restore.closest('[inert]'))restore.focus();});
    };
  },[open,panelRef,triggerRef]);
}
