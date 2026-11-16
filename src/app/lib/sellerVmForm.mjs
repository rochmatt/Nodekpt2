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
