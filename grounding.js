// Accept a model value only when its source also identifies the corresponding field.
const evidenceLabels={
  quantity:'(?:quoted quantity|quantity requested|quantity|qty|order of)',
  units:'(?:units per pack|pack size|pack of|boxes of|packs of)',
  price:'(?:price per pack|pack price)', unitPrice:'(?:price per unit|unit price|unit rate)',
  stock:'(?:available stock|available quantity|stock)',minimum:'(?:minimum order|min(?:imum)? packs|MOQ)',
  discount:'(?:discount|rebate)',tax:'(?:tax|GST|VAT)',fee:'(?:delivery charge[s]?|delivery fee|freight|shipping|delivery)',
  extra:'(?:additional (?:costs|expenses|charges|fees)|other fees)',days:'(?:lead time|delivery time|delivery in|delivery days)',
  payment:'(?:payment terms|payment|payable|terms)',validity:'(?:valid until|validity|valid for|expires)',warrantyInfo:'(?:warranty|guarantee)'
};
function evidenceFields(text,fields){
  const result={};
  for(const [key,raw] of Object.entries(fields)){
    if(typeof raw!=='string')continue;
    const value=raw.trim();if(!value||value.length>160||!text.toLowerCase().includes(value.toLowerCase()))continue;
    if(key==='name'||key==='product'){
      if(/[a-z\u0600-\u06ff]/i.test(value)&&!/^pkr\s*\d/i.test(value))result[key]=value;
      continue;
    }
    const label=evidenceLabels[key];if(!label)continue;
    const literal=value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const currency='(?:PKR\\s*|Rs\\.?\\s*)?';
    const after=new RegExp('\\b'+label+'\\s*(?::|=|of|is|at)?\\s*'+currency+literal+'(?!\\d|\\.\\d)','i');
    const afterValue={price:'per pack',unitPrice:'per unit',units:'units per pack',discount:'%?\\s*(?:discount|off)',tax:'%?\\s*(?:tax|GST|VAT)',fee:'(?:delivery|freight|shipping)',days:'days? (?:delivery|lead time)'};
    const before=afterValue[key]&&new RegExp('(?:^|[^\\d.])'+literal+'\\s*'+afterValue[key]+'\\b','i');
    if(after.test(text)||before?.test(text))result[key]=value;
  }
  return result;
}
module.exports=evidenceFields;
