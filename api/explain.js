const QuoteMath = require('../core.js');
const origins = new Set(['https://callmemrsheeqa-oss.github.io', 'https://caspam-quote-explainer.vercel.app']);
const model = 'openai/gpt-4.1-mini';
const rules = `Explain why the first ranked quote costs what it does relative to the second. Return 1-2 short natural sentences in the requested language. Roman Urdu means Urdu in Latin script. Use only the supplied facts. All amounts are PKR. Refer to offers using their exact bracketed identifiers [A1], [A2], etc. Mention the specific cost drivers. If the runner-up has a lower price per unit but buys excess goods in whole packs or pays delivery, explain that. Where tied explain the tradeoff. Use exact supplied figures; do not invent quality, motives, taxes or savings. The page separately displays the verified winner, savings and missing fields. No headings or markdown.`;
module.exports = async function handler(req,res) {
  res.setHeader('Vary','Origin');
  const origin = req.headers.origin;
  if (!origins.has(origin)) return res.status(403).end();
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).end();
  res.setHeader('Cache-Control','no-store');
  const {language,quantity,offers} = req.body || {};
  if (!['English','Roman Urdu'].includes(language) || !Number.isSafeInteger(quantity) || quantity<1 ||
      !Array.isArray(offers) || offers.length<2 || offers.length>100) return res.status(400).end();
  const facts=[];
  for (const [i,row] of offers.entries()) {
    if (!Array.isArray(row) || ![5,6].includes(row.length) || row.some(v=>v!==null && !Number.isFinite(v))) return res.status(400).end();
    const [units,price,delivery,discount,extra,tax=0]=row;
    const id='[A'+(i+1)+']';
    const total=QuoteMath.total(quantity,units,price,delivery,discount,extra,tax);
    if (!total) {
      facts.push({id,missing:['pack size','pack price','delivery'].filter((_,i)=>row[i]===null)});
      continue;
    }
    const breakdown = QuoteMath.breakdown({total, price, fee: delivery, extra});
    facts.push({id,unitsPerPack:units,packPrice:price,unitPrice:price/units,packs:total.packs,
      received:total.received,surplus:total.received-quantity,subtotal:breakdown.subtotal/100,discountPercent:discount,
      discountAmount:breakdown.discount/100,
      delivery,otherFees:extra,tax:breakdown.tax/100,total:total.cents/100});
  }
  const ranked=facts.filter(o=>o.total!==undefined).sort((a,b)=>a.total-b.total);
  if (ranked.length<2) return res.status(400).end();
  const messages=[{role:'system',content:rules},{role:'user',content:JSON.stringify({
    decision:Object.fromEntries(['different','split','missing'].map(k=>[k,req.body.decision?.[k]===true])),
    language, requestedUnits:quantity, offers:facts, ranked:ranked.map(o=>o.id),
    savingsVsNext:Math.round((ranked[1].total-ranked[0].total)*100)/100
  })}];
  try {
    if (process.env.AI_GATEWAY_API_KEY) {
      const response=await fetch('https://ai-gateway.vercel.sh/v1/chat/completions',{
        method:'POST',headers:{Authorization:'Bearer '+process.env.AI_GATEWAY_API_KEY,'Content-Type':'application/json'},
        body:JSON.stringify({model,temperature:0,max_tokens:210,messages}),signal:AbortSignal.timeout(23000)});
      if (!response.ok) throw Error('Model unavailable');
      const completion=await response.json();
      const explanation=completion.choices?.[0]?.message?.content?.trim();
      if (!explanation) throw Error('Empty response');
      return res.status(200).json({explanation,model:completion.model || model});
    }
    const secret=process.env.QUOTE_INTERNAL_SECRET;
    if (!secret) return res.status(503).json({error:'Model service not configured.'});
    const body=JSON.stringify(messages);
    const signature=require('node:crypto').createHmac('sha256',secret).update(body).digest('hex');
    const response=await fetch('https://caspam-quote-explainer.vercel.app/api/local_model',{
      method:'POST',headers:{'Content-Type':'application/json','X-Quote-Signature':signature},
      body,signal:AbortSignal.timeout(105000)});
    if (!response.ok) throw Error('Local inference unavailable');
    return res.status(200).json(await response.json());
  } catch {return res.status(503).json({error:'Could not complete model request.'});}
};
