// Exact bounded integer allocation. Each activated supplier contributes one fixed fee.
const Procurement = (() => {
  const math = typeof module === 'undefined' ? QuoteMath : require('./core.js');
  const criteria = ['Total cost','Effective PKR/unit','Quality','Delivery days','Reliability','Warranty months','Credit days'];
  const minimize = [true,true,false,true,false,false,false];
  function allocate(q, offers, {budget = Infinity, deadline = Infinity, mode = 'auto'} = {}) {
    const limits = [];
    const excluded = [];
    for (const o of offers) {
      if (!o.total || !Number.isSafeInteger(o.stock) || !Number.isSafeInteger(o.minimum) ||
          (Number.isFinite(deadline) && (!Number.isFinite(o.days) || o.days > deadline))) {
        excluded.push(o.name); continue;
      }
      const min = Math.max(1, o.minimum);
      const max = Math.min(Math.floor(o.stock / o.units), Math.max(min, Math.ceil(q / o.units)));
      if (max >= min) limits.push({o,min,max});
      else excluded.push(o.name);
    }
    function line(o,packs) {
      const total = math.total(packs * o.units,o.units,o.price,o.fee,o.discount,o.extra,o.tax);
      return total && {name:o.name,packs,units:total.received,cents:total.cents,delivery:o.fee};
    }
    let single = null;
    for (const {o,min,max} of limits) {
      const n = Math.max(min,Math.ceil(q/o.units));
      const l = n <= max && line(o,n);
      if (l && l.cents <= budget && (!single || l.cents < single.cents)) single = l;
    }
    const base = {single,excluded};
    if (mode === 'single') return {...base,plan:single && {cents:single.cents,lines:[single]},status:single?'Optimal':'Infeasible'};
    let states = new Map([[0,{units:0,count:0,cents:0,prev:null}]]);
    let visits = 0;
    for (const {o,min,max} of limits) {
      const next = new Map(states);
      for (const state of states.values()) {
        for (let n=min;n<=max;n++) {
          if (++visits > 200000) return {...base,status:'Search limit reached',plan:null};
          const part = line(o,n);
          if (!part) continue;
          const cents = state.cents + part.cents;
          if (!Number.isSafeInteger(cents) || cents > budget) continue;
          const units = Math.min(q,state.units+part.units);
          const count = Math.min(2,state.count+1);
          const key = units*3+count;
          if (!next.has(key) || cents<next.get(key).cents) next.set(key,{units,count,cents,prev:state,part});
          if (units===q) break;
        }
      }
      states=next;
    }
    let best=null;
    for (const state of states.values()) if (state.units===q && (mode!=='multi'||state.count===2) && (!best||state.cents<best.cents)) best=state;
    if (!best) return {...base,status:'Infeasible',plan:null};
    const lines=[];
    for (let s=best;s.prev;s=s.prev) lines.unshift(s.part);
    return {...base,status:'Optimal',plan:{cents:best.cents,lines}};
  }
  function score(offers,q,weights,mode) {
    const rows=[], excluded=[];
    for (const o of offers) {
      const values=[o.total?.cents/100,o.total?.cents/100/q,o.quality,o.days,o.reliability,o.warranty,o.credit];
      if (!o.total || values.some((v,j)=>weights[j]>0 && !Number.isFinite(v))) excluded.push(o.name);
      else rows.push({name:o.name,values});
    }
    if (!rows.length) return {rows,excluded,best:[],worst:[]};
    const columns=criteria.map((_,j)=>rows.map(r=>r.values[j]));
    const lo=columns.map(c=>Math.min(...c)), hi=columns.map(c=>Math.max(...c));
    const norm=columns.map(c=>Math.hypot(...c));
    for (const row of rows) {
      row.normal=row.values.map((v,j)=>{
        if (!weights[j]) return 0;
        if (mode==='TOPSIS') return norm[j] ? v/norm[j] : 0;
        if (hi[j]===lo[j]) return 1;
        return (minimize[j]?hi[j]-v:v-lo[j])/(hi[j]-lo[j]);
      });
      row.weighted=row.normal.map((v,j)=>v*weights[j]/100);
    }
    const best=[],worst=[];
    criteria.forEach((_,j)=>{
      const vals=rows.map(r=>r.weighted[j]), min=Math.min(...vals),max=Math.max(...vals);
      best.push(mode==='TOPSIS'&&minimize[j]?min:max);
      worst.push(mode==='TOPSIS'&&minimize[j]?max:min);
    });
    for (const r of rows) {
      const d=p=>Math.hypot(...r.weighted.map((v,j)=>v-p[j]));
      const good=d(best),bad=d(worst);
      r.score=mode==='TOPSIS'?(good+bad?bad/(good+bad):0.5):r.weighted.reduce((a,b)=>a+b,0);
    }
    return {rows:rows.sort((a,b)=>b.score-a.score),excluded,best,worst};
  }
  function distribute(values,total=100) {
    const sum=values.reduce((a,b)=>a+b,0);
    const raw=values.map(v=>sum?v*total/sum:total/values.length);
    const result=raw.map(Math.floor);
    const order=raw.map((v,i)=>({i,f:v-result[i]})).sort((a,b)=>b.f-a.f);
    const left=total-result.reduce((a,b)=>a+b,0);
    order.slice(0,left).forEach(({i})=>result[i]++);
    return result;
  }
  function ahp(matrix) {
    const n=matrix.length;
    const mean=matrix.map(row=>Math.exp(row.reduce((s,v)=>s+Math.log(v),0)/n));
    const sum=mean.reduce((a,b)=>a+b,0),w=mean.map(v=>v/sum);
    const lambda=matrix.reduce((s,row,i)=>s+row.reduce((v,a,j)=>v+a*w[j],0)/w[i],0)/n;
    return {weights:distribute(w),cr:(lambda-n)/(n-1)/1.32};
  }
  return {allocate,score,criteria,distribute,ahp};
})();
if (typeof module!=='undefined') module.exports=Procurement;
