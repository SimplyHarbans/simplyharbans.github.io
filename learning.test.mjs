import test from 'node:test';
import assert from 'node:assert/strict';
import {topics} from './field-guide/topics.mjs';
import {cache,audit,assess,retrieve,similarity} from './lab/model.mjs';
test('eight complete disciplines, unique questions, stable identifiers',()=>{
 const areas=new Set(topics.map(t=>t.area));
 assert.equal(areas.size,8);
 for(const a of areas)assert.equal(topics.filter(t=>t.area===a).length,20);
 for(const field of ['id','question','meaning'])assert.equal(new Set(topics.map(t=>t[field])).size,160);
 for(const t of topics)assert.ok(t.question.endsWith('?')&&t.meaning.length>20,t.id);
});
test('similarity alone cannot isolate customers, permissions or time',()=>{
 assert.equal(similarity(''),0);
 assert.equal(cache(1,false).wrong,3);
 for(let i=0;i<=100;i++)assert.equal(cache(i/100,true).wrong,0);
 assert.equal(cache(.85,true).hits,2);
 assert.equal(cache(.85,true).saved,.04);
});
test('conflicts and missing evidence are held while valid loads pass',()=>{
 for(const include of [true,false]){
   assert.deepEqual(audit(include,'guarded'),{unsafe:0,passed:true});
   for(const p of ['Missing','Expired','Conflicting'])assert.equal(retrieve(p,include).guarded,'Review');
 }
 assert.equal(audit(true,'plain').unsafe,4);
 assert.equal(retrieve('Discharge only',true).guarded,'Block');
});
test('reversal and verbosity controls detect distinct biases',()=>{
 assert.equal(assess('recorded').correct,12);
 assert.equal(assess('first').stable,0);
 assert.equal(assess('long').stable,6);
 assert.equal(assess('long').verbose,6);
});
