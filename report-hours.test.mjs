import {test} from 'node:test';
import {architecture} from './ai-engineering/app.mjs';
import {defaults,simulate} from './ai-engineering/decision.mjs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {investigate, studioBatch, reconcile, replay} from './ai-engineering/integration.mjs';
import {assessRelease,reference} from './ai-engineering/release.mjs';

const sql = readFileSync(new URL('./ai-engineering/report.sql',import.meta.url),'utf8');
function query({bookings, receipts, calendar, complete}) {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE bookings(id TEXT PRIMARY KEY, version INTEGER, room TEXT NOT NULL);
             CREATE TABLE receipts(id TEXT NOT NULL, version INTEGER, room TEXT, ok INTEGER);
             CREATE TABLE calendar(id TEXT NOT NULL, version INTEGER, room TEXT);`);
    for (const {id,version,room} of bookings)
      db.prepare('INSERT INTO bookings VALUES (?,?,?)').run(id,version,room);
    for (const {id,version,room,ok=true} of receipts)
      db.prepare('INSERT INTO receipts VALUES (?,?,?,?)').run(id,version,room, Number(ok===true));
    for (const {id,version,room} of calendar)
      db.prepare('INSERT INTO calendar VALUES (?,?,?)').run(id,version,room);
    return db.prepare(sql).all({complete:Number(complete===true)}).map(row=>({...row}));
  } finally { db.close(); }
}

test('the room report agrees with SQLite and fixed expectations across the whole investigation',()=>{
  for (const [scenario, retries, received, entered, publish] of [
    ['missing',0,[4,2],[3,2],false], ['missing',1,[4,3],[3,3],true],
    ['missing',2,[4,4],[3,3],true], ['late',0,[3,2],[3,2],false],
    ['partial',0,[3,2],[3,2],false], ['conflict',0,[4,2],[4,2],false],
    ['swapped',0,[3,3],[3,3],false], ['clean',0,[3,3],[3,3],true]
  ]) {
    const rows = ['Birch','Cedar'].map((room,i)=>({room,booked:3,reported:received[i],
      calendar:entered[i], verified:publish?3:null}));
    assert.deepEqual(investigate(scenario,retries).rooms, rows);
    assert.deepEqual(query(studioBatch(scenario,retries)), rows);
  }
});

test('a partial extract cannot authorise a resend or certify a total',()=>{
  const batch=studioBatch('partial');
  assert.equal(reconcile(batch).status,'incomplete');
  assert.throws(()=>replay(batch,{approved:true,key:'S6:v1',room:'Cedar'}));
  assert.throws(()=>reconcile({...batch,complete:'yes'}));
  const {complete,...unconfirmed}=studioBatch('missing');
  assert.equal(reconcile(unconfirmed).status,'incomplete');
  assert.throws(()=>replay(unconfirmed,{approved:true,key:'S6:v1',room:'Cedar'}));
  assert.ok(query(unconfirmed).every(row=>row.verified===null));
  assert.throws(()=>investigate('partial',1));
  assert.throws(()=>investigate('swapped',1));
});

test('SQL and the matcher withhold the entire report for each unverified delivery',()=>{
  for (const mutate of [
    b=>b.calendar.push(b.calendar[0]), b=>b.receipts.push({...b.receipts[0],ok:false}),
    b=>b.calendar[0].version++, b=>b.receipts[1].version++, b=>b.receipts.pop(),
    b=>b.calendar.push({...b.calendar[0],id:'S9'}), b=>b.receipts.push({...b.receipts[1],id:'S0'}),
    b=>b.complete=false
  ]) {
    const batch=studioBatch('clean');
    mutate(batch);
    assert.notEqual(reconcile(batch).status,'clear');
    assert.ok(query(batch).every(row=>row.verified===null));
  }
});

test('replaying the first of two approved recoveries never duplicates a calendar entry',()=>{
  const batch=studioBatch('missing');
  batch.calendar.pop();
  batch.receipts.splice(4);
  const one={key:'S5:v1',room:'Birch',approved:true};
  const two={key:'S6:v1',room:'Cedar',approved:true};
  const restored=replay(replay(batch,one),two);
  const repeated=replay(restored,one);
  assert.equal(repeated.calendar.length,6);
  assert.equal(repeated.receipts.length,7);
  assert.deepEqual(repeated.recoveries,restored.recoveries);
  assert.equal(reconcile(repeated).status,'clear');
});

test('placeholder build values cannot establish approval or deployment identity',()=>{
  for (const id of [true,{},[],17,'  ',' build.42 '])
    assert.equal(assessRelease({...reference,reviewed:id,proposed:id,observed:id}).outcome,'Hold release');
});


test('each architecture decision opens its own working counterexample',()=>{
  const failAt={context:'Source authority', agents:'Tool scope', tools:'Tool scope',
    verification:'Release approval',release:'Canary'};
  for (const [key,item] of Object.entries(architecture)) {
    const url=new URL(item.href,'https://simplyharbans.github.io/ai-engineering/');
    assert.equal(url.pathname+url.hash,'/ai-engineering/#walkthrough');
    const report=simulate({...defaults,...Object.fromEntries(url.searchParams)});
    assert.equal(report.checks.find(c=>c.status==='Hold').stage,failAt[key]);
  }
});
