const quoteFields = {
  name:['Supplier name','supplier|vendor|company|supplier name|vendor name'],product:['Product','product|item|description|product name'],
  quantity:['Quoted quantity','quantity|qty|quoted quantity'],units:['Units per pack','units per pack|pack size|units / pack|units/pack'],
  price:['Price per pack · PKR','pack price|price per pack|pkr / pack|pkr/pack'],unitPrice:['Unit price · PKR','unit price|price per unit|unit rate'],
  stock:['Available stock · units','stock|available stock'],minimum:['Minimum order · packs','minimum packs|minimum order packs'],
  discount:['Discount · %','discount|discount %'],tax:['Tax · %','tax|tax %|gst'],fee:['Delivery charge · PKR','delivery charge|freight|shipping|delivery charges'],
  extra:['Additional fees · PKR','other fees|additional expenses|additional fees'],days:['Delivery time · days','delivery days|delivery time'],
  payment:['Payment terms','payment terms|payment'],validity:['Validity','validity|valid until|quotation validity'],warrantyInfo:['Warranty','warranty|warranty information']
};
const readerNumbers=new Set(['quantity','units','price','unitPrice','stock','minimum','discount','tax','fee','extra','days']);
const requiredQuote=['name','product','units','price','fee','extra','tax','discount'];
const libPromises=new Map();
function scriptLib(key,url){
  if(!libPromises.has(key))libPromises.set(key,new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src=url;s.crossOrigin='anonymous';s.onload=resolve;
    s.onerror=()=>{libPromises.delete(key);reject(Error('Document library could not load. Check the connection or enter the quote manually.'));};document.head.append(s);
  }));return libPromises.get(key);
}
function csvRows(text){
  const rows=[];let row=[],value='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){if(quoted&&text[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}
    else if(!quoted&&(c===','||c==='\n')){row.push(value.trim());value='';if(c==='\n'){rows.push(row);row=[];}}
    else if(c!=='\r')value+=c;
  }
  if(quoted)throw Error('CSV contains an unclosed quoted cell.');
  row.push(value.trim());rows.push(row);return rows.filter(r=>r.some(Boolean));
}
function keyFor(label){
  const value=String(label).trim().toLowerCase().replace(/[_-]/g,' ').replace(/\s*\(pkr\)|\s*· pkr/g,'');
  return Object.entries(quoteFields).find(([,f])=>f[1].split('|').includes(value))?.[0];
}
function parseRows(rows){
  if(!rows.length)return [];
  const keys=rows[0].map(keyFor);
  if(keys.filter(Boolean).length>=2) return rows.slice(1).map(row=>Object.fromEntries(keys.flatMap((k,i)=>k&&row[i]!=null?[[k,String(row[i])]]:[])));
  return [Object.fromEntries(rows.filter(r=>keyFor(r[0])&&r[1]!=null).map(r=>[keyFor(r[0]),String(r[1])]))];
}
function parseLabels(text){
  const data={};
  for(const line of text.split(/[\n;]/)){
    const match=line.trim().match(/^(.{1,42}?)\s*[:=]\s*(.+)$/);
    if(match&&keyFor(match[1]))data[keyFor(match[1])]=match[2].trim();
  }return data;
}
function normalized(key,raw){
  if(!readerNumbers.has(key))return String(raw??'').trim();
  let text=String(raw??'').trim();
  if(/^(free|nil|none|no charge)$/i.test(text)&&['fee','discount','extra','tax'].includes(key))return '0';
  if(['tax','discount'].includes(key)&&/pkr|rs\.?/i.test(text))return '';
  if(!['tax','discount'].includes(key)&&text.includes('%'))return '';
  text=text.replace(/^(?:PKR|Rs\.?)\s*/i,'').replaceAll(',','').replace(/\s*(%|days?|units?|packs?)$/i,'');
  if(!/^\d+(?:\.\d+)?$/.test(text)||!Number.isFinite(+text))return '';
  if(['units','quantity','stock','days','minimum'].includes(key)&&!Number.isSafeInteger(+text))return '';
  if(['units','quantity','price','unitPrice','minimum'].includes(key)&&+text===0)return '';
  if(['discount','tax'].includes(key)&&+text>100)return '';
  return text;
}
async function ocrImage(source){
  await scriptLib('ocr','https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
  const worker=await Tesseract.createWorker('eng',1,{workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1',langPath:'https://tessdata.projectnaptha.com/4.0.0'});
  try{return (await worker.recognize(source)).data.text;}finally{await worker.terminate();}
}
async function readDocument(file){
  if(!file.size||file.size>12*1024*1024)throw Error('Choose a non-empty document under 12 MB.');
  const ext=file.name.split('.').pop().toLowerCase();
  if(ext==='csv'){const text=await file.text();return {rows:parseRows(csvRows(text.replace(/^\uFEFF/,''))),text};}
  if(['xls','xlsx'].includes(ext)){
    await scriptLib('xlsx','https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js');
    const book=XLSX.read(await file.arrayBuffer(),{type:'array',sheetRows:202});
    const rows=[],lines=[];
    for(const sheet of book.SheetNames.slice(0,10)){
      const data=XLSX.utils.sheet_to_json(book.Sheets[sheet],{header:1,raw:false,blankrows:false});
      rows.push(...parseRows(data));lines.push(...data.map(r=>r.join(' | ')));
    }return {rows,text:lines.join('\n')};
  }
  if(['jpg','jpeg','png'].includes(ext)){
    const img=await createImageBitmap(file);try{if(img.width*img.height>20000000)throw Error('Image exceeds 20 megapixels.');}finally{img.close();}
    const text=await ocrImage(file);return {rows:[parseLabels(text)],text};
  }
  if(ext!=='pdf')throw Error('Unsupported document type.');
  const pdfjs=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
  const doc=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:true}).promise;
  let text='';
  try{
    if(doc.numPages>12)throw Error('Upload up to 12 PDF pages per file.');
    for(let n=1;n<=doc.numPages;n++){
      const p=await doc.getPage(n),content=await p.getTextContent();
      let page=content.items.map(i=>i.str+(i.hasEOL?'\n':' ')).join('');
      if(page.trim().length<12){
        const base=p.getViewport({scale:1}),view=p.getViewport({scale:Math.min(2,2000/Math.max(base.width,base.height))});
        const canvas=elem('canvas');canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);
        await p.render({canvasContext:canvas.getContext('2d'),viewport:view}).promise;page=await ocrImage(canvas);
      }text+=page+'\n';
    }
  }finally{await doc.destroy();}
  return {rows:[parseLabels(text)],text};
}
function addPreview(filename,raw,source,aiKeys=[]){
  const panel=elem('details',null,'review');panel.open=true;
  const grid=elem('div',null,'controlGrid');panel.append(elem('summary',filename),grid);
  for(const [key,[label]] of Object.entries(quoteFields)){
    const input=elem('input');input.dataset.key=key;input.value=normalized(key,raw[key]);input.placeholder='Unconfirmed';
    if(readerNumbers.has(key)){input.type='number';input.min='0';input.step='any';}
    const wrap=labeled(label+(aiKeys.includes(key)?' · verify AI reading':''),input);grid.append(wrap);
  }
  const warning=elem('p');const get=k=>panel.querySelector('[data-key="'+k+'"]').value;
  function check(){
    const missing=[];
    for(const input of grid.querySelectorAll('input')){
      const k=input.dataset.key,invalid=!normalized(k,input.value)&&(requiredQuote.includes(k)||input.value!=='');
      input.classList.toggle('uncertain',invalid||aiKeys.includes(k));if(invalid)missing.push(quoteFields[k][0]);
    }
    const mismatch=+get('unitPrice')>0 && +get('units')>0 && +get('price')>0 && Math.abs(+get('price')/+get('units')-get('unitPrice'))>.011;
    panel.dataset.mismatch=mismatch?'1':'';
    warning.textContent=(missing.length?'Review: '+missing.join(', ')+'. ':'')+(mismatch?'Unit rate conflicts with pack price. Correct either figure.':'');
  }
  grid.oninput=check;
  const evidence=elem('details');evidence.append(elem('summary','Read source text'),elem('pre',source));
  const confirmed=elem('input');confirmed.type='checkbox';confirmed.className='verified';
  panel.append(warning,evidence,labeled(' I verified this quote and its units against the source',confirmed));
  grid.addEventListener('input',()=>{confirmed.checked=false;});el('previews').append(panel);check();
}
window.addEventListener('DOMContentLoaded',()=>{
  el('readFiles').onclick=async()=>{
    const files=[...el('documents').files];if(!files.length||files.length>10){el('readStatus').textContent='Choose 1–10 quotation files.';return;}
    const useAI=el('readAI').checked,notes=[];el('readFiles').disabled=true;el('previews').replaceChildren();el('applyReader').hidden=true;
    try{
      for(const file of files){
        el('readStatus').textContent='Reading '+file.name+'…';
        try{
          const {rows,text}=await readDocument(file);
          if(!text.trim())throw Error('No readable text. Try a clearer scan.');
          let aiKeys=[];
          if(useAI&&rows.length===1){
            try{
              const response=await fetch('https://caspam-quote-explainer.vercel.app/api/extract',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:text.slice(0,1800)}),signal:AbortSignal.timeout(115000)});
              if(!response.ok)throw Error();
              const result=await response.json();aiKeys=Object.keys(result.fields).filter(k=>!(k in rows[0]));rows[0]={...result.fields,...rows[0]};notes.push('AI-assisted preview.');
            }catch{notes.push('AI unavailable. Showing local extraction for review.');}
          }
          if(rows.length>100)throw Error('Split this document into batches of 100 quotes.');
          for(const row of rows.length?rows:[{}])addPreview(file.name,row,text.slice(0,10000),aiKeys);
        }catch(e){notes.push(file.name+' · '+e.message);}
      }
    }finally{el('readFiles').disabled=false;el('applyReader').hidden=!el('previews').children.length;el('readStatus').textContent=notes.join(' ')+' Review highlighted fields before applying.';}
  };
  el('applyReader').onclick=()=>{
    const panels=[...el('previews').children],rows=[];
    for(const p of panels){
      if(!p.querySelector('.verified').checked||p.dataset.mismatch){el('readStatus').textContent='Verify each preview and resolve conflicting prices.';return;}
      const row=Object.fromEntries([...p.querySelectorAll('[data-key]')].map(i=>[i.dataset.key,normalized(i.dataset.key,i.value)]));
      if(!row.name||!row.product){el('readStatus').textContent='Supply a supplier and product name for each quote.';return;}
      if(!row.price&&row.units&&row.unitPrice)row.price=(+row.units*+row.unitPrice).toFixed(2);
      rows.push(row);
    }
    const product=rows[0].product;
    if(rows.some(r=>r.product.toLowerCase()!==product.toLowerCase())||(el('item').value.trim()&&el('item').value.trim().toLowerCase()!==product.toLowerCase())){el('readStatus').textContent='Compare one product at a time. Clear the current form or align the verified product names.';return;}
    for(const card of [...cards.children])if(![...card.querySelectorAll('input')].some(i=>i.value))card.remove();
    el('item').value=product;
    if(!el('qty').value&&rows[0].quantity&&rows.every(r=>r.quantity===rows[0].quantity))el('qty').value=rows[0].quantity;
    rows.forEach(r=>{
      const months=r.warrantyInfo.match(/^(\d+)\s*months?$/i);
      const credit=r.payment.match(/^(?:net\s*)?(\d+)\s*(?:days?)?$/i);
      addCard(r.name,{...r,quotedQty:r.quantity,sourceUnit:r.unitPrice,warranty:months?.[1],credit:credit?.[1],imported:true});
    });
    stale();el('previews').replaceChildren();el('applyReader').hidden=true;el('documents').value='';
    el('readStatus').textContent='Quotes applied. Confirm demand and any outstanding charges before comparing.';el('form').scrollIntoView();
  };
});
