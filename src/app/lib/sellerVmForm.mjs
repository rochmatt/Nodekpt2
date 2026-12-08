// Packages come from the authenticated seller catalog. These are resource presets,
// not purchases: marketplace stock and billing do not apply to an internal VM.
export function sellerVmPlans(packages, nodeId) {
  return packages.flatMap(pkg => {
    if (!pkg.isActive || pkg.deletedAt || pkg.fulfillmentType !== 'AUTO') return [];
    const variants = pkg.productType === 'VARIANT' ? (pkg.variants || []).filter(v => v.isActive) : [null];
    return variants.flatMap(variant => {
      const target = pkg.autoSelectNode ? null : (variant?.nodeId || pkg.nodeId);
      if (target ? target !== nodeId : !pkg.autoSelectNode) return [];
      const spec = variant || pkg;
      if (![spec.vcpu,spec.ramMb,spec.diskGb].every(n => Number.isInteger(n) && n > 0)) return [];
      return [{key:variant ? `${pkg.id}:${variant.id}` : pkg.id,
        name:variant ? `${pkg.name} · ${variant.name}` : pkg.name,
        vcpu:spec.vcpu,ramMb:spec.ramMb,diskGb:spec.diskGb}];
    });
  });
}

export function applySellerVmPlan(form, plan) {
  return {...form,vcpu:plan.vcpu,ramMb:plan.ramMb,diskGb:plan.diskGb};
}

/** Client-side feedback only. Server must revalidate ownership, capacity and IP availability. */
export function validateSellerVmForm(form, options) {
  const errors = {};
  const value = {
    hostname: String(form.hostname || '').trim(), osImageId: form.osImageId,
    ipBlockId: form.ipBlockId, vcpu: Number(form.vcpu), ramMb: Number(form.ramMb), diskGb: Number(form.diskGb),
  };
  if (!options?.supported) errors.form = 'unsupported';
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(value.hostname)) errors.hostname = 'invalidHostname';
  const template = options?.templates?.find(t => t.id === value.osImageId);
  if (!template) errors.osImageId = 'templateUnavailable';
  if (!options?.blocks?.some(b => b.id === value.ipBlockId && b.free > 0)) errors.ipBlockId = 'networkUnavailable';
  for (const [key, maxKey, min] of [['vcpu','maxVcpu',1],['ramMb','maxRamMb',template?.minRamMb || 512],['diskGb','maxDiskGb',1]]) {
    const max = options?.limits?.[maxKey];
    if (!Number.isInteger(value[key]) || value[key] < min || !Number.isFinite(max) || value[key] > max) errors[key] = 'invalidNumber';
  }
  if (template && (!Number.isFinite(template.minDiskGb) || value.diskGb < template.minDiskGb)) errors.diskGb = 'diskMinimum';
  return { value, errors };
}
