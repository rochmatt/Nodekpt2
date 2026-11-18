'use client';

/**
 * Client-side demo state store for interactive VPS management across
 * /buyer/vps and /buyer/vps/[id]. Pure in-memory Map so SSR and initial
 * client hydration always match deterministically, while SPA navigations
 * preserve power state, password resets, OS reinstalls, upgrades, and deletions.
 */

const serverOverrides = new Map();
const deletedServerIds = new Set();

export function getServerOverride(idOrOrder) {
  if (!idOrOrder) return null;
  return serverOverrides.get(idOrOrder) || null;
}

export function applyServerOverride(vps) {
  if (!vps) return vps;
  const patch = serverOverrides.get(vps.id) || (vps.order?.orderNumber ? serverOverrides.get(vps.order.orderNumber) : null);
  if (!patch) return vps;
  return {
    ...vps,
    ...patch,
    specs: patch.specs ? { ...vps.specs, ...patch.specs } : vps.specs,
    order: patch.order
      ? {
          ...vps.order,
          ...patch.order,
          package: patch.order.package ? { ...vps.order.package, ...patch.order.package } : vps.order?.package,
        }
      : vps.order,
  };
}

export function saveServerOverride(vps, patch) {
  if (!vps) return;
  const keys = [vps.id, vps.order?.orderNumber].filter(Boolean);
  for (const key of keys) {
    const prev = serverOverrides.get(key) || {};
    serverOverrides.set(key, {
      ...prev,
      ...patch,
      specs: patch.specs ? { ...(prev.specs || {}), ...patch.specs } : prev.specs,
      order: patch.order
        ? {
            ...(prev.order || {}),
            ...patch.order,
            package: patch.order.package
              ? { ...(prev.order?.package || {}), ...patch.order.package }
              : prev.order?.package,
          }
        : prev.order,
    });
  }
}

export function markServerDeleted(vps) {
  if (!vps) return;
  if (vps.id) deletedServerIds.add(vps.id);
  if (vps.order?.orderNumber) deletedServerIds.add(vps.order.orderNumber);
}

export function isServerDeleted(vps) {
  if (!vps) return false;
  return deletedServerIds.has(vps.id) || (vps.order?.orderNumber && deletedServerIds.has(vps.order.orderNumber));
}

export function resetAllDemoServers() {
  serverOverrides.clear();
  deletedServerIds.clear();
}

export function generateDemoPassword(length = 12) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const symbols = '#!@%';
  let out = 'Kpt' + symbols[Math.floor(Math.random() * symbols.length)];
  for (let i = out.length; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
