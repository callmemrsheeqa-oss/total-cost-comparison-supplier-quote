const assert=require('node:assert/strict');
const m=require('./procurement-math.js'),core=require('./core.js');
const offer=(name,units,price,stock,fee=0)=>({name,units,price,stock,fee,minimum:1,tax:0,discount:0,extra:0,days:2,total:core.total(10,units,price,fee)});
const offers=[offer('A',2,10,6,2),offer('B',2,16,12,1)];
const result=m.allocate(10,offers);
assert.equal(result.plan.cents,6500);
assert.equal(result.single.cents,8100);
assert.deepEqual(result.plan.lines.map(l=>l.packs),[3,2]);
assert.equal(m.allocate(10,offers,{budget:6400}).status,'Infeasible');
assert.equal(m.allocate(10,offers,{deadline:1}).status,'Infeasible');
assert.equal(m.allocate(10,offers,{mode:'single'}).plan.cents,8100);
assert.equal(m.allocate(1,offers,{mode:'multi'}).plan.lines.length,2);
assert.equal(core.total(10,2,10,2,10,1,10).cents,5250);
for(const mode of ['Basic','TOPSIS']){
 const r=m.score(offers,10,[100,0,0,0,0,0,0],mode);
 assert.equal(r.rows[0].name,'A');assert.equal(r.rows[0].score,1);
 assert.equal(m.score(offers,10,[0,0,100,0,0,0,0],mode).rows.length,0);
}
for(let i=0;i<=100;i++)assert.equal(m.distribute([7,13,0,9,27,12],100-i).reduce((a,b)=>a+b,0)+i,100);
assert.ok(Math.abs(m.ahp(Array.from({length:7},()=>Array(7).fill(1))).cr)<1e-10);
// Independent enumeration across small pack/stock/MOQ cases.
for(let q=1;q<=13;q++)for(const mode of ['auto','multi','single']){
 const cases=[offer('X',3,7,15,3),offer('Y',2,5,12,0),offer('Z',4,10,8,1)];
 cases[1].minimum=2;cases[0].tax=5;cases[2].discount=10;
 let expected=Infinity;
 for(let x=0;x<=5;x++)for(let y=0;y<=6;y++)for(let z=0;z<=2;z++){
  const n=[x,y,z],count=n.filter(Boolean).length;
  if(y===1||3*x+2*y+4*z<q||mode==='single'&&count!==1||mode==='multi'&&count<2)continue;
  const val=n.reduce((s,v,i)=>{const o=cases[i];return s+(v?core.total(v*o.units,o.units,o.price,o.fee,o.discount,o.extra,o.tax).cents:0);},0);
  expected=Math.min(val,expected);
 }
 assert.equal(m.allocate(q,cases,{mode}).plan?.cents??Infinity,expected);
}
console.log('Verified allocation, stock, fixed costs, tax, constraints, ranking, weights and 39 exhaustive comparisons.');
