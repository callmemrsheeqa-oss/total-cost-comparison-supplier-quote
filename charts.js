// All monetary bars use the same rounded amounts as the results table.
function renderQuoteCharts(quantity, offers) {
  const container = document.getElementById('quoteCharts');
  const complete = offers.filter(offer => offer.total);
  container.replaceChildren();
  if (!complete.length) return;

  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  }
  function figure(heading, caption) {
    const chart = node('figure', undefined, 'quoteFigure');
    chart.append(node('h3', heading), node('figcaption', caption));
    container.append(chart);
    return chart;
  }
  function row(chart, label, value, segments, maximum, note) {
    const group = node('div', undefined, 'quoteRow');
    const labels = node('div', undefined, 'quoteLabels');
    labels.append(node('strong', label), node('span', value));
    const track = node('div', undefined, 'quoteTrack');
    track.setAttribute('aria-hidden', 'true');
    for (const [amount, color] of segments) {
      const bar = node('i', undefined, color);
      bar.style.width = (maximum ? 100 * amount / maximum : 0) + '%';
      track.append(bar);
    }
    group.append(labels, track, node('small', note));
    chart.append(group);
  }

  const best = complete[0];
  const next = complete[1];
  const lowest = best.total.cents;
  const bills = figure('Which supplier costs less?', 'Final bill for the whole order, including discounts and fees. Shorter is cheaper.');
  const highest = complete[complete.length - 1].total.cents;
  const tie = next && next.total.cents === lowest;
  for (const offer of complete) {
    const gap = offer.total.cents - lowest;
    const note = gap ? money(gap / 100) + ' above lowest' : tie ? 'Joint lowest bill' : 'Lowest complete bill';
    row(bills, offer.name, money(offer.total.cents / 100), [[offer.total.cents, gap ? 'regularBar' : 'bestBar']], highest, note);
  }
  const pending = offers.filter(offer => !offer.total);
  if (pending.length) bills.append(node('p', 'Ranking is provisional. Awaiting details from ' + pending.map(o => o.name).join(', ') + '.'));

  if (next) {
    function components(offer) {
      const goods = offer.total.packs * Math.round(offer.price * 100);
      const delivery = Math.round(offer.fee * 100);
      const fees = Math.round(offer.extra * 100);
      return [goods, offer.total.cents - goods - delivery - fees, delivery, fees];
    }
    const baseline = components(next);
    const differences = components(best).map((amount, index) => baseline[index] - amount);
    const drivers = figure('What explains the difference?', 'Choosing ' + best.name + ' instead of ' + next.name + (tie ? ' leaves the same final bill.' : ' saves ' + money((next.total.cents - lowest) / 100) + ' overall.'));
    const largest = Math.max(...differences.map(Math.abs));
    if (!largest) drivers.append(node('p', 'Goods, discounts, delivery and other fees all match.'));
    const labels = ['Goods before discount', 'Discount', 'Delivery', 'Other fees'];
    differences.forEach((difference, index) => {
      if (!difference) return;
      const amount = Math.abs(difference);
      row(drivers, labels[index], money(amount / 100), [[amount, difference > 0 ? 'bestBar' : 'extraBar']], largest,
        difference > 0 ? 'Reduces your bill' : 'Adds to your bill');
    });
  }
  const units = figure('How much will you receive?', 'You need ' + quantity.toLocaleString() + ' units. Green covers your order. Stripes show extra units from whole packs.');
  const maxUnits = complete.reduce((max, o) => Math.max(max, o.total.received), quantity);
  for (const offer of complete) {
    const extra = offer.total.received - quantity;
    row(units, offer.name, offer.total.received.toLocaleString() + ' units', [[quantity, 'bestBar'], [extra, 'surplusBar']], maxUnits,
      offer.total.packs.toLocaleString() + ' pack(s) · ' + (extra ? extra.toLocaleString() + ' extra units' : 'Exact quantity'));
  }
}
