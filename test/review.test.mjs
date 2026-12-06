import test from 'node:test';
import assert from 'node:assert/strict';
import {fingerprint,differences,approve,verifyReceipt,publicState,criteriaFrom} from '../domain/receipts.mjs';
import {exampleState,exampleChange} from '../domain/example.mjs';
import {createStore} from '../adapters/store.mjs';
import {createApp} from '../app.mjs';
import {inspectRelease,parseRelease} from '../adapters/github.mjs';

function recorded(){const state=exampleState();const key='test-key';const receipt=approve(state,key,{reviewer:'Reviewer',expectedFingerprint:fingerprint(state.current),acknowledgedManual:['handoff']});return {state,key,receipt};}
test('late tag and package changes revoke current status but preserve the original signed receipt',()=>{
  const {state,key,receipt}=recorded();const original=structuredClone(receipt);
  exampleChange(state);
  const result=publicState({state,signingKey:key},2,'test');
  assert.equal(result.status,'needs-review');
  assert.deepEqual(state.receipts[0],original);
  assert.ok(result.changes.some(c=>c.kind==='commit'));
  assert.ok(result.changes.some(c=>c.kind==='evidence'));
  assert.equal(verifyReceipt(receipt,key),true);
});
test('refreshing the observed time alone does not invalidate approval',()=>{
  const {state,key}=recorded();state.observedAt='2030-01-01T00:00:00Z';
  assert.equal(publicState({state,signingKey:key},2,'test').status,'approved');
});
test('another project starts a fresh review while prior receipts remain in history',()=>{
  const {state,key}=recorded();
  state.current={...state.current,deliveryId:'new-delivery',release:{...state.current.release,repo:'other/project'}};
  const result=publicState({state,signingKey:key},2,'test');
  assert.equal(result.status,'awaiting-review');assert.equal(result.activeReceipt,null);assert.equal(result.receipts.length,1);assert.equal(result.changes.length,0);
});
test('changed, added and removed scope requirements are explicit differences',()=>{
  const before=exampleState().current,after=structuredClone(before);
  after.criteria[0].description='Different scope';after.criteria.splice(1,1);after.criteria.push({id:'new',kind:'manual',description:'New handoff',value:''});
  assert.deepEqual(differences(before,after).map(c=>c.label),['Criterion changed','Criterion removed','Criterion added']);
});
test('manual review, current evidence, exact fingerprint and passing automated checks are mandatory',()=>{
  const state=exampleState(),key='key';const payload={reviewer:'Reviewer',expectedFingerprint:fingerprint(state.current)};
  assert.throws(()=>approve(state,key,payload),/manual requirement/);
  assert.throws(()=>approve(state,key,{...payload,expectedFingerprint:'forged',acknowledgedManual:['handoff']}),/changed while/);
  state.evidenceCurrent=false;assert.throws(()=>approve(state,key,payload),/checks again/);
  state.evidenceCurrent=true;state.current.checks[0].status='fail';
  assert.throws(()=>approve(state,key,{...payload,expectedFingerprint:fingerprint(state.current),acknowledgedManual:['handoff']}),/failed or unavailable/);
});
test('a modified receipt or foreign signing key cannot verify',()=>{
  const {receipt,key}=recorded();assert.equal(verifyReceipt(receipt,'foreign-key'),false);
  receipt.reviewer='Someone else';assert.equal(verifyReceipt(receipt,key),false);
});
test('criteria identifiers are unique and code values are preserved exactly',()=>{
  assert.throws(()=>criteriaFrom([{id:'same',description:'One',kind:'manual'},{id:'same',description:'Two',kind:'manual'}]),/unique/);
  assert.equal(criteriaFrom([{id:'file',description:'  Desktop   package ',kind:'asset',value:'Orbit.zip'}])[0].value,'Orbit.zip');
});
test('GitHub adapter resolves an annotated tag and checks CI against its exact commit',async()=>{
  const sha='a'.repeat(40),calls=[];
  const fake=async url=>{calls.push(url);let data;
    if(url.includes('/releases/tags/'))data={id:1,tag_name:'v1',draft:false,html_url:'https://github.com/org/app/releases/tag/v1',assets:[{id:2,name:'bundle.zip',size:20,browser_download_url:'https://github.com/org/app/releases/download/v1/bundle.zip'}]};
    else if(url.includes('/git/ref/'))data={object:{type:'tag',sha:'b'.repeat(40)}};
    else if(url.includes('/git/tags/'))data={object:{type:'commit',sha}};
    else data={check_runs:[{id:1,name:'test',app:{slug:'github-actions'},head_sha:'c'.repeat(40),conclusion:'success'},{id:2,name:'test',app:{slug:'github-actions'},head_sha:sha,conclusion:'failure'}]};
    return Response.json(data);
  };
  const evidence=await inspectRelease('https://github.com/org/app/releases/tag/v1',[{id:'ci',description:'Tests',kind:'ci',value:'test'}],fake);
  assert.equal(evidence.release.sha,sha);assert.equal(evidence.checks[0].status,'fail');
  assert.ok(calls.some(c=>c.includes(`/commits/${sha}/check-runs`)));
  for(const url of ['http://github.com/org/app/releases/tag/v1','https://github.com.evil.test/org/app/releases/tag/v1','https://github.com@evil.test/org/app/releases/tag/v1'])assert.throws(()=>parseRelease(url));
});
test('database-backed API isolates browsers, rejects cross-origin writes and handles stale versions',async()=>{
  const store=await createStore();
  try{
    const handle=createApp(store);
    const call=(route,body,cookie,origin='http://localhost')=>handle(new Request(`http://localhost${route}`,{method:body?'POST':'GET',headers:{...(body?{'content-type':'application/json','x-scopecheck-request':'1',origin}:{}),...(cookie?{cookie}:{})},...(body?{body:JSON.stringify(body)}:{})}));
    assert.equal((await call('/api/state')).status,401);
    const first=await call('/api/workspace',{}),cookie=first.headers.get('set-cookie').split(';')[0],state=await first.json();
    assert.ok(first.headers.get('set-cookie').includes('HttpOnly'));
    assert.equal('signingKey' in state,false);
    const malicious=await call('/api/action',{action:'approve',version:1},cookie,'https://other.example');assert.equal(malicious.status,403);
    const approved=await call('/api/action',{action:'approve',version:state.version,reviewer:'Reviewer',expectedFingerprint:state.fingerprint,acknowledgedManual:['handoff'],now:'1900-01-01'},cookie);
    assert.equal(approved.status,200);const approvedState=await approved.json();assert.equal(approvedState.status,'approved');assert.ok(!approvedState.receipts[0].at.startsWith('1900'));
    const stale=await call('/api/action',{action:'example-change',version:state.version},cookie);assert.equal(stale.status,409);
    const changed=await call('/api/action',{action:'example-change',version:approvedState.version},cookie);assert.equal((await changed.json()).status,'needs-review');
    const current=await (await call('/api/state',null,cookie)).json();
    const scoped=await call('/api/action',{action:'scope',version:current.version,criteria:[...current.criteria,{id:'new-asset',description:'Include the manifest',kind:'asset',value:'manifest.txt'}]},cookie);
    const revised=await scoped.json();assert.equal(revised.evidenceCurrent,false);assert.equal(revised.current.checks.length,4);assert.equal(revised.current.checks.at(-1).status,'unavailable');
    const second=await call('/api/workspace',{}),other=await second.json();assert.equal(other.receipts.length,0);
    const restored=await call('/api/state',null,cookie);assert.equal((await restored.json()).receipts.length,1);
  }finally{await store.close();}
});
