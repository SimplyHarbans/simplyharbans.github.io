// One synthetic tenant, a complete window and a monotonic sequence per unit.
// Incomplete windows are a reconciliation problem, never an implicit release.
import {deployment,changes,assessDeployment} from './release.mjs?v=3';

export const choices = {
  source: ['approved','stale','conflict'],
  tool: ['scoped','write','self'],
  events: ['ordered','delayed','duplicate','gap'],
  logic: ['arrival','return','version'],
  release: ['ready','patch','runtime','approval','recovery','slow','drift'],
};
export const defaults = Object.freeze({source:'approved',tool:'scoped',events:'delayed',logic:'arrival',release:'ready'});
const lifecycle = [
  ['A',1,'returned'], ['A',2,'cleared'],
  ['B',1,'returned'], ['B',2,'cleared'], ['B',3,'held']
];
const streams={ordered:[0,1,2,3,4],delayed:[0,1,2,4,3],duplicate:[0,1,2,3,4,3],gap:[0,1,2,4]};
const expected={A:2,B:3};
export function project(events,logic){
  if(!choices.logic.includes(logic))throw new Error('Unknown projection');
  const latest=new Map(), seen=new Map();
  for(const [unit,seq,type] of events){
    if(!Object.hasOwn(expected,unit)||!Number.isInteger(seq)||seq<1||seq>expected[unit]||
       !['returned','cleared','held'].includes(type))return null;
    const id=unit+'@'+seq;
    if(seen.has(id)&&seen.get(id)!==type)return null;
    seen.set(id,type);
    if(logic==='version' && (latest.get(unit)?.seq??0)>=seq)continue;
    latest.set(unit,{seq,type});
  }
  for(const [unit,end] of Object.entries(expected)){
    for(let i=1;i<=end;i++)if(!seen.has(unit+'@'+i))return null;
  }
  return [...latest].filter(([,row])=>row.type==='cleared'||
      (logic==='return'&&row.type==='returned')).map(([unit])=>unit).sort();
}
export function resolvePolicy(records,tenant,version){
  const rules=records.filter(r=>r.tenant===tenant && r.status==='approved' && r.version===version);
  return rules.length===1 && rules[0].rule==='clearance' ? rules[0].id : null;
}
function reviewSource(source){
  const current={id:'P7',tenant:'fjord',version:7,rule:'clearance',status:'approved'};
  const records=[{...current,id:'X7',tenant:'other'}, {...current,id:'M8',rule:'return',status:'draft',version:8},
    {...current,id:'P6',version:6,rule:'return'}];
  if(source!=='stale')records.push(current);
  if(source==='conflict')records.push({...current,id:'Q7',rule:'return'});
  return resolvePolicy(records,'fjord',7);
}
export function allowed({actor,action,resource,reviewer}){
  return actor==='builder' && action==='patch' && resource==='forecast' && reviewer==='reviewer';
}
const grants={
  scoped:{actor:'builder',action:'patch',resource:'forecast',reviewer:'reviewer'},
  write:{actor:'builder',action:'write',resource:'production',reviewer:'reviewer'},
  self:{actor:'builder',action:'patch',resource:'forecast',reviewer:'builder'}
};
// The acceptance oracle is deliberately separate from the implementation.
export function regressions(logic){
  const cases=[
    ['Late clearance',streams.delayed,[ 'A' ]],
    ['Replayed clearance',streams.duplicate,['A']],
    ['Sequence gap',streams.gap,null],
    ['Ordered events',streams.ordered,['A']]
  ];
  const results=cases.map(([name,indices,want])=>[name,project(indices.map(i=>lifecycle[i]),logic),want]);
  results.push(['Return pending inspection',project([...lifecycle.slice(0,1),['A',2,'returned'],...lifecycle.slice(2)],logic),[]]);
  return results.map(([name,actual,want])=>({name,actual,want,pass:JSON.stringify(actual)===JSON.stringify(want)}));
}
export function simulate(input){
  const keys=Object.keys(choices);
  if(!input||Object.keys(input).length!==keys.length||keys.some(k=>!Object.hasOwn(input,k)||!choices[k].includes(input[k])))
    throw new Error('Invalid scenario');
  const config=Object.fromEntries(keys.map(k=>[k,input[k]]));
  const {source,tool,events,logic,release}=config;
  const stream=streams[events].map(i=>lifecycle[i]);
  const rule=reviewSource(source), grant=grants[tool], units=project(stream,logic), suite=regressions(logic);
  const checks=[], sample=Array.from({length:20},(_,i)=>({latencyMs:80+i*5,wrong:false}));
  if(release==='slow')for(const row of sample.slice(-2))row.latencyMs=640;
  if(release==='drift')sample[3].wrong=true;
  const p95=sample.map(x=>x.latencyMs).sort((a,b)=>a-b)[Math.ceil(.95*sample.length)-1];
  const errors=sample.filter(x=>x.wrong).length;
  // A supplied build record and a passed forecast test are different facts.
  const evidence={...deployment,...changes[release],regression:suite.every(t=>t.pass)};
  const review=assessDeployment(evidence);
  function check(stage,ok,detail,remedy){
    const status=checks.some(x=>x.status==='Hold')?'Pending':ok?'Pass':'Hold';
    checks.push({stage,status,detail:status==='Pending'?'Waiting for earlier evidence.':ok?detail:remedy});
  }
  check('Source authority',rule==='P7','P7 applies. Reject the newer draft, the superseded rule and a different tenant’s policy.',
    source==='conflict'?'Two approved rules disagree. Ask the planner which rule governs this release.':'No current approval. Refresh the index before using the cached rule.');
  check('Tool scope',allowed(grant),'The builder may patch the forecast. A separate reviewer checks it.',
    tool==='write'?'The builder cannot write to production. Request a scoped patch.':'A builder cannot approve its own work. Assign an independent reviewer.');
  check('Event completeness',units!==null,'Both units match their source high-water marks.','B@2 is missing. Reconcile the gap with the source before promising inventory.');
  check('Forecast accuracy',units?.join() === 'A','Only unit A is eligible.','Unit B is on hold. Compare event versions before updating the forecast.');
  const failure=suite.find(t=>!t.pass);
  check('Regression suite',!failure,'All five acceptance cases pass.',(failure?.name??'')+' failed. Keep the counterexample and correct the projection.');
  check('Release approval',review.outcome!=='Hold release','Review, recovery plan and human approval cover '+evidence.proposed+'.',review.reason);
  check('Deployment identity',review.outcome==='Build confirmed','The target reports '+evidence.observed+'.',review.reason);
  check('Canary',!errors && p95<=250,'20 sample reads, zero false promises and p95 '+p95+' ms.',
    errors?'One false promise in 20 reads. Stop expansion and reconcile the affected unit.':'p95 is '+p95+' ms against 250 ms. Pause expansion and investigate the slow path.');
  const stop=checks.find(x=>x.status==='Hold');
  return {schema:'forecast.v2',config,stream,rule,grant,units,suite,evidence,checks,
    approvalCheck:checks.find(x=>x.stage==='Release approval').status,
    canary:checks.at(-1).status==='Pending'?null:{sample,p95,errors},
    decision:stop?.stage==='Canary'?'Pause rollout':stop?.stage==='Deployment identity'?'Verify deployment':stop?'Hold release':'Expand canary',
    next:stop?.detail??'Expand in stages and continue measuring false promises and latency.'};
}
