import { randomBytes,createHash,randomUUID } from 'node:crypto';
import { Problem,approve,criteriaFrom,publicState,canonical } from './domain/receipts.mjs';
import { exampleState,exampleChange } from './domain/example.mjs';
import { inspectRelease } from './adapters/github.mjs';

const hashToken=token=>createHash('sha256').update(token).digest('hex');
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
export function createApp(store,{inspect=inspectRelease}={}) {
  return async function handle(request) {
    try {
      const url=new URL(request.url),route=url.pathname.replace(/\/$/,'');
      if(route==='/api/health') return json({ok:true,storage:store.label});
      if(!['GET','POST'].includes(request.method)) throw new Problem('Method not allowed.',405);
      if(request.method==='POST' && (request.headers.get('origin')!==url.origin || request.headers.get('x-scopecheck-request')!=='1')) throw new Problem('This action must come from your ScopeCheck workspace.',403);
      const token=request.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith('sc_workspace='))?.slice(13);
      const row=token&&/^[a-f0-9]{64}$/.test(token)?await store.get(hashToken(token)):null;
      if(route==='/api/state'&&request.method==='GET') {
        if(!row) throw new Problem('Start a workspace to continue.',401);
        return json(publicState(row.document,row.version,store.label));
      }
      if(request.method!=='POST') throw new Problem('Not found.',404);
      if(Number(request.headers.get('content-length')??0)>20000) throw new Problem('Request too large.',413);
      const raw=await request.text();
      if(Buffer.byteLength(raw)>20000) throw new Problem('Request too large.',413);
      let body;try{body=JSON.parse(raw||'{}');}catch{throw new Problem('Invalid JSON.');}
      if(route==='/api/workspace') {
        if(row) return json(publicState(row.document,row.version,store.label));
        const newToken=randomBytes(32).toString('hex');
        const document={signingKey:randomBytes(32).toString('hex'),state:exampleState()};
        await store.create(hashToken(newToken),document);
        return json(publicState(document,1,store.label),201,{'Set-Cookie':`sc_workspace=${newToken}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${url.protocol==='https:'?'; Secure':''}`});
      }
      if(route!=='/api/action') throw new Problem('Not found.',404);
      if(!row) throw new Problem('Your workspace expired. Start a new workspace.',401);
      if(body.version!==row.version) throw new Problem('Another tab updated this workspace. Reload before saving.',409);
      publicState(row.document,row.version,store.label);
      const document=structuredClone(row.document),state=document.state;
      if(body.action==='approve') {
        approve(state,document.signingKey,{reviewer:body.reviewer,expectedFingerprint:body.expectedFingerprint,acknowledgedManual:body.acknowledgedManual});
      } else if(body.action==='example-change') {
        if(!state.receipts.length) throw new Problem('Approve the example first, then introduce a late change.');
        if(!exampleChange(state)) throw new Problem('Example changes only work in the guided example.');
      } else if(body.action==='load'||body.action==='inspect') {
        const criteria=body.action==='load'?criteriaFrom(body.criteria):state.criteria;
        const title=String(body.action==='load'?body.title:state.title).trim();
        if(!title||title.length>120) throw new Problem('Give this delivery a name under 120 characters.');
        const releaseUrl=body.action==='load'?String(body.releaseUrl??''):state.releaseUrl;
        if(body.action==='inspect'&&state.mode==='example') {
          state.current.title=state.title;
          const prior=new Map(state.current.checks.map(c=>[c.id,c]));
          state.current.checks=criteria.map(c=>{
            if(c.kind==='manual')return{id:c.id,label:c.description,status:'manual',detail:'Reviewer confirmation required',url:null};
            const old=state.current.criteria.find(p=>p.id===c.id);
            if(old&&canonical(old)===canonical(c)&&prior.has(c.id)) return prior.get(c.id);
            return {id:c.id,label:c.description,status:'unavailable',detail:'This new automated check is not part of the fictional example',url:null};
          });
          state.current.criteria=structuredClone(criteria);
        } else {
          const evidence=await inspect(releaseUrl,criteria);
          const sameDelivery=state.mode==='live'&&state.current.release.repo===evidence.release.repo;
          const deliveryId=sameDelivery?(state.current.deliveryId??state.current.release.repo):randomUUID();
          state.current={title,deliveryId,criteria:structuredClone(criteria),...evidence};
          state.mode='live';
        }
        state.title=title;state.criteria=criteria;state.releaseUrl=releaseUrl;state.evidenceCurrent=true;state.observedAt=new Date().toISOString();
      } else if(body.action==='scope') {
        const previousCriteria=new Map(state.current.criteria.map(c=>[c.id,c]));
        const previousChecks=new Map(state.current.checks.map(c=>[c.id,c]));
        state.criteria=criteriaFrom(body.criteria);
        state.current.checks=state.criteria.map(c=>{
          const previous=previousCriteria.get(c.id);
          if(previous&&canonical(previous)===canonical(c)&&previousChecks.has(c.id))return previousChecks.get(c.id);
          return {id:c.id,label:c.description,status:c.kind==='manual'?'manual':'unavailable',detail:c.kind==='manual'?'Reviewer confirmation required':'Run evidence checks for this updated requirement',url:null};
        });
        state.current.criteria=structuredClone(state.criteria);
        state.evidenceCurrent=false;
      } else if(body.action==='reset-example') {
        document.state=exampleState();
      } else throw new Problem('Unknown workspace action.');
      const version=await store.save(hashToken(token),row.version,document);
      return json(publicState(document,version,store.label));
    } catch(error) {
      return json({error:error instanceof Problem?error.message:'The workspace could not be updated. Please try again.',code:error.status??500},error.status??500);
    }
  };
}
