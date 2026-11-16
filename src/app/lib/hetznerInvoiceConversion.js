// Match the supplier invoice's HALF_UP rounding without binary floating-point math.
function scaled(value, places) {
    const text = String(value ?? '');
    if (text.length > 40 || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
    const [whole, fraction = ''] = text.split('.');
    const digits = fraction.replace(/0+$/, '');
    if (digits.length > places) return null;
    return BigInt(whole || '0') * 10n ** BigInt(places) + BigInt(digits.padEnd(places, '0') || '0');
}

function decimal(units, places) {
    const digits = units.toString().padStart(places + 1, '0');
    if (!places) return digits;
    const fraction = digits.slice(-places).replace(/0+$/, '');
    return digits.slice(0, -places) + (fraction ? '.' + fraction : '');
}

const rounded = (numerator, denominator) => numerator / denominator + (numerator % denominator * 2n >= denominator ? 1n : 0n);
const validRate = rate => rate != null && rate > 0n && rate < 100000000000000n;
const validPrincipal = principal => principal != null && principal >= 0n && principal < 1000000000000n;

export function invoiceConversion(totalNative, field, value) {
    const native = scaled(totalNative, 2);
    if (native == null || !['fxRateIdr', 'totalIdr'].includes(field)) return { values: {}, valid: false };
    const units = scaled(value, field === 'fxRateIdr' ? 4 : 0);
    let rate = field === 'fxRateIdr' ? units : null;
    let principal = field === 'totalIdr' ? units : null;
    if (field === 'fxRateIdr' && validRate(rate)) principal = rounded(native * rate, 1000000n);
    if (field === 'totalIdr' && validPrincipal(principal) && native > 0n) rate = rounded(principal * 1000000n, native);
    const values = { [field]: value };
    if (field === 'fxRateIdr') values.totalIdr = principal == null ? '' : decimal(principal, 0);
    // A zero-value invoice has no inverse exchange rate; keep the existing rate.
    else if (native > 0n) values.fxRateIdr = rate == null ? '' : decimal(rate, 4);
    const valid = validPrincipal(principal) && (native === 0n && field === 'totalIdr' || validRate(rate));
    return { values, valid, canonical: units == null ? null : decimal(units, field === 'fxRateIdr' ? 4 : 0) };
}

export function invoiceConversionPatch(totalNative, field, value, initialValue) {
    if (!field) return {};
    const places = field === 'fxRateIdr' ? 4 : 0;
    const units = scaled(value, places);
    if (units != null && units === scaled(initialValue, places)) return {};
    const result = invoiceConversion(totalNative, field, value);
    if (!result.valid) return null;
    // Send only the field the admin edited. The rounded derived rate must not
    // replace the entered IDR amount, or vice versa, when the server saves it.
    return { [field]: result.canonical };
}
