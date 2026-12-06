export function exampleState() {
  const criteria=[
    {id:'build',description:'Publish a versioned release for the client',kind:'release',value:''},
    {id:'package',description:'Include the signed-off desktop package',kind:'asset',value:'orbit-desktop.zip'},
    {id:'handoff',description:'Handoff guide includes setup and rollback steps',kind:'manual',value:''}
  ];
  return {mode:'example',title:'Orbit client portal',releaseUrl:'https://github.com/example/orbit/releases/tag/v1.4.0',criteria,current:{title:'Orbit client portal',criteria:structuredClone(criteria),release:{url:'https://github.com/example/orbit/releases/tag/v1.4.0',repo:'example/orbit',tag:'v1.4.0',sha:'a13e8d26e7d2faac19cfa1f427ae3b96b99f3f40',id:140},checks:[{id:'build',label:criteria[0].description,status:'pass',detail:'Published v1.4.0',url:null},{id:'package',label:criteria[1].description,status:'pass',detail:'orbit-desktop.zip · 281000 bytes',url:null,evidence:{id:1401,size:281000,digest:'example-package-1'}},{id:'handoff',label:criteria[2].description,status:'manual',detail:'Reviewer confirmation required',url:null}]},evidenceCurrent:true,observedAt:new Date().toISOString(),receipts:[]};
}
export function exampleChange(state) {
  if(state.mode!=='example') return false;
  state.current.release.sha=state.current.release.sha.startsWith('a13')?'f74b9c0e7dd6420d6ea7e6d5855d4a3a89fc012e':'a13e8d26e7d2faac19cfa1f427ae3b96b99f3f40';
  state.current.checks[1].evidence={id:1402,size:294000,digest:'example-package-2'};
  state.current.checks[1].detail='orbit-desktop.zip · 294000 bytes';
  state.observedAt=new Date().toISOString();
  return true;
}
