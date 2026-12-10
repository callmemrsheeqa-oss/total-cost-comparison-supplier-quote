const QuoteMath = {
  extract(text) {
    const s = text.toLowerCase().replace(/(?<=\d),(?=\d{3}\b)/g, '');
    const number = match => match ? Number(match[1]) : null;
    return {
      units: number(s.match(/(\d+)\s+(?:[\w-]+\s+){0,2}(?:per|in each|\/)\s*(?:pack|box|carton)\b/)) ?? number(s.match(/(?:pack|box|carton)\s+of\s+(\d+)/)),
      price: number(s.match(/(?:pkr|rs\.?)\s*(\d+(?:\.\d+)?)\s*(?:per|a|each|\/)\s*(?:pack|box|carton)/)),
      fee: /(?:free delivery|delivery (?:is )?free)\b/.test(s) ? 0 : number(s.match(/delivery(?: charge)?\s*[:=]?\s*(?:pkr|rs\.?)\s*(\d+(?:\.\d+)?)/))
    };
  },
  total(quantity, units, price, fee) {
    if (!Number.isSafeInteger(quantity) || quantity < 1 || !Number.isSafeInteger(units) || units < 1 || !Number.isFinite(price) || price <= 0 || !Number.isFinite(fee) || fee < 0) return null;
    const packs = Math.ceil(quantity / units);
    const cents = packs * Math.round(price * 100) + Math.round(fee * 100);
    if (!Number.isSafeInteger(cents) || !Number.isSafeInteger(packs * units)) return null;
    return {packs, received:packs * units, cents};
  }
};
if (typeof module !== 'undefined') module.exports = QuoteMath;
