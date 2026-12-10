const el = id => document.getElementById(id);
const cards = el('cards');
const money = n => 'PKR ' + n.toLocaleString('en-PK',{maximumFractionDigits:2});
let sequence = 0;
function stale() {
  el('lowest').textContent = '—';
  el('summaryLabel').textContent = 'Comparison pending';
  el('summaryNote').textContent = 'Compare your updated offers.';
  el('rows').replaceChildren();
  el('resultnote').textContent = 'Figures changed. Compare quotes to update results.';
}
function addCard(name='',values={}) {
  const card=el('card').content.firstElementChild.cloneNode(true);
  sequence++;
  card.querySelector('.name').value=name || 'Supplier '+sequence;
  for (const key of ['units','price','fee']) card.querySelector('.'+key).value=values[key] ?? '';
  card.querySelector('.remove').onclick=()=>{card.remove();stale();};
  cards.append(card);
  return card;
}
function compare(){
  const quantity=el('qty').valueAsNumber;
  const offers=[...cards.children].filter(c=>['units','price','fee'].some(k=>c.querySelector('.'+k).value!=='')).map(c=>{
    const read=k=>c.querySelector('.'+k).valueAsNumber;
    const units=read('units'),price=read('price'),fee=read('fee');
    return {name:c.querySelector('.name').value,fee,total:QuoteMath.total(quantity,units,price,fee),missing:!Number.isFinite(units)?'Units required':!Number.isFinite(price)?'Price required':!Number.isFinite(fee)?'Delivery required':'Check figures'};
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
    for(const v of [o.name,o.total?.packs??'—',o.total?.received??'—',Number.isFinite(o.fee)?money(o.fee):'Unknown',o.total?money(o.total.cents/100):o.missing]){
      const td=document.createElement('td');td.textContent=v;tr.append(td);
    }
    el('rows').append(tr);
  }
  const saving=valid.length>1 && winners.length===1?' Lowest complete offer saves '+money((valid[1].total.cents-best)/100)+' versus the next offer.':'';
  el('resultnote').textContent=valid.length+' complete offer(s)'+(pending?' · '+pending+' awaiting details.':'.')+saving;
  el('notice').textContent=pending?'Fill missing figures to finish the comparison.':offers.length<2?'Add another complete offer to compare.':'';
}
const examples=[{units:12,price:1200,fee:500},{units:10,price:1100,fee:0}];
examples.forEach((values,i)=>addCard('Supplier '+(i?'B':'A'),values));
el('add').onclick=()=>{const card=addCard();card.querySelector('.name').focus();};
el('form').oninput=stale;
el('form').onsubmit=e=>{e.preventDefault();compare();el('results').scrollIntoView({behavior:'smooth'});};
compare();
