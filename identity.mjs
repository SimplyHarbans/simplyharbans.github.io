// A one-to-one mapping policy for one synthetic cohort. No account data is read.
export const examples={
  collision:{eligible:['A','B','C'],links:[['A','1'],['B','1'],['C','3']]},
  replay:{eligible:['A','B','C'],links:[['A','1'],['B','2'],['C','3'],['B','2']]},
  missing:{eligible:['A','B','C'],links:[['A','1'],['C','3']]},
  split:{eligible:['A','B','C'],links:[['A','1'],['A','4'],['B','2'],['C','3']]},
  clean:{eligible:['A','B','C'],links:[['A','1'],['B','2'],['C','3']]}
};
export function reconcile({eligible,links}) {
  const valid=id=>typeof id==='string'&&id.trim()===id&&id.length>0;
  if(!Array.isArray(eligible)||!eligible.length||!eligible.every(valid)||
     new Set(eligible).size!==eligible.length||!Array.isArray(links))throw Error('Invalid cohort');
  const targets=new Map(eligible.map(id=>[id,new Set()]));
  const owners=new Map();
  let repeats=0;
  for(const pair of links){
    if(!Array.isArray(pair)||pair.length!==2||!pair.every(valid))throw Error('Invalid mapping');
    const [source,target]=pair;
    if(!targets.has(source))throw Error('Outside cohort');
    if(targets.get(source).has(target))repeats++;
    targets.get(source).add(target);
    if(!owners.has(target))owners.set(target,new Set());
    owners.get(target).add(source);
  }
  const rows=Array.from(targets,([source,ids])=>({
    source,ids:[...ids].sort(),status:ids.size===0?'Missing':ids.size>1?'Split':
      owners.get([...ids][0]).size>1?'Shared target':'Matched'
  }));
  return {rows,repeats,ready:rows.every(row=>row.status==='Matched')};
}
if(typeof document!=='undefined'){
  const get=id=>document.getElementById(id);
  function draw(){
    const example=examples[get('batch').value];
    const report=reconcile(example);
    get('matches').replaceChildren(...report.rows.map(({source,ids,status})=>{
      const row=document.createElement('tr');
      for(const value of [source,ids.join(', ')||'—',status]){
        const cell=document.createElement('td');
        cell.textContent=value;row.append(cell);
      }
      return row;
    }));
    get('migration-result').textContent=(report.ready?'Ready for sign-in tests':'Hold batch')+' · '+
      example.eligible.length+' users · '+example.links.length+' rows';
    get('migration-reason').textContent={
      collision:'A and B map to the same target. The totals match, but two distinct users would share an identity. Quarantine the conflict.',
      missing:'B has no mapping. Reconcile the missing account before advancing.',
      split:'A has two target identities. Ask the owner to resolve the conflict before choosing either.',
      replay:'One mapping was delivered twice. Deduplicating the same pair leaves one target per user.',
      clean:'Each eligible user has a distinct target. Validate sign-in and profile access separately.'
    }[get('batch').value];
  }
  get('batch').addEventListener('change',draw);draw();
}
