// Private inference receives text only. No file upload, persistence or provider key.
module.exports = async (req,res) => {
  const origin=req.headers.origin;
  if(!['https://callmemrsheeqa-oss.github.io','https://caspam-quote-explainer.vercel.app'].includes(origin))return res.status(403).end();
  res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Cache-Control','no-store');
  if(req.method==='OPTIONS')return res.status(204).end();
  if(req.method!=='POST')return res.status(405).end();
  const text=req.body?.text;
  if(typeof text!=='string'||!text.trim()||text.length>1800)return res.status(400).end();
  try{
    const body=JSON.stringify({task:'extract',text});
    const signature=require('node:crypto').createHmac('sha256',process.env.QUOTE_INTERNAL_SECRET).update(body).digest('hex');
    const upstream=await fetch('https://caspam-quote-explainer.vercel.app/api/local_model',{method:'POST',headers:{'Content-Type':'application/json','X-Quote-Signature':signature},body,signal:AbortSignal.timeout(105000)});
    if(!upstream.ok)throw Error();
    const {fields}=await upstream.json();
    if(!fields||typeof fields!=='object')throw Error();
    const grounded=require('../grounding.js')(text,fields);
    return res.status(200).json({fields:grounded,model:'Qwen1.5-0.5B-Chat'});
  }catch{return res.status(503).json({error:'AI unavailable'});}
};
