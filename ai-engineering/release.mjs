// The standalone release review and the canary exercise share this evidence.
// Deployment identity and a verified business outcome are different decisions.
export const deployment = Object.freeze({
  reviewed:'EMS-demo.42', proposed:'EMS-demo.42', observed:'EMS-demo.42',
  regression:true, independentReview:true, approved:true, recovery:'forward', schemaCompatible:false
});

// A fictional check on a single forecast. A is clear. B is on hold.
// The expected unit is independent of the candidate's response.
const deadlineMs = 2000;
const page = 'forecast-7';
const read = Object.freeze({build:deployment.observed, page, elapsedMs:420, units:Object.freeze(['A'])});
export const reference = Object.freeze({...deployment, read});
export const changes = {
  ready:{}, regression:{regression:false}, patch:{proposed:'EMS-demo.43'},
  approval:{approved:false}, review:{independentReview:false}, recovery:{recovery:'rollback'},
  runtime:{observed:'EMS-demo.41'}, missing:{read:null},
  stale:{read:{...read,page:'forecast-6'}}, late:{read:{...read,elapsedMs:2350}},
  wrong:{read:{...read,units:['B']}}
};

function evaluate(checks, outcome, reason) {
  const blocked=checks.findIndex(([,ok])=>!ok);
  return {
    outcome:blocked<0 ? outcome : checks[blocked][3],
    reason:blocked<0 ? reason : checks[blocked][2],
    checks:checks.map(([name,ok],i)=>({name,status:blocked!==-1&&i>blocked?'Pending':ok?'Passed':'Hold'}))
  };
}

function deploymentChecks(input) {
  const hold='Hold release';
  return [
    ['Regression',input.regression===true,'Reproduce the failure and prove the correction against the same case.',hold],
    ['Independent review',input.independentReview===true,'Obtain an independent review of the proposed change.',hold],
    ['Candidate identity',typeof input.proposed==='string' && input.proposed.trim().length>0 && input.proposed===input.proposed.trim() && input.reviewed===input.proposed,'The patch changed after review. Rebuild and review the new candidate before using its evidence.',hold],
    ['Recovery plan',input.recovery==='forward'||(input.recovery==='rollback'&&input.schemaCompatible===true),'The previous build cannot read this schema. Prepare and verify a forward fix before release.',hold],
    ['Human approval',input.approved===true,'A person with release authority must approve this exact candidate.',hold],
    ['Runtime read-back',input.observed===input.proposed,'The target reports another version. Investigate the rollout before telling the team it is complete.','Deployment unverified']
  ];
}

// The longer walkthrough evaluates its own twenty canary reads independently.
export function assessDeployment(input) {
  return evaluate(deploymentChecks(input),'Build confirmed','The target reports the approved build.');
}

export function assessRelease(input) {
  const result=input.read;
  const valid=result && result.build===input.observed && result.page===page
    && Number.isFinite(result.elapsedMs) && result.elapsedMs>=0 && result.elapsedMs<=deadlineMs
    && Array.isArray(result.units) && Array.from(result.units).every(id=>id==='A'||id==='B');
  const reason = !result ? 'There is no forecast response. Check the running application before expanding the rollout.'
    : result.build!==input.observed ? 'The result belongs to another build. Repeat the check on the running version.'
    : result.page!==page ? 'The response belongs to an earlier page. Discard it and check the current forecast.'
    : result.elapsedMs>deadlineMs ? 'The retry arrived after the two-second deadline. Repeat the check with a fresh request.'
    : 'The forecast response is incomplete or malformed. Repeat the check.';
  const correct=valid && result.units.length===1 && result.units[0]==='A';
  return evaluate([
    ...deploymentChecks(input),
    ['Current response',valid,reason,'Outcome unverified'],
    ['Available equipment',correct,'The running build returned the wrong equipment. Pause expansion and reconcile the forecast before a planner promises a unit.','Pause rollout']
  ],'Release verified','The approved build is running. A fresh forecast shows only unit A, exactly as the planner expected.');
}
