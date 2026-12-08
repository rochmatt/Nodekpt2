// Additive: client-area breadcrumb (breadcrumb.*). Never overwrites an existing key.
// usage: node scripts/i18n/add-breadcrumb-keys.cjs [messagesDir]
const fs = require('fs');
const path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..', '..', 'messages');

const KEYS = {
  breadcrumb: {
    label: { en: 'Breadcrumb', id: 'Breadcrumb' },
    detail: { en: 'Detail', id: 'Detail' },
    back: { en: 'Back to {label}', id: 'Kembali ke {label}' },
    segments: {
      console: { en: 'Console', id: 'Console' },
      upgrade: { en: 'Upgrade', id: 'Upgrade' },
      vms: { en: 'VMs', id: 'VM' },
      ipam: { en: 'IPAM', id: 'IPAM' },
      ipv4: { en: 'IPv4', id: 'IPv4' },
      osImages: { en: 'OS images', id: 'Template OS' },
      create: { en: 'Create VM', id: 'Buat VM' },
      virtfusionGuide: { en: 'VirtFusion guide', id: 'Panduan VirtFusion' },
      affiliate: { en: 'Affiliate', id: 'Afiliasi' },
      bonus: { en: 'Bonus', id: 'Bonus' },
      discount: { en: 'Discount', id: 'Diskon' },
      flashSale: { en: 'Flash sale', id: 'Flash sale' },
      vouchers: { en: 'Vouchers', id: 'Voucher' },
    },
  },
};


function merge(target, src, locale, added, prefix) {
  for (const [k, v] of Object.entries(src)) {
    const key = `${prefix}${k}`;
    if (v && typeof v === 'object' && !('en' in v)) {
      if (target[k] == null) target[k] = {};
      merge(target[k], v, locale, added, `${key}.`);
    } else if (!(k in target)) {
      target[k] = v[locale];
      added.push(key);
    }
  }
}

for (const locale of ['en', 'id']) {
  const file = path.join(dir, `${locale}.json`);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const added = [];
  merge(data, KEYS, locale, added, '');
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`${locale}: +${added.length} keys`);
}
