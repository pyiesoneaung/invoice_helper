const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
let state=JSON.parse(localStorage.getItem('aih')||'{"invoices":[],"stock":{},"lang":"en"}');
let stream=null,editingRaw='',editingConf=null;
const save=()=>{localStorage.setItem('aih',JSON.stringify(state));render()};
const money=n=>'$'+(+n||0).toFixed(2),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
$$('nav button').forEach(b=>b.onclick=()=>{$$('nav button').forEach(x=>x.classList.toggle('active',x==b));$$('.tab').forEach(t=>t.classList.toggle('active',t.id=='tab-'+b.dataset.tab))});
$('#langBtn').onclick=()=>{state.lang=state.lang=='en'?'my':'en';save();
 $$('[data-en]').forEach(e=>e.textContent=e.dataset[state.lang]);$('#langBtn').textContent=state.lang=='en'?'မြန်မာ':'English'};
function itemRow(it={}){const d=document.createElement('div');d.className='itemrow';
 d.innerHTML=`<input placeholder="Item" value="${esc(it.name||'')}"><input type="number" step="any" placeholder="Qty" value="${it.qty??1}"><input type="number" step="0.01" placeholder="Price" value="${it.price??''}"><button type="button" class="btn red">×</button>`;
 d.querySelector('button').onclick=()=>d.remove();$('#items').append(d)}
$('#addItem').onclick=()=>itemRow();
function showForm(inv,raw='',conf=null){editingRaw=raw;editingConf=conf;const f=$('#editForm');f.hidden=false;
 f.vendor.value=inv.vendor||'';f.date.value=inv.date||new Date().toISOString().slice(0,10);f.number.value=inv.number||'';
 f.category.value=inv.category||'Groceries';f.tax.value=inv.tax??'';f.total.value=inv.total??'';
 $('#items').innerHTML='';(inv.items?.length?inv.items:[{}]).forEach(itemRow);
 $('#confBox').textContent=conf!=null?`OCR confidence: ${Math.round(conf)}% — fields in red / empty need checking.`:'Manual / demo entry — check all fields.';
 const dup=findDup(inv);$('#dupWarn').hidden=!dup;if(dup)$('#dupWarn').textContent=`⚠️ Possible duplicate of ${dup.vendor} ${dup.number||''} ${money(dup.total)}`;
 f.scrollIntoView({behavior:'smooth'})}
function findDup(inv){return state.invoices.find(i=>i.status!='rejected'&&inv.number&&i.number==inv.number&&i.vendor.toLowerCase()==(inv.vendor||'').toLowerCase())}
$('#editForm').onsubmit=e=>{e.preventDefault();const f=e.target;
 const items=$$('#items .itemrow').map(r=>{const[i,q,p]=r.querySelectorAll('input');return{name:i.value.trim(),qty:+q.value||0,price:+p.value||0}}).filter(i=>i.name);
 const inv={id:Date.now(),vendor:f.vendor.value.trim(),date:f.date.value,number:f.number.value.trim(),category:f.category.value,items,tax:+f.tax.value||0,total:+f.total.value||items.reduce((s,i)=>s+i.qty*i.price,0)+(+f.tax.value||0),status:'pending',raw:editingRaw,conf:editingConf};
 if(findDup(inv)&&!confirm('Possible duplicate. Save anyway?'))return;
 state.invoices.unshift(inv);f.hidden=true;save();alert('Saved to review queue ✓');document.querySelector('[data-tab=review]').click()};
$('#manualBtn').onclick=()=>showForm({});
$('#demoBtn').onclick=()=>{const d=[{vendor:'Elmhurst Wholesale (DEMO)',date:'2026-12-24',number:'DEMO-101',category:'Groceries',items:[{name:'Jasmine Rice 50lb',qty:4,price:45},{name:'Cooking Oil',qty:2,price:32.5}],tax:8.5,total:253.5},
 {vendor:'Queens Meat Co (DEMO)',date:'2026-12-23',number:'DEMO-102',category:'Meat & Seafood',items:[{name:'Chicken Breast',qty:3,price:70}],tax:0,total:210}];
 d.forEach(x=>{if(!findDup(x))state.invoices.unshift({id:Date.now()+Math.random(),...x,status:'pending',raw:'DEMO sample — not from your scan'})});save();alert('Demo invoices loaded (labeled DEMO)')};
/* OCR parsing */
function parseOCR(text){const lines=text.split(/\n/).map(s=>s.trim()).filter(Boolean);
 const num=s=>parseFloat(String(s).replace(/[^0-9.]/g,''));
 let date='';const dm=text.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)||text.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
 if(dm){date=dm[1].length==4?`${dm[1]}-${dm[2].padStart(2,'0')}-${dm[3].padStart(2,'0')}`:`${dm[3]}-${dm[1].padStart(2,'0')}-${dm[2].padStart(2,'0')}`}
 const invM=text.match(/(?:invoice|inv|bill|receipt)\s*(?:no\.?|#|number)?\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9\-\/]{2,})/i);
 let total='',tax='';const items=[];
 for(const line of lines){const low=line.toLowerCase(),amounts=[...line.matchAll(/\$?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})|\d+\.\d{2})/g)].map(m=>num(m[1]));
  if(/grand total|total due|amount due|^total\b/.test(low)&&amounts.length)total=amounts.at(-1);
  else if(/\btax\b/.test(low)&&amounts.length)tax=amounts.at(-1);
  else if(amounts.length&&!/subtotal|change|cash|balance/.test(low)){
   const qm=line.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*(?:x|@)\s*\$?(\d+(?:\.\d{1,2})?)/i);
   if(qm)items.push({name:qm[1].replace(/[^A-Za-z0-9 &\-]/g,'').trim(),qty:+qm[2],price:+qm[3]});
   else if(amounts.length>=2){const name=line.replace(/\$?[\d,]+\.\d{2}/g,'').replace(/\d+\s*$/,'').trim();
    if(name.length>2)items.push({name,qty:1,price:amounts.at(-1)})}}}
 const vendor=(lines.find(l=>l.length>2&&!/invoice|receipt|date|total|tax/i.test(l))||'').replace(/\s{2,}/g,' ');
 return{vendor,date,number:invM?invM[1]:'',items:items.slice(0,30),tax,total,category:'Groceries'}}
async function runOCR(blob){$('#ocrStatus').textContent='Reading photo… OCR on phone, first time may take ~30s.';
 $('#preview').src=URL.createObjectURL(blob);$('#preview').hidden=false;
 try{if(!window.Tesseract)throw new Error('OCR library did not load — check internet, retake or manual entry.');
  const{data}=await Tesseract.recognize(blob,'eng',{logger:m=>{if(m.status=='recognizing text')$('#ocrStatus').textContent=`Reading… ${Math.round(m.progress*100)}%`}});
  $('#rawText').textContent=data.text||'(no text found)';
  if(!data.text||data.text.trim().length<10){$('#ocrStatus').textContent='⚠️ Could not read this photo. Retake: flat, good light, fill frame, no glare — or manual entry.';return}
  $('#ocrStatus').textContent='✓ Read done — check every field below before saving.';
  showForm(parseOCR(data.text),data.text,data.confidence);
 }catch(e){$('#ocrStatus').textContent='⚠️ OCR failed: '+e.message+' Retake or use manual entry — no data invented.'}}
function handleFile(file){if(!file)return;if(file.type=='application/pdf'){$('#ocrStatus').textContent='PDF saved not auto-read in POC — scan/photo JPG/PNG for OCR, or manual entry.';showForm({});return}runOCR(file)}
$('#camInput').onchange=e=>handleFile(e.target.files[0]);$('#fileInput').onchange=e=>handleFile(e.target.files[0]);
$('#liveBtn').onclick=async()=>{try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});
 $('#video').srcObject=stream;$('#liveBox').hidden=false}catch(e){alert('Camera blocked — use Scan / Take Photo button instead.')}};
$('#stopBtn').onclick=()=>{stream?.getTracks().forEach(t=>t.stop());$('#liveBox').hidden=true};
$('#snapBtn').onclick=()=>{const v=$('#video'),c=$('#canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);
 $('#stopBtn').click();c.toBlob(b=>runOCR(b),'image/jpeg',.92)};
/* render */
function invCard(i,actions){return `<div class="inv"><b>${esc(i.vendor)}</b> <span class="badge ${i.status}">${i.status}</span><br>
 <span class="muted">${esc(i.date)} · ${esc(i.number)} · ${esc(i.category)}</span><br>
 ${i.items.map(x=>`${esc(x.name)} ×${x.qty} @ ${money(x.price)}`).join('<br>')}<br>Tax ${money(i.tax)} · <b>Total ${money(i.total)}</b>
 ${actions?`<br><button class="btn" onclick="approve(${i.id})">✓ Approve</button><button class="btn red" onclick="rejectInv(${i.id})">Reject</button>`:''}
 ${i.raw?`<details><summary>Raw text</summary><pre>${esc(i.raw)}</pre></details>`:''}</div>`}
window.approve=id=>{const i=state.invoices.find(x=>x.id==id);i.status='approved';
 i.items.forEach(x=>{const k=x.name;state.stock[k]=state.stock[k]||{qty:0,low:5};state.stock[k].qty+=x.qty});save()};
window.rejectInv=id=>{state.invoices.find(x=>x.id==id).status='rejected';save()};
window.setLow=(name,val)=>{state.stock[name].low=+val||0;save()};
function render(){const pend=state.invoices.filter(i=>i.status=='pending');
 $('#badge').textContent=pend.length||'';
 $('#reviewList').innerHTML=pend.map(i=>invCard(i,true)).join('')||'<p class="muted">Queue empty. Scan an invoice.</p>';
 const q=($('#search').value||'').toLowerCase();
 $('#invoiceList').innerHTML=state.invoices.filter(i=>(i.vendor+i.number).toLowerCase().includes(q)).map(i=>invCard(i,false)).join('')||'<p class="muted">No invoices yet.</p>';
 const stock=Object.entries(state.stock);
 $('#stockList').innerHTML=stock.length?`<table><tr><th>Item</th><th>Qty</th><th>Low alert ≤</th><th></th></tr>${stock.map(([n,s])=>`<tr><td>${esc(n)}</td><td>${s.qty}</td><td><input type="number" value="${s.low}" style="width:70px" onchange="setLow('${esc(n).replace(/'/g,"\\'")}',this.value)"></td><td>${s.qty<=s.low?'<span class="badge low">LOW</span>':''}</td></tr>`).join('')}</table>`:'<p class="muted">Approve invoices to build inventory.</p>';
 const ap=state.invoices.filter(i=>i.status=='approved'),sum=a=>a.reduce((s,i)=>s+i.total,0);
 const by=k=>Object.entries(ap.reduce((m,i)=>((m[i[k]]=(m[i[k]]||0)+i.total),m),{}));
 $('#dash').innerHTML=`<div class="card"><h3>Approved total ${money(sum(ap))}</h3><p>${ap.length} approved · ${pend.length} pending</p>
 <h4>By vendor</h4>${by('vendor').map(([k,v])=>`${esc(k)}: <b>${money(v)}</b><br>`).join('')||'—'}
 <h4>By category</h4>${by('category').map(([k,v])=>`${esc(k)}: <b>${money(v)}</b><br>`).join('')||'—'}</div>`}
$('#search').oninput=render;
$('#csvBtn').onclick=()=>{const ap=state.invoices.filter(i=>i.status=='approved');
 if(!ap.length)return alert('No approved invoices to export.');
 const rows=[['Vendor','Bill Date','Due Date','Bill No','Category','Description','Amount','Tax','Total']];
 ap.forEach(i=>{const due=new Date(i.date);due.setDate(due.getDate()+30);
  rows.push([i.vendor,i.date,due.toISOString().slice(0,10),i.number,i.category,i.items.map(x=>`${x.name} x${x.qty}`).join('; '),(i.total-i.tax).toFixed(2),i.tax.toFixed(2),i.total.toFixed(2)])});
 const csv=rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='quickbooks-bills.csv';a.click()};
render();
