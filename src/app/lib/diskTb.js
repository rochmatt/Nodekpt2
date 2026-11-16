/**
 * Render a drive size in a disk description in TB once it is a full terabyte or
 * larger, matching Hetzner's own label. Hetzner reports drive sizes in binary GB
 * (GiB), so a "1966 GB" DC NVMe is a 1.92 TB drive (1966 / 1024 ≈ 1.92) — we
 * divide by 1024 and round to two decimals so the number reads exactly like
 * Hetzner shows it ("1.92 TB", "2 TB", "3.84 TB"). Sub-terabyte drives stay in
 * GB ("960 GB"). Display-only: it rewrites the label string, never the source.
 *
 * Operates on a whole disk description, so "2× 2048 GB ENT.HDD + 2× 512 GB NVMe"
 * → "2× 2 TB ENT.HDD + 2× 512 GB NVMe". A "×" multiplier prefix (the disk count)
 * is never touched — only a number immediately before "GB".
 */
export function tbifyDisk(text) {
  if (!text) return text;
  return String(text).replace(/(\d+(?:\.\d+)?)\s*GB\b/gi, (_m, n) => {
    const gb = parseFloat(n);
    if (!(gb >= 1024)) return `${n} GB`;
    return `${Math.round((gb / 1024) * 100) / 100} TB`;
  });
}

/**
 * One plan's disk size (a GB number) as a label: "800 GB", "1.6 TB", "200 TB".
 *
 * Catalogues store a terabyte either way — VPSTTT's two HDD storage ladders hold
 * the same upstream "200 TB" plan as 204800 (×1024) on one line and 200000 (×1000)
 * on the other — so a value from 1000 GB up becomes TB only when it is a clean
 * figure in one of the two bases: whole TB first, then one decimal, binary before
 * decimal (204800 → "200 TB", never "204.8 TB"; 1638 → "1.6 TB"). A size that is
 * clean in neither (1920, 3840) keeps its exact GB value rather than being rounded
 * into a size the plan doesn't have.
 */
export function fmtDiskGb(gb) {
  const n = Number(gb);
  if (n >= 1000) {
    for (const scale of [1, 10]) {
      for (const base of [1024, 1000]) {
        const tb = n / base;
        const r = Math.round(tb * scale) / scale;
        if (Math.abs(tb - r) < 0.005) return `${r} TB`;
      }
    }
  }
  return `${gb} GB`;
}
