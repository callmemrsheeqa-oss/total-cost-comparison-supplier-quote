const el = id => document.getElementById(id);
const cards = el('cards');
const money = n => 'PKR ' + n.toLocaleString('en-PK',{maximumFractionDigits:2});
function quotedRate(price, units) {
  return Number.isFinite(price) && price > 0 && Number.isSafeInteger(units) && units > 0
    ? price / units : null;
}
function formatRate(rate) {
  if (rate > 0 && rate < 0.005) return '< PKR 0.01';
  return money(rate);
}
const numericFields = ['units', 'price', 'fee', 'discount', 'extra'];
let sequence = 0;
let comparedOffers = [];
const offerTotal = (quantity, {units, price, fee, discount, extra, tax, unconfirmed}) =>
  unconfirmed ? null : QuoteMath.total(quantity, units, price, fee, discount, extra, tax);
const rankOffers = (a, b) => (a.total?.cents ?? Infinity) - (b.total?.cents ?? Infinity);
const number = n => n.toLocaleString('en-PK');
const cost = cents => money(cents / 100);
const offerNames = offers => offers.map(offer => offer.name).join(', ');
function resultItem(text) {
  const li = document.createElement('li');
  li.textContent = text;
  return li;
}

function renderDecision(quantity, valid, winners, pending) {
  const best = valid[0].total.cents;
  const highest = valid[valid.length - 1].total.cents;
  el('metricTotal').textContent = cost(best);
  el('metricSavings').textContent = valid.length > 1 ? cost(highest - best) : '—';
  el('metricSuppliers').textContent = number(valid.length) + ' of ' + number(valid.length + pending);
  el('metricUnit').textContent = formatRate(best / 100 / quantity);
  el('recommendationTitle').textContent = winners.length > 1 ? 'Joint lowest-cost suppliers' :
    valid.length > 1 ? 'Recommended supplier · ' + winners[0].name : 'Complete quote · ' + winners[0].name;
  el('recommendationNote').textContent = pending
    ? 'Provisional result. ' + number(pending) + ' quote(s) need complete figures before a final decision.'
    : winners.length > 1 ? 'These suppliers share the lowest total of ' + cost(best) + '.'
    : valid.length === 1 ? 'Add another complete quote to compare suppliers.' : '';
  el('recommendationList').replaceChildren(...winners.map(offer => {
    const {subtotal, discount, delivery, fees} = QuoteMath.breakdown(offer);
    const {packs, received} = offer.total;
    const surplus = received - quantity;
    return resultItem(offer.name + ' needs ' + number(packs) + ' pack(s) for ' + number(received) +
      ' units (' + (surplus ? number(surplus) + ' extra' : 'exact quantity') + '). ' +
      cost(subtotal) + ' goods − ' + cost(discount) + ' discount + ' + cost(delivery) +
      ' delivery + ' + cost(offer.total.taxCents || 0) + ' tax + ' + cost(fees) + ' other fees = ' + cost(best) + '.');
  }));
}

function renderScenario() {
  const quantity = el('scenarioQty').valueAsNumber;
  const summary = el('scenarioSummary');
  const totals = el('scenarioTotals');
  totals.replaceChildren();
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    summary.textContent = 'Enter a positive whole number of units.';
    return;
  }
  const ranked = comparedOffers.map(offer => ({...offer, total: offerTotal(quantity, offer)}))
    .filter(offer => offer.total).sort(rankOffers);
  if (!ranked.length) {
    summary.textContent = 'No quote can be calculated for this quantity.';
    return;
  }
  const lowest = ranked[0].total.cents;
  const winners = ranked.filter(offer => offer.total.cents === lowest);
  const pending = comparedOffers.length - ranked.length;
  summary.textContent = (winners.length > 1 ? 'Joint lowest: ' : 'Lowest complete quote: ') +
    offerNames(winners) + ' at ' + cost(lowest) + ' for ' + number(quantity) + ' units.' +
    (pending ? ' Provisional · ' + number(pending) + ' quote(s) could not be calculated.' : '');
  totals.replaceChildren(...ranked.map(offer => resultItem(offer.name + ' · ' + cost(offer.total.cents) +
    ' · ' + number(offer.total.packs) + ' pack(s) · ' + number(offer.total.received - quantity) + ' extra units')));
}

el('scenarioQty').addEventListener('input', renderScenario);
el('printReport').onclick = () => window.print();
function stale() {
  comparedOffers = [];
  resetAnalysis();
  for (const id of ['decision', 'scenario', 'quoteTable', 'printReport']) el(id).hidden = true;
  el('quoteCharts').replaceChildren();
  resetExplanation();
  el('lowest').textContent = '—';
  el('summaryLabel').textContent = 'Comparison pending';
  el('summaryNote').textContent = 'Compare your updated offers.';
  el('rows').replaceChildren();
  el('notice').textContent = '';
  el('resultnote').textContent = 'Enter your figures and select Compare quotes.';
}
function addCard(name='',values={}) {
  const card=el('card').content.firstElementChild.cloneNode(true);
  sequence++;
  extendCard(card,values);
  card.querySelector('.name').value=name;
  card.querySelector('.name').placeholder='e.g. Supplier '+String.fromCharCode(65+(sequence-1)%26);
  for (const key of numericFields) card.querySelector('.'+key).value=values[key] ?? '';
  const unitsField = card.querySelector('.units');
  const priceField = card.querySelector('.price');
  const rateOutput = card.querySelector('.unitRate');
  function updateRate() {
    const rate = quotedRate(priceField.valueAsNumber, unitsField.valueAsNumber);
    rateOutput.value = rate === null || !priceField.validity.valid ? '—' : formatRate(rate);
  }
  unitsField.addEventListener('input', updateRate);
  priceField.addEventListener('input', updateRate);
  updateRate();
  card.querySelector('.remove').onclick=()=>{card.remove();stale();};
  cards.append(card);
  return card;
}
function compare(){
  const quantity=el('qty').valueAsNumber;
  const offers=[...cards.children].filter(c=>['name', ...numericFields].some(k=>c.querySelector('.'+k).value.trim()!=='')).map((c,i)=>{
    const read=k=>c.querySelector('.'+k).valueAsNumber;
    const units=read('units'),price=read('price'),fee=read('fee');
    const discount = read('discount') || 0;
    const extra = read('extra') || 0;
    const offer = {...cardTerms(c), units, price, discount, extra, fee, name: c.querySelector('.name').value.trim() || 'Supplier '+(i+1)};
    return {...offer, total: offerTotal(quantity, offer), missing: offer.unconfirmed ? 'Confirm imported charges' : !Number.isFinite(units) ? 'Units required' :
      !Number.isFinite(price) ? 'Price required' : !Number.isFinite(fee) ? 'Delivery required' : 'Check figures'};
  });
  offers.sort(rankOffers);
  comparedOffers = offers;
  const valid=offers.filter(o=>o.total);
  const best=valid[0]?.total.cents;
  const winners=valid.filter(o=>o.total.cents===best);
  const pending=offers.length-valid.length;
  el('summaryLabel').textContent=pending?'Lowest complete offer':'Lowest total';
  el('lowest').textContent=best===undefined?'—':money(best/100);
  el('summaryNote').textContent=valid.length ? (winners.length>1?'Tied: ':'')+offerNames(winners)+' · '+number(quantity)+' units' : 'Enter a complete offer.';
  el('rows').replaceChildren();
  for(const o of offers){
    const tr=document.createElement('tr');
    if(o.total && o.total.cents===best) tr.className='winner';
    const breakdown = o.total ? QuoteMath.breakdown(o) : null;
    const supplier = document.createElement('th');
    supplier.scope = 'row';
    supplier.textContent = o.name + (tr.className === 'winner' ? winners.length > 1 ? ' · Joint lowest' : ' · Lowest' : '');
    tr.append(supplier);
    for (const value of [
      o.total ? number(o.total.packs) : '—',
      o.total ? number(o.total.received) : '—',
      breakdown ? cost(breakdown.subtotal) : '—',
      breakdown ? cost(breakdown.discount) + ' (' + o.discount + '%)' : '—',
      Number.isFinite(o.fee) ? money(o.fee) : 'Unknown',
      breakdown ? cost(breakdown.tax) : "—",
      Number.isFinite(o.extra) && !o.unknownExtra ? money(o.extra) : 'Unconfirmed',
      o.total ? cost(o.total.cents) : o.missing
    ]) {
      const td = document.createElement('td');
      td.textContent = value;
      tr.append(td);
    }
    el('rows').append(tr);
  }
  renderQuoteCharts(quantity, offers);
  updateAnalysis();
  resetExplanation();
  if (valid.length >= 2 && offers.length <= 100) enableExplanation(quantity, offers);
  el('quoteTable').hidden = !offers.length;
  el('printReport').hidden = !valid.length;
  el('decision').hidden = !valid.length;
  el('scenario').hidden = !valid.length;
  if (valid.length) {
    renderDecision(quantity, valid, winners, pending);
    el('scenarioQty').value = quantity;
    renderScenario();
  }
  const saving=valid.length>1 && winners.length===1?' Lowest complete offer saves '+money((valid[1].total.cents-best)/100)+' versus the next offer.':'';
  el('resultnote').textContent = el('item').value.trim() + ' · ' + number(quantity) + ' required units · ' + valid.length + ' complete offer(s)'+(pending?' · '+pending+' awaiting details.':'.')+saving;
  el('notice').textContent=pending?'Fill missing figures to finish the comparison.':offers.length<2?'Add another complete offer to compare.':'';
}
const bankQuestions = [
  ["Classroom chairs", 75, [[5, 14500, 1800, 5, 500], [1, 3000, 0, 0, 0]]],
  ["Library books", 120, [[12, 9600, 1200, 0, 0], [10, 7900, 0, 3, 200], [15, 11700, 1800, 2, 0]]],
  ["Computer lab PCs", 28, [[1, 78000, 6500, 2, 1000], [5, 385000, 0, 4, 0], [4, 308000, 4000, 0, 5000], [7, 535000, 6000, 1, 2800]]],
  ["Notebooks", 100, [[12, 1200, 500, 0, 0], [10, 1100, 0, 0, 0]]],
  ["Classroom desks", 42, [[1, 6500, 3500, 3, 600], [4, 25000, 1800, 0, 0], [6, 37500, 0, 2, 900]]],
  ["A4 paper reams", 65, [[5, 6400, 700, 0, 0], [10, 12300, 0, 4, 350]]],
  ["Science lab kits", 36, [[4, 16800, 1000, 2, 400], [6, 24500, 0, 1, 0], [10, 39000, 1800, 5, 1500], [3, 12500, 700, 0, 0]]],
  ["Office printers", 9, [[1, 42500, 1500, 3, 0], [3, 124500, 0, 0, 450], [2, 83000, 1200, 4, 900]]],
  ["Footballs", 54, [[6, 8400, 600, 0, 250], [12, 16000, 0, 2, 0]]],
  ["LED classroom lights", 85, [[10, 9200, 800, 2, 100], [5, 4800, 0, 0, 0], [12, 10600, 1200, 3, 400], [8, 7200, 1500, 1, 200]]]
];
bankQuestions.push(
  ['Mango export cartons',100,[[10,1000,100,0,0],[5,650,0,0,0],[1,160,0,0,0]]],
  ['Textile yarn cones',72,[[6,5100,200,2,0],[8,6400,450,0,100]]],
  ['Agricultural fertilizer bags',55,[[5,8900,600,0,100],[10,17500,900,3,0],[1,2000,0,0,50]]],
  ['Construction tiles',135,[[12,2800,1200,0,0],[10,2350,400,2,0]]],
  ['Restaurant takeaway boxes',300,[[50,1600,100,0,0],[25,900,0,5,50],[100,3100,300,0,0]]],
  ['Solar equipment brackets',60,[[4,1800,450,0,0],[10,4200,350,2,0],[5,2050,300,0,0],[2,950,0,0,0]]]
);
const drawer=el('bank');
function hasInput(){return ['item','qty'].some(id=>el(id).value.trim())||[...cards.children].some(c=>['name', ...numericFields].some(k=>c.querySelector('.'+k).value.trim()));}
function clearForm(){
  resetScenarioControls();
  HTMLFormElement.prototype.reset.call(el('form'));cards.replaceChildren();sequence=0;addCard();addCard();stale();
  el('summaryLabel').textContent='Lowest total';el('summaryNote').textContent='Enter supplier details to compare.';
}
function loadQuestion(q){
  resetScenarioControls();
  el('budget').value=Math.ceil(q[1]*q[2][0][1]/q[2][0][0]*1.6);
  el('deadline').value=8;
  el('item').value=q[0];el('qty').value=q[1];cards.replaceChildren();sequence=0;
  q[2].forEach(([units,price,fee,discount,extra],i)=>addCard('Supplier '+String.fromCharCode(65+i),{units,price,fee,discount,extra,...sampleTerms(q,i)}));
  stale();
  el('notice').textContent=q[0]+' loaded. Select Compare quotes.';
  closeBank();
}
bankQuestions.forEach((q,i)=>{
  const article=document.createElement('article');article.className='bankquestion';
  const heading=document.createElement('h3');heading.textContent=(i+1)+'. '+q[0];
  const prompt=document.createElement('p');prompt.textContent='Purchase '+q[1]+' units of '+q[0].toLowerCase()+' of identical specification. Which supplier gives the lowest total cost?';
  const list=document.createElement('ul');
  q[2].forEach(([units,price,fee,discount,extra],j)=>{const li=document.createElement('li');li.textContent='Supplier '+String.fromCharCode(65+j)+': '+units+' unit(s)/pack, '+money(price)+'/pack, '+(fee===0?'free delivery':money(fee)+' delivery')+', '+discount+'% discount, '+money(extra)+' other fees';list.append(li);});
  const btn=document.createElement('button');btn.type='button';btn.className='outline';btn.textContent='Load question';btn.setAttribute('aria-label','Load '+q[0]);
  article.onclick=()=>loadQuestion(q);
  article.append(heading,prompt,list,btn);el('bankList').append(article);
});
el('bankOpen').onclick=()=>drawer.showModal();
function closeBank(){
  if (!drawer.open || drawer.classList.contains('closing')) return;
  const finish = () => { drawer.close(); drawer.classList.remove('closing'); };
  if (!drawer.getAnimations || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
  drawer.classList.add('closing');
  const animations = drawer.getAnimations();
  Promise.allSettled(animations.map(animation => animation.finished)).then(finish);
}
el('bankClose').onclick=closeBank;
drawer.addEventListener('cancel',event=>{event.preventDefault();closeBank();});
drawer.addEventListener('click',e=>{if(e.target===drawer){const b=drawer.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeBank();}});
el('clearFormButton').onclick=()=>{if(!hasInput()||confirm('Clear current figures?'))clearForm();};
el('add').onclick=()=>{const card=addCard();stale();card.querySelector('.name').focus();};
el('form').oninput=stale;
function showResults() {
  el('results').scrollIntoView({behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
}
el('loadDemo').onclick = () => {
  if (hasInput() && !confirm('Replace current figures with the demo comparison?')) return;
  loadQuestion(bankQuestions[3]);
  compare();
  el('scenarioQty').value = 96;
  renderScenario();
  el('resultsHeading').setAttribute('tabindex', '-1');
  el('resultsHeading').focus({preventScroll: true});
  showResults();
};
el('form').onsubmit = event => {
  event.preventDefault();
  if (!el('item').value.trim() || !Number.isSafeInteger(el('qty').valueAsNumber)) {
    el('notice').textContent = 'Enter an item and a valid whole-number quantity.';
    (el('item').value.trim() ? el('qty') : el('item')).focus();
    return;
  }
  compare();
  showResults();
};
clearForm();
