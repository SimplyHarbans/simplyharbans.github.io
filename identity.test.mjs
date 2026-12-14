import test from 'node:test';
import assert from 'node:assert/strict';
import {examples,reconcile} from './identity.mjs';
test('identity reconciliation rejects equal totals when two accounts share one target',()=>{
  const collision=reconcile(examples.collision);
  assert.equal(collision.ready,false);
  assert.deepEqual(collision.rows.map(r=>r.status),['Shared target','Shared target','Matched']);
  for(const key of ['split','missing'])assert.equal(reconcile(examples[key]).ready,false);
});
test('an identical delivery never changes the disposition of a batch',()=>{
  for(const example of Object.values(examples)){
    const base=reconcile(example);
    for(const row of example.links){
      const replay=reconcile({...example,links:[row,...example.links].reverse()});
      assert.equal(replay.repeats,base.repeats+1);
      assert.deepEqual(replay.rows,base.rows);
    }
  }
  assert.equal(reconcile(examples.replay).ready,true);
});
test('exhaust all 512 possible relations between three eligible users and three identities',()=>{
  const eligible=['A','B','C'],pairs=eligible.flatMap(id=>['1','2','3'].map(target=>[id,target]));
  let count=0;
  for(let mask=0;mask<512;mask++){
    const links=pairs.filter((_,i)=>mask&(1<<i));
    const expected=links.length===3 && [0,1].every(i=>new Set(links.map(pair=>pair[i])).size===3);
    assert.equal(reconcile({eligible,links}).ready,expected);
    if(expected)count++;
  }
  assert.equal(count,6);
});
test('empty, duplicate, unknown and incomplete inputs fail before sign-off',()=>{
  for(const eligible of [[],['A','A'],[' ']])assert.throws(()=>reconcile({eligible,links:[]}));
  for(const pair of [['Z','1'],['A'],['A',null],['A',' ']])assert.throws(()=>reconcile({eligible:['A'],links:[pair]}));
});
