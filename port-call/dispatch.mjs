import { calls, initial, decision } from './planner.mjs?v=2';

// Synthetic pickup alternatives agreed with the shipper. Never split a lot.
export const lots = [
  ['A1','Paper',12,[0,1,2]], ['B2','Machinery',20,[1]], ['C3','Glass',18,[2]],
  ['D4','Timber',8,[1]], ['E5','Ceramics',10,[2]], ['F6','Textiles',6,[1,2]]
].map(([id,name,units,ports])=>({id,name,units,ports}));
const objectives = ['volume','orders'];
const disruptions = ['clear','withdraw','conflict','late'];
export function dispatch(incident='clear', objective='volume') {
  if(!disruptions.includes(incident)||!objectives.includes(objective)) throw Error('Invalid scenario');
  const state=initial('simulation');
  if(incident==='withdraw') state.settings.SEGOT.rule='discharge';
  if(incident==='conflict') state.settings.DKAAR.evidence='conflict';
  const capacity=calls.map(c=>c.limit-c.base);
  if(incident==='late') capacity[2]-=12;
  // Physical space at a discharge-only or disputed stop cannot take a load.
  const loadable=calls.map((call,p)=>decision({...state,quantity:1},call.id).eligible?capacity[p]:0);
  const checks=lots.map(lot=>calls.map((call,p)=>{
    if(!lot.ports.includes(p)) return 'Outside pickup agreement';
    const d=decision({...state,quantity:lot.units},call.id);
    if(!d.eligible)return d.title;
    return capacity[p]<lot.units?'Too little space':'Eligible';
  }));
  const options=(i,free)=>lots[i].ports.filter(p=>checks[i][p]==='Eligible' && free[p]>=lots[i].units);
  const take=(free,p,i)=>free.map((v,k)=>k===p?v-lots[i].units:v);
  const add=(p,i,tail)=>({assignment:[p,...tail.assignment],volume:tail.volume+(p<0?0:lots[i].units),
    orders:tail.orders+Number(p>=0)});
  const rank=result=>objective==='volume'?result.volume*10+result.orders:result.orders*100+result.volume;
  const cache=new Map();
  // Dynamic programming over the next lot and remaining spaces. Stable tie break:
  // earlier lots, then earlier ports. The bounds above are specific to six lots / 74 boxes.
  function solve(i,free,greedy=false){
    if(i===lots.length)return {assignment:[],volume:0,orders:0};
    const key=[i,...free].join('/');
    if(!greedy&&cache.has(key))return cache.get(key);
    const candidates=[...options(i,free),-1];
    let best;
    for(const p of candidates){
      const next=add(p,i,solve(i+1,take(free,p,i),greedy));
      if(greedy)return next;
      if(!best||rank(next)>rank(best))best=next;
    }
    cache.set(key,best);
    return best;
  }
  const first=solve(0,loadable,true), plan=solve(0,loadable);
  return {incident,objective,capacity,loadable,checks,first,plan,states:cache.size};
}
