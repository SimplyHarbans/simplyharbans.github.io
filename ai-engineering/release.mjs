// A public, synthetic exercise. No client identifiers, production code or external operations.
export const reference = Object.freeze({
  reviewed:'EMS-demo.42', proposed:'EMS-demo.42', observed:'EMS-demo.42',
  regression:true, independentReview:true, approved:true, recovery:'forward', schemaCompatible:false
});
export const changes = {
  ready:{}, regression:{regression:false}, patch:{proposed:'EMS-demo.43'},
  approval:{approved:false}, recovery:{recovery:'rollback'}, runtime:{observed:'EMS-demo.41'}
};
export function assessRelease(input){
  const checks=[
    ['Regression',input.regression===true,'Reproduce the failure and prove the correction against the same case.'],
    ['Independent review',input.independentReview===true,'Obtain an independent review of the proposed change.'],
    ['Candidate identity',typeof input.proposed==='string' && input.proposed.trim().length>0 && input.proposed===input.proposed.trim() && input.reviewed===input.proposed,'The patch changed after review. Rebuild and review the new candidate before using its evidence.'],
    ['Recovery plan',input.recovery==='forward'||(input.recovery==='rollback'&&input.schemaCompatible===true),'The previous build cannot read this schema. Prepare and verify a forward fix before release.'],
    ['Human approval',input.approved===true,'A person with release authority must approve this exact candidate.'],
    ['Runtime read-back',input.observed===input.proposed,'The target reports another version. Investigate the rollout before telling the team it is complete.']
  ];
  const blocked=checks.findIndex(([,ok])=>!ok);
  return {
    outcome:blocked===-1?'Release verified':blocked===5?'Deployment unverified':'Hold release',
    reason:blocked===-1?'The approved version matches the version observed on the target. The delivery record can now include both identities.':checks[blocked][2],
    checks:checks.map(([name,ok],i)=>({name,status:blocked!==-1&&i>blocked?'Pending':ok?'Passed':'Hold'}))
  };
}
function render(key){
  const state={...reference,...changes[key]};
  const decision=assessRelease(state);
  const get=id=>document.getElementById(id);
  get('gate-outcome').textContent=decision.outcome;
  get('gate-reason').textContent=decision.reason;
  get('gate-id').textContent='Reviewed '+state.reviewed+' · Proposed '+state.proposed;
  get('gate-status').replaceChildren(...decision.checks.map(check=>{
    const li=document.createElement('li'), flag=document.createElement('strong');
    li.append(check.name);
    flag.textContent=check.status;
    flag.dataset.state=check.status;
    li.append(flag);
    return li;
  }));
  get('gate-target').textContent=decision.outcome==='Hold release'?'Target check pending':'Runtime reports '+state.observed;
}
if(typeof document!=='undefined' && document.getElementById('gate-example')){
  const menu=document.getElementById('gate-example');
  menu.addEventListener('change',()=>render(menu.value));
  render(menu.value);
}
