export function publicVmAddress(vm) {
  const access = vm?.publicAccess;
  if (access?.host && !access.pending) return `${access.host}${access.loginPort ? `:${access.loginPort}` : ''}`;
  const ip = vm?.ipAddress;
  if (!ip) return null;
  // Globally routed IPv6 unicast; exclude ULA, link-local and mapped IPv4.
  if (/^[23][0-9a-f]{0,3}:[0-9a-f:]+$/i.test(ip)) return ip;
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19))) return null;
  return ip;
}

export function inventoryVmAddress(vm) {
  if (vm.managed) return publicVmAddress({ ...vm, ipAddress: vm.managedBy?.ipAddress });
  return publicVmAddress({ ...vm, ipAddress: vm.ipAddress || vm.sellerVm?.ipAddress });
}
