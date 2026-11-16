'use client';
import { useEffect } from 'react';
const slots=new Set();
function update(){
  const mobile=window.matchMedia('(max-width:768px)').matches;
  const root=document.documentElement;
  const layered=root.hasAttribute('data-mobile-layer');
  const keyboard=window.visualViewport && window.visualViewport.scale <= 1.05 && window.innerHeight-window.visualViewport.height>150;
  const hasAction=[...slots].some(s=>s.kind==='action' && s.ref.current?.getClientRects().length);
  root.toggleAttribute('data-mobile-action',mobile&&hasAction);
  root.toggleAttribute('data-mobile-keyboard',mobile&&Boolean(keyboard));
  let inset=0;
  if(mobile&&!layered&&!keyboard){for(const s of slots){const node=s.ref.current;if(!node?.getClientRects().length || (hasAction&&s.kind==='navigation'))continue;const r=node.getBoundingClientRect();inset=Math.max(inset,innerHeight-r.top+8);}}
  const value=`${Math.max(0,Math.ceil(inset))}px`;
  if(root.style.getPropertyValue('--mobile-bottom-inset')!==value)root.style.setProperty('--mobile-bottom-inset',value);
}
export function useMobileBottomSlot(ref,active,kind='action'){
  useEffect(()=>{
    if(!active)return;
    const slot={ref,kind};slots.add(slot);
    let queued=false;
    const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;update();});}};
    const resize=new ResizeObserver(schedule);if(ref.current)resize.observe(ref.current);
    const mutation=new MutationObserver(schedule);mutation.observe(document.documentElement,{attributes:true,attributeFilter:['data-mobile-layer','data-theme']});
    window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);update();
    return()=>{slots.delete(slot);resize.disconnect();mutation.disconnect();window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);update();};
  },[ref,active,kind]);
}
