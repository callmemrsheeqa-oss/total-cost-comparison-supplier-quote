const panel=document.getElementById('explainPanel');
const language=document.getElementById('explainLang');
const explainButton=document.getElementById('explainBtn');
const title=document.getElementById('explainTitle');
const output=document.getElementById('explainText');
let comparison=null;
let activeRequest=null;

function clearResponse(){
  if(activeRequest) activeRequest.abort();
  activeRequest=null;
  title.textContent='';
  output.textContent='';
  explainButton.disabled=false;
  explainButton.textContent='Explain this comparison';
}
function resetExplanation(){
  clearResponse();
  comparison=null;
  panel.hidden=true;
}
function enableExplanation(quantity,offers){
  comparison={quantity,offers};
  panel.hidden=false;
}
language.onchange=clearResponse;

function verdict(offers,urdu){
  const complete=offers.filter(o=>o.total);
  const best=complete[0].total.cents;
  const tied=complete.filter(o=>o.total.cents===best);
  const names=tied.map(o=>o.name).join(', ');
  const cost=money(best/100);
  const gap=money((complete[1].total.cents-best)/100);
  let text;
  if(tied.length>1) text=urdu?names+' ka total barabar hai: '+cost+'.':names+' tie at '+cost+'.';
  else text=urdu?names+' ka total '+cost+' hai, jo '+complete[1].name+' se '+gap+' kam hai.':names+' costs '+cost+', saving '+gap+' against '+complete[1].name+'.';
  const pending=offers.filter(o=>!o.total);
  if(pending.length){
    const fields=urdu?['pack ki tadaad','pack ki qeemat','delivery charge']:['pack size','pack price','delivery charge'];
    text+=urdu?' Yeh nateeja aarzi hai. Tasdeeq karein: ':' This result is provisional. Confirm ';
    text+=pending.map(o=>o.name+' ('+fields.filter((_,i)=>!Number.isFinite([o.units,o.price,o.fee][i])).join(', ')+')').join(', ')+'.';
  }
  return text;
}

explainButton.onclick=async ()=>{
  if(!comparison) return;
  clearResponse();
  const {offers,quantity}=comparison;
  const selected=language.value;
  const request=new AbortController();
  activeRequest=request;
  const timer=setTimeout(()=>request.abort(),115000);
  explainButton.disabled=true;
  title.textContent='Generating explanation…';
  const summary=verdict(offers,selected==='Roman Urdu');
  try{
    const response=await fetch('https://caspam-quote-explainer.vercel.app/api/explain',{
      method:'POST',headers:{'Content-Type':'application/json'},signal:request.signal,
      body:JSON.stringify({quantity,language:selected,offers:offers.map(o=>[o.units,o.price,o.fee,o.discount,o.extra])})});
    if(!response.ok) throw Error();
    const {explanation}=await response.json();
    if(typeof explanation!=='string'||!explanation.trim()) throw Error();
    const detail=explanation.replace(/\[A(\d+)\]/g,(_,i)=>{
      if(!offers[Number(i)-1]) throw Error();
      return offers[Number(i)-1].name;
    });
    if(activeRequest!==request) return;
    title.textContent='AI explanation';
    output.textContent=summary+' '+detail;
  }catch{
    if(activeRequest!==request) return;
    title.textContent='Calculation summary';
    output.textContent=summary+' '+(selected==='Roman Urdu'?'AI ki wazahat is waqt dastiyab nahi hai.':'The AI explanation is currently unavailable.');
    explainButton.textContent='Retry explanation';
  }finally{
    clearTimeout(timer);
    if(activeRequest===request){activeRequest=null;explainButton.disabled=false;}
  }
};
