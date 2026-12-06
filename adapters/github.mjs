import { Problem } from '../domain/receipts.mjs';

export function parseRelease(input) {
  let url; try {url=new URL(input);} catch {throw new Problem('Paste a full public GitHub release URL.');}
  const parts=url.pathname.split('/').filter(Boolean);
  if(url.protocol!=='https:' || url.hostname!=='github.com' || url.port || url.username || url.password || parts[2]!=='releases' || parts[3]!=='tag' || parts.length<5) throw new Problem('Use https://github.com/owner/repo/releases/tag/version.');
  const [owner,repo]=parts;
  if(!/^[\w.-]+$/.test(owner)||!/^[\w.-]+$/.test(repo)) throw new Problem('Invalid repository name.');
  let tag; try {tag=decodeURIComponent(parts.slice(4).join('/'));}catch{throw new Problem('Invalid release tag.');}
  return {owner,repo,tag,url:`https://github.com/${owner}/${repo}/releases/tag/${encodeURIComponent(tag)}`};
}
export async function inspectRelease(input,criteria,request=fetch) {
  const parsed=parseRelease(input);
  const base=`https://api.github.com/repos/${parsed.owner}/${parsed.repo}`;
  async function get(url){
    const response=await request(url,{headers:{Accept:'application/vnd.github+json','User-Agent':'ScopeCheck-Receipts',...(process.env.GITHUB_TOKEN?{Authorization:`Bearer ${process.env.GITHUB_TOKEN}`}:{})},signal:AbortSignal.timeout(12000),redirect:'error'});
    if(!response.ok) throw new Problem(response.status===403||response.status===429?'GitHub is limiting anonymous requests. Try again after the rate limit resets.':'GitHub could not read that public release or its evidence.',502);
    return response.json();
  }
  const release=await get(`${base}/releases/tags/${encodeURIComponent(parsed.tag)}`);
  let ref=await get(`${base}/git/ref/tags/${encodeURIComponent(parsed.tag)}`);
  let object=ref.object;
  for(let depth=0;object?.type==='tag'&&depth<5;depth++) object=(await get(`${base}/git/tags/${object.sha}`)).object;
  if(object?.type!=='commit'||!/^[a-f0-9]{40}$/i.test(object.sha)) throw new Problem('Could not resolve this tag to an exact commit.',502);
  let runs=null,runError=null;
  if(criteria.some(c=>c.kind==='ci')) {
    try {const result=await get(`${base}/commits/${object.sha}/check-runs?per_page=100`);runs=result.check_runs??[];}
    catch(e){runError=e.message;}
  }
  const checks=criteria.map(c=>{
    const common={id:c.id,label:c.description,status:'manual',detail:'Reviewer confirmation required',url:null};
    if(c.kind==='release') return {...common,status:release.draft?'fail':'pass',detail:release.draft?'Release is a draft':`Published ${release.tag_name}`,url:release.html_url};
    if(c.kind==='asset') {
      const asset=(release.assets??[]).find(a=>a.name===c.value);
      return {...common,status:asset?'pass':'fail',detail:asset?`${asset.name} · ${asset.size} bytes`:`Missing ${c.value}`,url:asset?.browser_download_url??release.html_url,evidence:asset?{id:asset.id,size:asset.size,digest:asset.digest??null}:null};
    }
    if(c.kind==='ci') {
      if(runError) return {...common,status:'unavailable',detail:runError};
      const run=runs.filter(r=>r.name===c.value&&r.app?.slug==='github-actions'&&r.head_sha===object.sha).sort((a,b)=>b.id-a.id)[0];
      return {...common,status:run?.conclusion==='success'?'pass':run?'fail':'unavailable',detail:run?`${c.value} · ${run.conclusion??run.status}`:`No GitHub Actions check named ${c.value} on this commit`,url:run?.html_url??null,evidence:run?{id:run.id,sha:run.head_sha,conclusion:run.conclusion}:null};
    }
    return common;
  });
  return {release:{url:parsed.url,repo:`${parsed.owner}/${parsed.repo}`,tag:parsed.tag,sha:object.sha.toLowerCase(),id:release.id},checks};
}
