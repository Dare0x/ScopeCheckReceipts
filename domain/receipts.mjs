import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

export class Problem extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  return JSON.stringify(value);
}
export const digest = value => createHash('sha256').update(canonical(value)).digest('hex');
export function criteriaFrom(input) {
  if (!Array.isArray(input) || !input.length || input.length > 20) throw new Problem('Add between 1 and 20 acceptance criteria.');
  const ids = new Set();
  return input.map(c => {
    const id = String(c.id ?? '').trim();
    const description = String(c.description ?? '').trim().replace(/\s+/g, ' ');
    const kind = String(c.kind ?? 'manual');
    const value = String(c.value ?? '').trim();
    if (!/^[a-zA-Z0-9_-]{1,60}$/.test(id) || ids.has(id)) throw new Problem('Each criterion needs a unique identifier.');
    if (!description || description.length > 240 || value.length > 200) throw new Problem('Keep each criterion under 240 characters.');
    if (!['release','asset','ci','manual'].includes(kind)) throw new Problem('Unknown evidence type.');
    if (['asset','ci'].includes(kind) && !value) throw new Problem('Give automated checks an exact asset or check name.');
    ids.add(id);
    return { id, description, kind, value };
  });
}
export function fingerprint(snapshot) {
  return digest({ title:snapshot.title, criteria:snapshot.criteria, release:snapshot.release, checks:snapshot.checks });
}
export function differences(before, after) {
  const changes = [];
  if (before.title !== after.title) changes.push({kind:'scope', label:'Delivery name',before:before.title,after:after.title});
  const old = new Map(before.criteria.map(c=>[c.id,c]));
  const next = new Map(after.criteria.map(c=>[c.id,c]));
  for (const [id,c] of old) {
    if (!next.has(id)) changes.push({kind:'scope',label:'Criterion removed',before:c.description,after:'Removed from scope'});
    else if (canonical(c)!==canonical(next.get(id))) changes.push({kind:'scope',label:'Criterion changed',before:`${c.description}${c.value ? ` · ${c.value}`:''}`,after:`${next.get(id).description}${next.get(id).value ? ` · ${next.get(id).value}`:''}`});
  }
  for (const [id,c] of next) if(!old.has(id)) changes.push({kind:'scope',label:'Criterion added',before:'Not in approved scope',after:c.description});
  if (before.release?.url !== after.release?.url) changes.push({kind:'release',label:'Release URL',before:before.release?.url??'None',after:after.release?.url??'None'});
  if (before.release?.sha !== after.release?.sha) changes.push({kind:'commit',label:'Delivered commit',before:before.release?.sha??'None',after:after.release?.sha??'None'});
  if (before.release?.id !== after.release?.id) changes.push({kind:'release',label:'Release identity',before:String(before.release?.id??'None'),after:String(after.release?.id??'None')});
  const prior = new Map(before.checks.map(c=>[c.id,c]));
  for(const c of after.checks) if(prior.has(c.id) && canonical(prior.get(c.id))!==canonical(c)) changes.push({kind:'evidence',label:c.label,before:`${prior.get(c.id).status} · ${prior.get(c.id).detail}`,after:`${c.status} · ${c.detail}`});
  if (fingerprint(before)!==fingerprint(after) && !changes.length) changes.push({kind:'evidence',label:'Evidence record changed',before:'Approved evidence',after:'New evidence needs review'});
  return changes;
}
function signature(receipt, key) {
  const { signature:ignored, ...unsigned } = receipt;
  return createHmac('sha256', key).update(canonical(unsigned)).digest('hex');
}
export function verifyReceipt(receipt, key) {
  if (!receipt || !/^[a-f0-9]{64}$/.test(receipt.signature??'')) return false;
  if (receipt.fingerprint !== fingerprint(receipt.snapshot)) return false;
  return timingSafeEqual(Buffer.from(receipt.signature,'hex'),Buffer.from(signature(receipt,key),'hex'));
}
export function approve(state, key, { reviewer, expectedFingerprint, acknowledgedManual = [], now = new Date().toISOString() }) {
  if(!Array.isArray(acknowledgedManual)) throw new Problem('Manual confirmations must be a list.');
  if (!state.current) throw new Problem('Check a delivery before approving it.');
  if (!state.evidenceCurrent) throw new Problem('The scope changed. Run the checks again before approving.',409);
  if (expectedFingerprint !== fingerprint(state.current)) throw new Problem('This delivery changed while you were reviewing it. Refresh and check again.',409);
  if (state.current.checks.some(c=>!['pass','manual'].includes(c.status))) throw new Problem('Resolve the failed or unavailable checks before approving.',409);
  if (state.current.checks.filter(c=>c.status==='manual').some(c=>!acknowledgedManual.includes(c.id))) throw new Problem('Confirm each manual requirement before approving.');
  reviewer = String(reviewer??'').trim();
  if (reviewer.length<2 || reviewer.length>80) throw new Problem('Enter a reviewer label between 2 and 80 characters.');
  const receipt = {id:randomUUID(),at:now,reviewer,manualAcknowledgements:state.current.checks.filter(c=>c.status==='manual').map(c=>c.id),snapshot:structuredClone(state.current),fingerprint:fingerprint(state.current),previous:state.receipts.at(-1)?.signature??null};
  receipt.signature=signature(receipt,key);
  state.receipts.push(receipt);
  if(state.receipts.length>30) throw new Problem('This workspace has reached its 30-receipt limit. Export your receipts before starting a new workspace.');
  return receipt;
}
export function publicState(document, version, storage) {
  const state=structuredClone(document.state);
  const identity=s=>s.deliveryId??s.release?.repo;
  const latest=state.receipts.filter(r=>identity(r.snapshot)===identity(state.current)).at(-1);
  if(state.receipts.some(r=>!verifyReceipt(r,document.signingKey))) throw new Problem('Receipt integrity check failed. Approval is unavailable.',500);
  for(let i=1;i<state.receipts.length;i++) if(state.receipts[i].previous!==state.receipts[i-1].signature) throw new Problem('Receipt history integrity check failed.',500);
  const changes=latest&&state.current?differences(latest.snapshot,state.current):[];
  return {...state,version,storage,changes,activeReceipt:latest?.id??null,status:!latest?'awaiting-review':changes.length||!state.evidenceCurrent?'needs-review':'approved',fingerprint:state.current?fingerprint(state.current):null,receiptIntegrity:latest?'verified':'none'};
}
