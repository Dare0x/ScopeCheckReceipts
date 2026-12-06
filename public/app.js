const icon=name=>{const paths={check:'<path d="m4 10 4 4 8-8"/>',manual:'<circle cx="10" cy="10" r="7"/><path d="M10 6v4l3 2"/>',change:'<path d="M3 6h14M3 14h14M13 3l4 3-4 3M7 11l-4 3 4 3"/>',alert:'<path d="m10 3 8 14H2zM10 7v4M10 13v1"/>',close:'<path d="m5 5 10 10M15 5 5 15"/>'};return '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]??paths.manual)+'</svg>';};
const $=selector=>document.querySelector(selector);
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const short=sha=>sha?`${sha.slice(0,8)}…${sha.slice(-6)}`:'Not recorded';
const date=value=>new Date(value).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
const safeLink=url=>{try{const parsed=new URL(url);return parsed.protocol==='https:'?esc(parsed.href):null;}catch{return null;}};
let state,view=location.hash.slice(1)||'review',busy=false,editorMode='load',editing=[];
function notice(message,error=false){const node=$('#notice');node.hidden=!message;node.classList.toggle('error',error);node.textContent=message;}
async function api(path,data){
  const response=await fetch(path,{credentials:'same-origin',headers:{'Content-Type':'application/json','X-ScopeCheck-Request':'1'},...(data?{method:'POST',body:JSON.stringify(data)}:{})});
  const result=await response.json();
  if(!response.ok){const error=new Error(result.error??'The request failed.');error.status=response.status;throw error;}
  return result;
}
function setBusy(value){busy=value;$('#app').setAttribute('aria-busy',String(value));document.querySelectorAll('button').forEach(button=>button.disabled=value);if(!value)document.querySelectorAll('.evidence-footer [data-action="inspect"]').forEach(button=>button.textContent='Refresh evidence');}
async function action(name,extra={}){
  if(busy)return false;
  setBusy(true);notice('');
  try{
    state=await api('/api/action',{action:name,version:state.version,...extra});
    render();return true;
  }catch(error){notice(error.message,true);if(error.status===409){try{state=await api('/api/state');render();}catch{}}return false;}
  finally{setBusy(false);}
}
const statusInfo=()=>state.status==='approved'?{title:'This delivery is approved',detail:'The evidence matches your latest approval receipt.',symbol:icon('check'),tone:'pass',label:'Approved'}:state.status==='needs-review'?{title:'Something changed after approval',detail:'Your original receipt is preserved. Review the difference before approving again.',symbol:icon('change'),tone:'changed',label:'Needs review'}:{title:'Ready for your review',detail:'Check the evidence, confirm the handoff, then record your decision.',symbol:icon('manual'),tone:'',label:'Awaiting review'};
function exampleBanner(){return state.mode==='example'?`<div class="example-bar"><div><strong>Sample delivery</strong>Fictional evidence. Record an approval, then see what happens when the delivery changes.</div><button class="text-button" data-action="open-import">Use a real release</button></div>`:'';}
function deliveryPanel(){const info=statusInfo();return `<section class="panel" aria-label="Delivery status"><div class="panel-header"><div><div class="delivery-title">${esc(state.title)}</div><div class="delivery-subtitle">${esc(state.current.release.repo)} <span aria-hidden="true">·</span> ${esc(state.current.release.tag)}</div></div><span class="badge ${info.tone||'pending'}">${info.label}</span></div><div class="panel-body"><div class="status-heading"><span class="state-symbol ${info.tone}" aria-hidden="true">${info.symbol}</span><div><h2>${info.title}</h2><p>${info.detail}</p></div></div><div class="delivery-meta"><div><div class="meta-label">Delivered commit</div><div class="meta-value mono">${esc(short(state.current.release.sha))}</div></div><div><div class="meta-label">Evidence checked</div><div class="meta-value">${esc(date(state.observedAt))}</div></div><div><div class="meta-label">Approval history</div><div class="meta-value">${state.receipts.length} ${state.receipts.length===1?'receipt':'receipts'}</div></div></div>${state.status==='needs-review'?`<div class="button-row"><a class="button" href="#changes">Inspect ${state.changes.length} ${state.changes.length===1?'change':'changes'}</a></div>`:''}</div></section>`;}
function checksPanel(){return `<section class="panel" aria-labelledby="evidence-heading"><div class="panel-header"><div><h3 id="evidence-heading">Acceptance criteria</h3><div class="delivery-subtitle">${state.current.checks.filter(c=>c.status==='pass').length} verified · ${state.current.checks.filter(c=>c.status==='manual').length} manual review</div></div><button class="text-button" data-action="open-scope">Edit criteria</button></div><ul class="check-list">${state.current.checks.map(c=>`<li class="check-item"><div class="check-row"><span class="check-icon ${esc(c.status)}" aria-hidden="true">${icon(c.status==='pass'?'check':c.status==='manual'?'manual':'alert')}</span><div class="check-content"><div class="check-label">${esc(c.label)}</div><div class="check-detail">${esc(c.detail)}${safeLink(c.url)?` · <a href="${safeLink(c.url)}" target="_blank" rel="noopener noreferrer">View evidence</a>`:''}</div>${c.status==='manual'?`<label class="manual-confirm"><input type="checkbox" name="manual" value="${esc(c.id)}">I reviewed this requirement and it meets the agreed scope.</label>`:''}</div><span class="badge ${c.status==='pass'?'pass':c.status==='manual'?'manual':'fail'}">${c.status==='pass'?'Verified':c.status==='manual'?'Manual check':c.status==='fail'?'Failed':'Unavailable'}</span></div></li>`).join('')}</ul><div class="evidence-footer"><span>${state.evidenceCurrent?'Checks are current for this scope':'Scope changed · checks need refreshing'}</span><button class="text-button" data-action="inspect">${busy?'Checking…':'Refresh evidence'}</button></div></section>`;}
function receiptPanel(){const latest=state.receipts.find(r=>r.id===state.activeReceipt),current=state.status==='approved';return `<section class="receipt-card" aria-label="Approval receipt"><div class="receipt-reference">${latest?`Receipt ${String(state.receipts.indexOf(latest)+1).padStart(3,'0')}`:'Not yet approved'}</div><h2>${current?'Approved receipt':latest?'Approval needs review':'Approval receipt'}</h2><p class="receipt-intro">${current?'The approved scope and release evidence are saved together.':latest?'This receipt records the earlier delivery. The changed delivery needs a new review.':'Record the exact delivery you reviewed, with its scope, commit and evidence.'}</p><div class="receipt-rule"></div>${latest?`<div class="receipt-row"><span>Reviewer label</span><span>${esc(latest.reviewer)}</span></div><div class="receipt-row"><span>Recorded</span><span>${esc(date(latest.at))}</span></div><div class="receipt-row"><span>Commit</span><span class="mono">${esc(short(latest.snapshot.release.sha))}</span></div><div class="receipt-row"><span>Receipt check</span><span>Server signature verified</span></div>`:`<div class="receipt-row"><span>Release</span><span>${esc(state.current.release.tag)}</span></div><div class="receipt-row"><span>Scope</span><span>${state.criteria.length} requirements</span></div>`}${!current?`<label for="reviewer-name">Reviewer label</label><input id="reviewer-name" maxlength="80" placeholder="Your name or team" value="${esc(latest?.reviewer??'')}"><button class="button" data-action="approve">${latest?'Approve this revision':'Approve this delivery'}</button><p class="receipt-footnote">Confirm the manual requirements first. This label is not identity verification or a legal signature.</p>`:`<button class="button" data-action="export-latest">Export receipt</button><p class="receipt-footnote">A fingerprint identifies this delivery. A server signature checks the stored record; the reviewer label is self-reported.</p>`}</section>`;}
function helperPanel(){return state.mode==='example'?`<section class="helper-panel"><h3>Test a late change</h3><p>What if a new build arrives under the same release tag after you approved it?</p><button class="button" data-action="example-change">Introduce a late change</button><p class="subtle-note">Example only. No repository is modified.</p></section>`:`<section class="helper-panel"><h3>Check this delivery again</h3><p>A tag can point to a different commit. Refresh evidence to compare it with what you approved.</p><button class="button" data-action="inspect">Check for changes</button></section>`;}
function review(){return `${exampleBanner()}<div class="review-grid"><div class="review-stack">${deliveryPanel()}${checksPanel()}</div><aside class="review-aside">${receiptPanel()}${helperPanel()}<p class="subtle-note">This workspace is private to this browser for seven days. Export receipts you want to keep. Use public project details only.</p></aside></div>`;}
function changes(){return `${exampleBanner()}<div class="section-heading"><div><h2>What changed?</h2><p>${state.activeReceipt?'Compared with your latest approved delivery.':'Record an approval to establish a comparison.'}</p></div><a class="button" href="#review">Back to review</a></div>${state.changes.length?`<div class="diff-list">${state.changes.map(c=>`<section class="diff-item"><h3>${esc(c.label)}</h3><div class="diff-columns"><div class="diff-value"><div class="diff-label">Approved</div><p>${esc(c.before)}</p></div><div class="diff-value"><div class="diff-label">Current delivery</div><p>${esc(c.after)}</p></div></div></section>`).join('')}</div><div class="button-row"><a class="button primary" href="#review">Review this revision</a></div>`:`<div class="empty-state"><div class="empty-symbol" aria-hidden="true">${state.activeReceipt?'=':'±'}</div><h2>${state.activeReceipt?'No delivery changes detected':'Every comparison starts with an approval.'}</h2><p>${state.activeReceipt?'The current evidence matches the receipt. New criteria or changed release evidence will appear here.':'Review the scope and record your decision first. You can then see exactly what changes.'}</p><a class="button" href="#review">Open delivery review</a></div>`}`;}
function receipts(){return `<div class="section-heading"><div><h2>Receipt history</h2><p>Each approval keeps its own scope and evidence. Later changes do not rewrite it.</p></div><a class="button" href="#review">Open review</a></div>${state.receipts.length?`<div class="history-list">${state.receipts.map((r,index)=>`<article class="history-item"><div class="history-top"><div><h3>Receipt ${String(index+1).padStart(3,'0')} · ${esc(r.snapshot.title)}</h3><p>${esc(date(r.at))} · Reviewer label: ${esc(r.reviewer)}</p></div><span class="badge ${r.id===state.activeReceipt&&state.status==='approved'?'pass':'pending'}">${r.id===state.activeReceipt&&state.status==='approved'?'Current approval':'Historical approval'}</span></div><div class="history-metadata"><div><div class="meta-label">Reviewed release</div><div class="meta-value">${esc(r.snapshot.release.tag)}</div></div><div><div class="meta-label">Exact commit</div><div class="mono">${esc(r.snapshot.release.sha)}</div></div><div><div class="meta-label">Scope fingerprint</div><div class="mono">${esc(r.fingerprint)}</div></div><div><div class="meta-label">Reviewed scope</div><div class="meta-value">${r.snapshot.criteria.length} requirements</div></div></div><details class="subtle-note"><summary>Inspect recorded criteria</summary><ul>${r.snapshot.criteria.map(c=>`<li>${esc(c.description)}</li>`).join('')}</ul></details><div class="history-foot"><span>Stored record signature verified · Self-reported reviewer label</span><button class="text-button" data-action="export" data-index="${index}">Export JSON receipt</button></div></article>`).reverse().join('')}</div>`:`<div class="empty-state"><div class="empty-symbol" aria-hidden="true">▧</div><h2>A review worth keeping.</h2><p>Your first approved delivery will appear here, with its exact commit, criteria and evidence.</p><a class="button primary" href="#review">Review a delivery</a></div>`}`;}
function render(){
  if(!state)return;
  if(!['review','changes','receipts'].includes(view))view='review';
  document.querySelectorAll('[data-nav]').forEach(a=>{a.classList.toggle('active',a.dataset.nav===view);if(a.dataset.nav===view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  $('#page-label').textContent={review:'Delivery review',changes:'Changes since approval',receipts:'Receipt history'}[view];$('#page-description').textContent={review:'Check the release against the agreed scope.',changes:'Compare the delivery with its recorded approval.',receipts:'The scope and evidence behind each decision.'}[view];
  $('#change-count').hidden=!state.changes.length;$('#change-count').textContent=state.changes.length;
  $('#storage-label').textContent=state.storage==='Netlify Database'?'Saved to Netlify Database':'Local preview · saved on this device';
  $('#app').innerHTML={review,changes,receipts}[view]();
  $('#app').setAttribute('aria-busy',String(busy));
}
function captureRows(){editing=[...document.querySelectorAll('.criterion-row')].map(row=>({id:row.dataset.id,description:row.querySelector('[data-input="description"]').value,kind:row.querySelector('select').value,value:row.querySelector('[data-input="value"]').value}));}
function renderRows(){
  $('#criterion-editor').innerHTML=editing.map(c=>`<div class="criterion-row" data-id="${esc(c.id)}"><div class="criterion-main"><label>Requirement<input required maxlength="240" data-input="description" value="${esc(c.description)}" placeholder="What does the client expect?"></label><button type="button" class="icon-button" data-action="remove-criterion" data-id="${esc(c.id)}" aria-label="Remove criterion">${icon('close')}</button></div><div class="criterion-options"><label>Evidence type<select data-input="kind">${[['release','Published release'],['asset','Exact release asset'],['ci','GitHub Actions check'],['manual','Manual review']].map(([v,t])=>`<option value="${v}" ${c.kind===v?'selected':''}>${t}</option>`).join('')}</select></label><label ${['asset','ci'].includes(c.kind)?'':'hidden'}>Exact ${c.kind==='ci'?'check':'file'} name<input maxlength="200" data-input="value" value="${esc(c.value)}" placeholder="${c.kind==='ci'?'e.g. build-and-test':'e.g. handoff.zip'}" ${['asset','ci'].includes(c.kind)?'required':''}></label></div></div>`).join('');
}
function editor(mode){
  editorMode=mode;$('#editor-error').hidden=true;
  $('#editor-title').textContent=mode==='scope'?'Edit the agreed scope':'Review a GitHub release';
  $('#editor-intro').textContent=mode==='scope'?'Changes are compared with the approved scope. Run evidence checks again after saving.':'Use a public release. Private repositories and credentials are not supported.';
  $('#intake-fields').hidden=mode==='scope';
  $('#delivery-name').required=mode!=='scope';$('#release-url').required=mode!=='scope';
  $('#delivery-name').value=mode==='load'?'':state.title;$('#release-url').value=mode==='load'?'':state.releaseUrl;
  editing=mode==='scope'?structuredClone(state.criteria):[{id:crypto.randomUUID(),description:'Publish a versioned release',kind:'release',value:''},{id:crypto.randomUUID(),description:'The handoff meets the agreed acceptance criteria',kind:'manual',value:''}];
  $('#editor-submit').textContent=mode==='scope'?'Save updated criteria':'Check this release';
  renderRows();$('#editor-dialog').showModal();
}
function exportReceipt(index){
  const receipt=state.receipts[index];if(!receipt)return;
  const file={format:'scopecheck-receipt-v1',...receipt,verificationNote:'The fingerprint can be recomputed from the snapshot. Signature verification requires the originating workspace server key. Reviewer labels are self-reported; this is not an identity certificate or legal signature.'};
  const url=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=`scopecheck-receipt-${String(index+1).padStart(3,'0')}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-action]');if(!button||busy||!state)return;
  const name=button.dataset.action;
  if(name==='open-import')return editor('load');
  if(name==='open-scope')return editor('scope');
  if(name==='close-editor')return $('#editor-dialog').close();
  if(name==='add-criterion'){captureRows();if(editing.length>=20)return;editing.push({id:crypto.randomUUID(),description:'',kind:'manual',value:''});renderRows();return;}
  if(name==='remove-criterion'){captureRows();editing=editing.filter(c=>c.id!==button.dataset.id);renderRows();return;}
  if(name==='export-latest')return exportReceipt(state.receipts.findIndex(r=>r.id===state.activeReceipt));
  if(name==='export')return exportReceipt(Number(button.dataset.index));
  if(name==='approve'){
    const reviewer=$('#reviewer-name')?.value;
    const acknowledgedManual=[...document.querySelectorAll('input[name="manual"]:checked')].map(c=>c.value);
    if(await action('approve',{reviewer,expectedFingerprint:state.fingerprint,acknowledgedManual}))notice('Approval recorded. The reviewed scope and exact delivery are now saved together.');
    return;
  }
  if(name==='example-change'){
    if(await action(name)){location.hash='changes';notice('Example changed: the same tag now points to a different commit and package. Your original receipt was preserved.');}
    return;
  }
  if(name==='inspect'){if(await action(name))notice('Evidence refreshed. Compared with your latest approval receipt.');}
});
$('#criterion-editor').addEventListener('change',event=>{if(event.target.matches('select')){captureRows();renderRows();}});
$('#editor-form').addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;
  captureRows();
  const payload={criteria:editing,...(editorMode==='load'?{title:$('#delivery-name').value,releaseUrl:$('#release-url').value}:{})};
  const ok=await action(editorMode,payload);
  if(ok){$('#editor-dialog').close();view='review';location.hash='review';render();notice(editorMode==='scope'?'Scope updated. Refresh the evidence before approving this revision.':'Public release loaded. Review the evidence and any manual requirements.');}
  else{$('#editor-error').textContent=$('#notice').textContent;$('#editor-error').hidden=false;}
});
window.addEventListener('hashchange',()=>{view=location.hash.slice(1)||'review';render();});
async function start(){
  setBusy(true);
  try{try{state=await api('/api/state');}catch(error){if(error.status!==401)throw error;state=await api('/api/workspace',{});}render();}
  catch(error){$('#app').innerHTML='<div class="empty-state"><h2>We couldn’t open your workspace.</h2><p>Reload the page to try again. Your existing receipts are not overwritten.</p></div>';notice(error.message,true);}
  finally{setBusy(false);}
}
start();
