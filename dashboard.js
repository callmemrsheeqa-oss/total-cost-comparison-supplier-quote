const termFields = {
  quotedQty:['Supplier quoted quantity',1],sourceUnit:['Supplier stated unit rate · PKR',0.01],stock:['Available stock · units',1], minimum:['Minimum order · packs',1], tax:['Tax after discount · %',0.01,100],
  days:['Delivery · days',1], quality:['Quality · 0–10',0.1,10], reliability:['Reliability · 0–10',0.1,10],
  warranty:['Warranty · months',1],credit:['Payment credit · days',1],payment:['Payment terms'],validity:['Quote valid until'],warrantyInfo:['Warranty terms']
};
const initialWeights=[40,0,20,15,15,5,5];
let weights=initialWeights.slice(), evaluation=null, purchase=null;
const plots=new Map();
function elem(tag,text,cls) {
  const n=document.createElement(tag);
  if (text!=null) n.textContent=text;
  if (cls) n.className=cls;
  return n;
}
function labeled(text,control) {const l=elem('label',text);l.append(control);return l;}
function extendCard(card,values) {
  const details=elem('details'),grid=elem('div',null,'controlGrid');
  details.append(elem('summary','Stock, tax and supplier terms'),grid);
  for (const [key,[label,step,max]] of Object.entries(termFields)) {
    const input=elem('input');input.className=key;input.value=values[key]??'';
    if (step) {input.type='number';input.min=key==='minimum'?1:0;input.step=step;if(max)input.max=max;}
    input.placeholder=key==='tax'?'0 if no tax':'Unconfirmed';
    grid.append(labeled(label,input));
  }
  if (values.imported) {
    card.dataset.imported='1';
    for (const k of ['discount','extra','tax']) card.querySelector('.'+k)?.setAttribute('placeholder','Confirm amount or enter 0');
  }
  card.append(details);
}
function cardTerms(card) {
  const terms={};
  for (const [key,[,step]] of Object.entries(termFields)) {
    const input=card.querySelector('.'+key);
    terms[key]=step?input.valueAsNumber:input.value;
  }
  terms.unknownExtra=!!card.dataset.imported && !card.querySelector('.extra').value;
  terms.unconfirmed=!!card.dataset.imported && ['discount','extra','tax'].some(k=>!card.querySelector('.'+k).value.trim());
  if (!Number.isFinite(terms.tax)) terms.tax=0;
  return terms;
}
function sampleTerms(q,i) {
  const stock=i===0?Math.floor(q[1]*.65):q[1]+q[2][i][0]*2;
  return {stock,minimum:i===2?2:1,tax:0,days:[4,2,7,3][i],quality:[8,9,7,9][i],reliability:[7,9,8,8][i],warranty:i*3,credit:i*10};
}
function resetScenarioControls() {
  weights=initialWeights.slice();el('scoreMode').selectedIndex=0;el('strategy').selectedIndex=0;
  el('budget').value='';el('deadline').value='';el('sens').selectedIndex=0;
  document.querySelectorAll('#pairs select').forEach(s=>s.value='1');el('consistency').textContent='';
  if (el('weights').children.length) syncWeights();
}
function resetAnalysis(){
  evaluation=null;purchase=null;
  for(const plot of plots.values())plot.destroy();plots.clear();
  for(const id of ['rankResult','plan','matrix','advancedCharts','sensitivity'])el(id).replaceChildren();
  el('csv').hidden=true;
}
function makeTable(headers,rows) {
  const wrap=elem('div',null,'tablewrap'),table=elem('table'),head=table.createTHead().insertRow();
  headers.forEach(h=>head.append(elem('th',h)));const body=table.createTBody();
  rows.forEach(row=>{const tr=body.insertRow();row.forEach(v=>tr.append(elem('td',v??'Unknown')));});
  wrap.append(table);return wrap;
}
function chart(parent,key,type,title,labels,datasets,options={}) {
  plots.get(key)?.destroy();
  const box=elem('figure',null,'analysisPlot');box.append(elem('figcaption',title));
  const frame=elem('div',null,'plotFrame'),canvas=elem('canvas');canvas.setAttribute('aria-label',title);canvas.setAttribute('role','img');
  frame.append(canvas);box.append(frame);parent.append(box);
  const colors=['#277355','#b96632','#4b7198','#876198','#967326','#32767a'];
  datasets.forEach((d,i)=>{d.backgroundColor??=type==='doughnut'?labels.map((_,j)=>colors[j%colors.length]):colors[i%colors.length];if(type==='line'||type==='radar'){d.borderColor=d.backgroundColor;d.backgroundColor=d.borderColor+'25';}});
  if(typeof Chart!=='undefined')plots.set(key,new Chart(canvas,{type,data:{labels,datasets},options:{animation:false,responsive:true,maintainAspectRatio:false,...options}}));
  const details=elem('details');details.append(elem('summary','Chart values'),makeTable(['Category',...datasets.map(d=>d.label)],labels.map((l,i)=>[l,...datasets.map(d=>d.data[i]?.toLocaleString('en-PK',{maximumFractionDigits:3})??'—')])));
  box.append(details);
}
function syncWeights(){
  [...el('weights').querySelectorAll('label')].forEach((l,i)=>{l.querySelector('input').value=weights[i];l.querySelector('output').value=weights[i]+'%';});
}
function shifted(index,value) {
  const rest=Procurement.distribute(weights.filter((_,j)=>j!==index),100-value);rest.splice(index,0,value);return rest;
}
function updateAnalysis(){
  const q=el('qty').valueAsNumber, valid=comparedOffers.filter(o=>o.total);
  if(!valid.length){resetAnalysis();return;}
  el('csv').hidden=false;
  evaluation=Procurement.score(comparedOffers,q,weights,el('scoreMode').value);
  const {rows,excluded,best,worst}=evaluation;
  const rank=el('rankResult');rank.replaceChildren(elem('p',rows.length?'Highest score: '+rows.filter(r=>Math.abs(r.score-rows[0].score)<1e-10).map(r=>r.name).join(', '):'Enter the missing ratings or give those criteria zero weight.'));
  if(excluded.length)rank.append(elem('p','Incomplete evidence: '+excluded.join(', ')));
  const matrix=el('matrix');matrix.replaceChildren();
  for (const [field,name] of [['values','Decision matrix'],['normal','Normalized matrix'],['weighted','Weighted normalized matrix']]) {
    matrix.append(elem('h4',name),makeTable(['Supplier',...Procurement.criteria],rows.map(r=>[r.name,...r[field].map(v=>Number.isFinite(v)?+v.toFixed(4):'Unknown')])));
  }
  matrix.append(makeTable(['Vector',...Procurement.criteria],[['Weights (%)',...weights],['Ideal best',...best.map(v=>+v.toFixed(4))],['Ideal worst',...worst.map(v=>+v.toFixed(4))]]));
  if(rows.length)rank.append(makeTable(['Supplier','Score / 100'],rows.map(r=>[r.name,(100*r.score).toFixed(2)])));
  renderAnalysisCharts(valid,q,rows);
}
function renderAnalysisCharts(valid,q,rows){
  for(const p of plots.values())p.destroy();plots.clear();
  const host=el('advancedCharts');host.replaceChildren();
  const names=valid.map(o=>o.name);
  const bar={scales:{y:{beginAtZero:true}}};
  chart(host,'unit','bar','Quoted rate and final bill per required unit',names,[
    {label:'Pack rate · PKR/unit',data:valid.map(o=>o.price/o.units)},
    {label:'Final cost · PKR/required unit',data:valid.map(o=>o.total.cents/100/q)}],bar);
  const parts=valid.map(o=>QuoteMath.breakdown(o));
  chart(host,'parts','bar','Order cost components · discount below zero',names,['subtotal','discount','tax','delivery','fees'].map(k=>({label:k+' · PKR',data:parts.map(v=>v[k]*(k==='discount'?-1:1)/100)})),{scales:{x:{stacked:true},y:{stacked:true}}});
  if(rows.length){
    chart(host,'rank','bar','Overall supplier ranking',rows.map(r=>r.name),[{label:'Score / 100',data:rows.map(r=>100*r.score)}],{scales:{y:{min:0,max:100}}});
    const profiles=Procurement.score(comparedOffers,q,weights,'Basic').rows;
    const indices=weights.map((v,i)=>v?i:-1).filter(i=>i>=0);
    if(indices.length>=3)chart(host,'radar','radar','Relative performance · outward is better',indices.map(i=>Procurement.criteria[i]),profiles.map(r=>({label:r.name,data:indices.map(i=>100*r.normal[i])})),{scales:{r:{min:0,max:100}}});
  }
  if(purchase?.plan){
    const {plan,single}=purchase;
    chart(host,'allocation','doughnut','Purchased units by supplier',plan.lines.map(l=>l.name),[{label:'Units',data:plan.lines.map(l=>l.units)}]);
    if(single)chart(host,'saving','bar','Feasible strategies at this quantity',['Best single supplier','Selected strategy'],[{label:'Total PKR',data:[single.cents/100,plan.cents/100]}],bar);
  }
  sensitivity();
}
function sensitivity(){
  const host=el('sensitivity');host.replaceChildren();
  if(!comparedOffers.length)return;
  const q=el('qty').valueAsNumber,mode=el('sens').selectedIndex, levels=[.5,.75,1,1.25,1.5];
  const offers=comparedOffers.filter(o=>o.total);
  if(!offers.length)return;
  const first=offers[0];
  const values=levels.map(f=>mode===0?Math.max(1,Math.round(f*q)):mode===3?Math.min(100,Math.round(weights[0]*f)):f);
  const data=offers.map(o=>({label:o.name+(mode===3?' · score':' · PKR'),data:values.map(v=>{
    if(mode===3)return Procurement.score(offers,q,shifted(0,v),el('scoreMode').value).rows.find(r=>r.name===o.name)?.score*100 || 0;
    const t=offerTotal(mode===0?v:q,{...o,price:mode===1&&o===first?Math.round(o.price*v*100)/100:o.price,fee:mode===2&&o===first?Math.round(o.fee*v*100)/100:o.fee});
    return t?t.cents/100:null;
  })}));
  if(mode===3)data.splice(0,data.length,...data.filter(d=>evaluation.rows.some(r=>d.label===r.name+' · score')));
  chart(host,'sensitivity','line',mode===3?'Ranking as total cost weight changes':mode===0?'Final bill as demand changes':'Final bill as '+first.name+' changes its quote',values.map(v=>mode===0?v+' units':mode===3?v+'%':Math.round(v*100)+'% of quote'),data,{scales:{y:{beginAtZero:true}}});
}
function solvePurchase(){
  if(!comparedOffers.length){el('plan').textContent='Compare supplier quotes first.';return;}
  if(!['budget','deadline'].every(id=>el(id).reportValidity()))return;
  const budget=el('budget').value===''?Infinity:Math.round(el('budget').valueAsNumber*100);
  purchase=Procurement.allocate(el('qty').valueAsNumber,comparedOffers,{mode:el('strategy').value,budget,deadline:el('deadline').value===''?Infinity:el('deadline').valueAsNumber});
  const {status,plan,single,excluded}=purchase, host=el('plan');host.replaceChildren();
  host.append(elem('h3',status+(plan?' among confirmed offers · '+cost(plan.cents):'')));
  if(excluded.length)host.append(elem('p','Excluded for missing quote, stock, minimum order or delivery eligibility: '+excluded.join(', ')));
  if(!plan)host.append(elem('p',status==='Infeasible'?'No combination of confirmed stock and whole packs meets the demand, strategy, budget and delivery limits.':'Search exceeded 200,000 transitions. Narrow the candidate set or try a single supplier.'));
  else{
    host.append(makeTable(['Supplier','Packs','Received','Delivery','Line total'],plan.lines.map(l=>[l.name,l.packs,l.units,money(l.delivery),cost(l.cents)])));
    const units=plan.lines.reduce((s,l)=>s+l.units,0);
    host.append(elem('p',units+' units received · '+(units-el('qty').valueAsNumber)+' excess. '+(single?'Best single: '+cost(single.cents)+'. Savings: '+cost(single.cents-plan.cents)+(single.cents?' ('+((single.cents-plan.cents)*100/single.cents).toFixed(2)+'%).':'.'):'No feasible single-supplier baseline.')+(Number.isFinite(budget)&&budget>0?' Budget used: '+(plan.cents*100/budget).toFixed(1)+'%.':'')));
  }
  clearResponse();updateAnalysis();
}
function decisionFlags() {
  const leaders=evaluation?.rows.filter(r=>Math.abs(r.score-evaluation.rows[0].score)<1e-10) || [];
  const cheapest=comparedOffers.filter(o=>o.total && o.total.cents===comparedOffers[0]?.total?.cents);
  return {different:leaders.length>0 && !leaders.some(r=>cheapest.some(o=>o.name===r.name)),
    split:!!purchase?.plan && purchase.plan.lines.length>1,
    missing:!!(evaluation?.excluded.length || purchase?.excluded.length)};
}
function decisionContext(urdu){
  let msg='';
  if(evaluation?.rows.length){
    const top=evaluation.rows.filter(r=>Math.abs(r.score-evaluation.rows[0].score)<1e-10);
    const priorities=Procurement.criteria.filter((_,j)=>weights[j]===Math.max(...weights)).join(', ');
    msg+=urdu?' Aap ke weights par sab se behtar score ':' Highest overall score under your weights: ';
    msg+=top.map(r=>r.name).join(', ')+' ('+(top[0].score*100).toFixed(1)+'/100). '+(urdu?'Sab se zyada wazan: ':'Largest weight: ')+priorities+'.';
  }
  if(evaluation?.excluded.length)msg+=(urdu?' Rating ke liye maloomat na-mukammal: ':'Missing evidence for scoring: ')+evaluation.excluded.join(', ')+'.';
  if(purchase?.plan){
    msg+=(urdu?' Khareed ka plan: ':' Purchase plan: ')+purchase.plan.lines.map(l=>l.name+' × '+l.packs).join(', ')+' packs. ';
    if(purchase.single)msg+=(urdu?'Aik supplier ke muqablay mein bachat ':'Savings versus one supplier: ')+cost(purchase.single.cents-purchase.plan.cents)+'.';
  }else if(purchase)msg+=' '+purchase.status+'.';
  if(purchase?.excluded.length) msg+=(urdu?' Stock ya delivery ki tasdeeq darkar: ':'Stock or delivery eligibility needs confirmation: ')+purchase.excluded.join(', ')+'.';
  return msg;
}
function exportCSV(){
  const lines=[['Item',el('item').value,'Required units',el('qty').value],['Supplier','Units/pack','Price/pack PKR','Delivery PKR','Discount %','Tax %','Fees PKR','Total PKR',...Object.keys(termFields)]];
  comparedOffers.forEach(o=>lines.push([o.name,o.units,o.price,o.fee,o.discount,o.tax,o.extra,o.total?o.total.cents/100:'Unconfirmed',...Object.keys(termFields).map(k=>o[k])]));
  lines.push(['Method',el('scoreMode').value],['Criterion',...Procurement.criteria],['Weight %',...weights],['Supplier','Score / 100']);
  evaluation?.rows.forEach(r=>lines.push([r.name,r.score*100]));
  lines.push(['Optimization',el('plan').innerText],['AI / calculation summary',el('explainText').textContent],['Assumptions','Whole packs. Discount before tax. Fixed charges once per selected supplier. Unknown stock excluded.']);
  if(purchase?.plan){
    lines.push(['Recommended supplier','Packs','Received units','Delivery PKR','Total PKR']);
    purchase.plan.lines.forEach(l=>lines.push([l.name,l.packs,l.units,l.delivery,l.cents/100]));
  }
  for(const plot of plots.values()){
    lines.push([plot.canvas.closest('figure').querySelector('figcaption').textContent],['Category',...plot.data.datasets.map(d=>d.label)]);
    plot.data.labels.forEach((label,i)=>lines.push([label,...plot.data.datasets.map(d=>d.data[i])]));
  }
  const cell=v=>{let s=v==null||Number.isNaN(v)?'':String(v);if(typeof v==='string'&&/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  const url=URL.createObjectURL(new Blob(['\ufeff'+lines.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=elem('a');a.href=url;a.download='purchase-analysis.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
window.addEventListener('DOMContentLoaded',()=>{
  const metricLinks=['quoteTable','quoteCharts','quoteTable','analytics'];
  document.querySelectorAll('.metric').forEach((card,i)=>{
    const a=elem('a',card.querySelector('dt').textContent);a.href='#'+metricLinks[i];
    a.onclick=()=>{const target=el(metricLinks[i]);if(target.tagName==='DETAILS')target.open=true;};
    card.querySelector('dt').replaceChildren(a);
  });
  Procurement.criteria.forEach((c,i)=>{
    const range=elem('input');range.type='range';range.min=0;range.max=100;const label=labeled(c,range);label.append(elem('output'));el('weights').append(label);
    range.oninput=()=>{weights=shifted(i,+range.value);syncWeights();clearResponse();updateAnalysis();};
    for(let j=i+1;j<7;j++){
      const select=elem('select');select.dataset.i=i;select.dataset.j=j;
      for(const v of [1/9,1/7,1/5,1/3,1,3,5,7,9])select.add(new Option(v<1?'1/'+Math.round(1/v):v,v));
      select.value='1';el('pairs').append(labeled(c+' / '+Procurement.criteria[j],select));
    }
  });
  syncWeights();
  el('applyAHP').onclick=()=>{
    const m=Array.from({length:7},()=>Array(7).fill(1));
    for(const s of el('pairs').querySelectorAll('select')){m[s.dataset.i][s.dataset.j]=+s.value;m[s.dataset.j][s.dataset.i]=1/+s.value;}
    const a=Procurement.ahp(m);weights=a.weights;syncWeights();el('consistency').textContent='Consistency ratio '+a.cr.toFixed(3)+(a.cr>.1?' · review conflicting judgments.':' · acceptable.');clearResponse();updateAnalysis();
  };
  el('scoreMode').onchange=()=>{clearResponse();updateAnalysis();};
  el('sens').onchange=sensitivity;el('solve').onclick=solvePurchase;el('csv').onclick=exportCSV;
  for(const id of ['budget','deadline','strategy'])el(id).oninput=()=>{purchase=null;el('plan').replaceChildren();clearResponse();updateAnalysis();};
  for(const [id,label] of [['workspace','Overview'],['reader','AI Quotation Reader'],['form','Supplier Comparison'],['selection','Smart Supplier Selection'],['optimization','Purchase Optimization'],['analytics','Visual Analytics'],['explainPanel','AI Decision Explanation'],['bankList','Question Bank']]){
    const a=elem('a',label);a.href='#'+id;el('modules').append(a);
    a.onclick=e=>{e.preventDefault();if(id!=='bankList')drawer.close();let t=el(id);if(t.hidden){t=el('compare');el('notice').textContent='Compare at least two complete quotes to request an explanation.';}if(t.tagName==='DETAILS')t.open=true;t.scrollIntoView();};
  }
});
const openedForPrint=[];
window.addEventListener('beforeprint',()=>{
  if(!comparedOffers.length)return;
  for(const id of ['selection','optimization','analytics']){
    if(!el(id).open){el(id).open=true;openedForPrint.push(el(id));}
  }
  for(const plot of plots.values())plot.resize(540,175);
});
window.addEventListener('afterprint',()=>{
  for(const d of openedForPrint.splice(0))d.open=false;
  for(const plot of plots.values())plot.resize();
});
window.addEventListener('beforeprint',()=>{
  const host=el('reportNotes');
  if(!comparedOffers.length)return;
  host.replaceChildren(elem('h3','Quotation inputs and assumptions'),
    makeTable(['Supplier','Units / pack','PKR / pack','Stock','Minimum packs','Delivery days'],comparedOffers.map(o=>[o.name,o.units,o.price,o.stock,o.minimum,o.days].map(v=>Number.isNaN(v)?'Unknown':v))),
    elem('p','Whole packs only. Tax is applied to discounted goods; delivery and fixed fees apply once per supplier. Unknown stock and minimum order exclude offers from the purchase plan. Rankings use the selected weights and confirmed evidence.'),
    elem('p','Scoring: '+el('scoreMode').value+'. '+Procurement.criteria.map((c,i)=>c+' '+weights[i]+'%').join(' · ')),
    elem('p','Budget: '+(el('budget').value?money(+el('budget').value):'no limit')+' · Maximum delivery days: '+(el('deadline').value||'no limit')));
});
