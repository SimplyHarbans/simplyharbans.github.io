import {test} from 'node:test';
import assert from 'node:assert/strict';
import {plan, simulateMigration} from './migration.mjs';

test('the release follows successful independent uploads and a retry skips confirmed work',()=>{
  const ok = simulateMigration('clean');
  assert.deepEqual(ok.waves,[['Library','Tuner'], ['Booking','Invoicing'], ['Release']]);
  const failed = simulateMigration('failed');
  assert.deepEqual(failed.waves,[['Library','Tuner']]);
  assert.deepEqual(failed.failed,['Library']);
  assert.deepEqual(failed.waiting,['Booking','Invoicing','Release']);
  assert.deepEqual(simulateMigration('retry').waves,[['Library'],['Booking','Invoicing'],['Release']]);
});
test('missing inputs stop the plan, and cycles leave unrelated work free to proceed',()=>{
  const missing = simulateMigration('missing');
  assert.deepEqual(missing.missing,['Library']);
  assert.deepEqual(missing.waves,[]);
  const cycle = simulateMigration('cycle');
  assert.deepEqual(cycle.waves,[['Tuner']]);
  assert.deepEqual(cycle.waiting,['Library','Booking','Invoicing','Release']);
  assert.throws(()=>plan({A:[]}, ['A'], ['A']),/Inconsistent/);
  assert.throws(()=>plan({A:[]}, ['B']),/Inconsistent/);
});
test('every failure combination respects prerequisites for four packages',()=>{
  const graph = {A:[],B:['A'],C:['A'],D:['B','C']};
  const names = Object.keys(graph);
  for (let mask=0;mask<16;mask++) {
    const failed = names.filter((_,i)=>mask & (1<<i));
    const run = plan(graph, [], failed);
    const complete = new Set();
    for (const wave of run.waves) {
      for (const name of wave) assert.ok(graph[name].every(d=>complete.has(d)));
      for (const name of wave) if (!failed.includes(name)) complete.add(name);
    }
    assert.equal(complete.has('D'),mask===0);
    assert.equal(new Set([...complete,...run.waiting,...run.failed]).size,4);
    const retry = plan(graph, [...complete]);
    assert.deepEqual([...complete,...retry.waves.flat()].sort(), names);
  }
});
