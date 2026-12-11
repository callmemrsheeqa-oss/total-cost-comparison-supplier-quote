const el = id => document.getElementById(id);
const cards = el('cards');
const money = n => 'PKR ' + n.toLocaleString('en-PK',{maximumFractionDigits:2});
function quotedRate(price, units) {
  return Number.isFinite(price) && price > 0 && Number.isSafeInteger(units) && units > 0
    ? price / units : null;
}
function formatRate(rate) {
  if (rate < 0.005) return '< PKR 0.01';
  return money(rate);
}
const numericFields = ['units', 'price', 'fee', 'discount', 'extra'];
let sequence = 0;
function stale() {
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
    return {units,price,discount,extra,name:c.querySelector('.name').value.trim() || 'Supplier '+(i+1),fee,total:QuoteMath.total(quantity,units,price,fee,discount,extra),missing:!Number.isFinite(units)?'Units required':!Number.isFinite(price)?'Price required':!Number.isFinite(fee)?'Delivery required':'Check figures'};
  });
  offers.sort((a,b)=>(a.total?.cents??Infinity)-(b.total?.cents??Infinity));
  const valid=offers.filter(o=>o.total);
  const best=valid[0]?.total.cents;
  const winners=valid.filter(o=>o.total.cents===best);
  const pending=offers.length-valid.length;
  el('summaryLabel').textContent=pending?'Lowest complete offer':'Lowest total';
  el('lowest').textContent=best===undefined?'—':money(best/100);
  el('summaryNote').textContent=valid.length ? (winners.length>1?'Tied: ':'')+winners.map(o=>o.name).join(', ')+' · '+quantity+' '+el('item').value : 'Enter a complete offer.';
  el('rows').replaceChildren();
  for(const o of offers){
    const tr=document.createElement('tr');
    if(o.total && o.total.cents===best) tr.className='winner';
    for(const v of [o.name,o.total?.packs??'—',o.total?.received??'—',o.discount+'%',money(o.extra),Number.isFinite(o.fee)?money(o.fee):'Unknown',o.total?money(o.total.cents/100):o.missing]){
      const td=document.createElement('td');td.textContent=v;tr.append(td);
    }
    el('rows').append(tr);
  }
  renderQuoteCharts(quantity, offers);
  resetExplanation();
  if (valid.length >= 2) enableExplanation(quantity, offers);
  const saving=valid.length>1 && winners.length===1?' Lowest complete offer saves '+money((valid[1].total.cents-best)/100)+' versus the next offer.':'';
  el('resultnote').textContent=valid.length+' complete offer(s)'+(pending?' · '+pending+' awaiting details.':'.')+saving;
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
const drawer=el('bank');
function hasInput(){return ['item','qty'].some(id=>el(id).value.trim())||[...cards.children].some(c=>['name', ...numericFields].some(k=>c.querySelector('.'+k).value.trim()));}
function clearForm(){
  HTMLFormElement.prototype.reset.call(el('form'));cards.replaceChildren();sequence=0;addCard();addCard();stale();
  el('summaryLabel').textContent='Lowest total';el('summaryNote').textContent='Enter supplier details to compare.';
}
function loadQuestion(q){
  el('item').value=q[0];el('qty').value=q[1];cards.replaceChildren();sequence=0;
  q[2].forEach(([units,price,fee,discount,extra],i)=>addCard('Supplier '+String.fromCharCode(65+i),{units,price,fee,discount,extra}));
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
el('form').onsubmit=e=>{e.preventDefault();compare();el('results').scrollIntoView({behavior:'smooth'});};
clearForm();
