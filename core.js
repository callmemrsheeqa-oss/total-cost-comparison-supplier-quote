const QuoteMath = {
  total(quantity, units, price, fee, discount = 0, extra = 0, tax = 0) {
    if (!Number.isSafeInteger(quantity) || quantity < 1 || !Number.isSafeInteger(units) || units < 1 || !Number.isFinite(price) || price <= 0 || !Number.isFinite(fee) || fee < 0) return null;
    const packs = Math.ceil(quantity / units);
    if (!Number.isFinite(tax) || tax < 0 || tax > 100 || !Number.isFinite(discount) || discount < 0 || discount > 100 || !Number.isFinite(extra) || extra < 0) return null;
    const subtotal = packs * Math.round(price * 100);
    if (!Number.isSafeInteger(subtotal)) return null;
    // Round discounted merchandise once to the nearest paisa.
    const basisPoints = BigInt(Math.round(discount * 100));
    const goods = Number((BigInt(subtotal) * (10000n - basisPoints) + 5000n) / 10000n);
    const taxCents = Number((BigInt(goods) * BigInt(Math.round(tax * 100)) + 5000n) / 10000n);
    const cents = goods + taxCents + Math.round(fee * 100) + Math.round(extra * 100);
    if (!Number.isSafeInteger(cents) || !Number.isSafeInteger(packs * units)) return null;
    return {packs, received:packs * units, cents, ...(taxCents ? {taxCents} : {})};
  },
  breakdown({total, price, fee, extra}) {
    const subtotal = total.packs * Math.round(price * 100);
    const delivery = Math.round(fee * 100);
    const fees = Math.round(extra * 100);
    const discount = subtotal - (total.cents - delivery - fees - (total.taxCents || 0));
    return {subtotal, discount, delivery, fees, tax: total.taxCents || 0};
  }
};
if (typeof module !== 'undefined') module.exports = QuoteMath;
