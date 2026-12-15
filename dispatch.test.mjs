import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatch, lots} from './port-call/dispatch.mjs';
import {readFileSync} from 'node:fs';
import {compare, rehearsal} from './workspace/intake-replay.mjs';

// Independent brute-force oracle, no planner decisions or solver data imported.
const sizes=[12,20,18,8,10,6];
for (const incident of ['clear','withdraw','conflict','late']) {
  for (const goal of ['orders','volume']) test(incident+' / '+goal+' matches all feasible assignments',()=>{
    const feasible=new Map();
    for(let n=0;n<729;n++){
      const ports=sizes.map((_,i)=>[-1,1,2][Math.floor(n/3**i)%3]);
      if([1,3].some(i=>ports[i]===2)||[2,4].some(i=>ports[i]===1))continue;
      const sum=p=>sizes.reduce((s,v,i)=>s+(ports[i]===p?v:0),0);
      if(sum(1)>(incident==='withdraw'?0:20)||sum(2)>({late:18,conflict:0}[incident]??30))continue;
      feasible.set(ports.join(),{orders:ports.filter(p=>p>0).length,volume:sum(1)+sum(2)});
    }
    const {plan,first,loadable,waitlist}=dispatch(incident,goal);
    assert.deepEqual(loadable,[0,incident==='withdraw'?0:20,{late:18,conflict:0}[incident]??30]);
    for(const candidate of [plan,first]){
      const {assignment,...metrics}=candidate;
      assert.deepEqual(feasible.get(assignment.join()),metrics);
    }
    // Enumerate the best feasible assignment independently, using shipment
    // then port order (wait last) only after both business goals tie.
    const other = goal === 'volume' ? 'orders' : 'volume';
    const ranked = [...feasible].map(([ports, metrics]) => ({
      assignment: ports.split(',').map(Number), ...metrics
    })).sort((a, b) => {
      const score = b[goal] - a[goal] || b[other] - a[other];
      if (score) return score;
      const i = a.assignment.findIndex((port, k) => port !== b.assignment[k]);
      const rank = p => p < 0 ? 3 : p;
      return i < 0 ? 0 : rank(a.assignment[i]) - rank(b.assignment[i]);
    });
    assert.deepEqual(plan, ranked[0]);
    const alternatives = ['A1','B2','C3','D4','E5','F6'].flatMap((id, i) =>
      plan.assignment[i] < 0 ? [{ id, alternative: ranked.find(a => a.assignment[i] > 0) ?? null }] : []);
    assert.deepEqual(waitlist, alternatives);
  });
}
test('the article’s priority link reproduces all five changed assignments at equal totals', () => {
  const html = readFileSync(new URL('blog/cargo-priority/index.html', import.meta.url), 'utf8');
  const link = html.match(/href="([^"]+)">Give machinery priority</);
  assert.ok(link);
  const url = new URL(link[1].replaceAll('&amp;', '&'), 'https://simplyharbans.github.io/blog/cargo-priority/');
  assert.equal(url.pathname + url.hash, '/port-call/#manifest');
  const {plan, waitlist} = dispatch('clear', url.searchParams.get('goal'));
  const id = url.searchParams.get('priority');
  assert.equal(id, 'B2');
  const {alternative} = waitlist.find(entry => entry.id === id);
  for (const p of [plan, alternative]) assert.deepEqual([p.volume,p.orders],[48,4]);
  const delta = lots.flatMap(({name},i) => plan.assignment[i] === alternative.assignment[i]
    ? [] : [[name,plan.assignment[i],alternative.assignment[i]]]);
  assert.deepEqual(delta, [
    ['Paper',1,2], ['Machinery',-1,1], ['Glass',2,-1], ['Timber',1,-1], ['Textiles',-1,2]
  ]);
  assert.match(html,/Glass and timber both have to wait/);
  assert.match(html,/Paper moves to Aarhus, where it joins ceramics and textiles/);
});

test('a recorded model can only propose supported fields, never approve',()=>{
  const counts=[0,0];
  for(let i=0;i<11;i++)compare(i).forEach((r,m)=>{
    if(!r.draft)return assert.throws(()=>rehearsal(i,m));
    counts[m]++;
    const c=rehearsal(i,m);
    assert.equal(c.reviewed,undefined);
    assert.equal(c.message,r.text);
    assert.equal(c.stepFree,r.draft.stepFree);
  });
  assert.deepEqual(counts,[2,5]);
  assert.throws(()=>rehearsal(9,1));
  assert.equal(rehearsal(1,1).people,4);
});
