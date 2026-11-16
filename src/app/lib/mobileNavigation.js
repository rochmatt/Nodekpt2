const within = (path, root) => path === root || path.startsWith(root + '/');
export const serviceDestinations = [
  { id: 'vps', href: '/buyer/vps' }, { id: 'cloud', href: '/buyer/cloud' },
  { id: 'bareMetal', href: '/buyer/bare-metal' }, { id: 'dedicated', href: '/buyer/baremetal' },
];
export const hidesMobileNavigation = path => within(path,'/auth') || within(path,'/onboarding') || path.startsWith('/buyer/invoices/');
export function resolveMobileNavigation(pathname, session) {
  const path = pathname || '/';
  const context = within(path,'/buyer') ? 'buyer' : within(path,'/seller') ? 'seller' : within(path,'/admin') ? 'admin' : 'public';
  const hidden = hidesMobileNavigation(path);
  let items;
  if (context === 'buyer') items = [
    { id:'overview',href:'/buyer' }, { id:'services',action:'services' }, { id:'invoices',href:'/buyer/invoices' },
    { id:'messages',href:'/buyer/messages' }, { id:'account',href:'/buyer/profile' },
  ];
  else if (context === 'admin' || context === 'seller') items = [
    {id:'overview',href:`/${context}`}, {id:'orders',href:`/${context}/orders`},
    ...(context==='seller'?[{id:'nodes',href:'/seller/nodes'}]:[]),
    {id:'messages',href:`/${context}/messages`},
    ...(context==='admin'?[{id:'users',href:'/admin/users'}]:[]),
    {id:'account',href:`/${context}/profile`},
  ];
  else items = [{id:'home',href:'/'},{id:'catalog',href:'/marketplace'},{id:'cart',href:'/cart'},
    session.status==='authenticated' ? {id:'area',href:session.user?.role==='ADMIN'?'/admin':'/buyer'} : {id:'login',href:'/auth/login'}];
  const active = items.find(i => i.href && (i.id === 'overview' || i.id === 'home' || i.id === 'area' ? path === i.href : within(path,i.href)));
  const activeId = context === 'buyer' && serviceDestinations.some(i=>within(path,i.href)) ? 'services' : active?.id || null;
  return {context,hidden,activeId,items:items.map(i=>({...i,labelKey:i.id}))};
}
