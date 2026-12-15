import test from 'node:test';
import assert from 'node:assert/strict';
import {makeAdapter} from './adapter.mjs';
import {demoRequest} from './demo.mjs';
import {rehearsal} from './intake-replay.mjs';

Object.defineProperty(globalThis,"navigator",{value:{},configurable:true});

function freshDesk() {
  const records = new Map();
  globalThis.localStorage = {
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, String(value)),
  };
  return makeAdapter('guest');
}

const request = () => ({...demoRequest, reviewed:true, date:'2030-04-12', requestId:crypto.randomUUID()});

test('retrying a request compares normalized fields and rejects an actual change', async () => {
  const api = freshDesk();
  const data = {...request(), title:'  Morning rehearsal  ', message:'  Seven musicians  '};
  const saved = await api.createCase(data);
  assert.deepEqual(await api.createCase(data), saved);
  assert.equal(saved.title, 'Morning rehearsal');
  await assert.rejects(api.createCase({...data, people:8}), {code:'request_reused'});
  assert.equal((await api.workspace()).cases.length, 1);
});

test('a recorded intake must match the selected run, enquiry and proposed fields', async () => {
  const api = freshDesk();
  const input = {...request(), ...rehearsal(1,1), durationMinutes:90};
  for (const change of [
    {replay:{model:'0.5B', index:1}}, {replay:{model:'1.5B',index:9}},
    {message:'Different request'}, {people:5}, {start:'11:00'}, {stepFree:false},
  ]) {
    await assert.rejects(api.createCase({...input,...change}), {code:'invalid_replay'});
  }
  assert.equal((await api.workspace()).cases.length, 0);
  const saved = await api.createCase(input);
  assert.equal(saved.source, 'spring-ai');
  assert.equal(saved.durationMinutes, 90);
  assert.equal(saved.approval, null);
  assert.equal(saved.booking, null);
  await assert.rejects(api.createCase({...input, replay:undefined}), {code:'request_reused'});
});

test('sign-off rechecks the agreement even when a stale decision still says matched', async () => {
  const api = freshDesk();
  let c = await api.createCase(request());
  const act = async (type,fields={}) => (c=await api.action(c.id,{revision:c.revision,type,...fields}));
  await act('quote',{roomId:'cedar'});
  await act('approve',{quoteId:c.quote.id,acceptedBy:c.musician});
  await act('book',{quoteId:c.quote.id,operationId:crypto.randomUUID()});
  await act('reconcile',{registerOre:54000,invoiceOre:54000});
  const key = 'timbre.workspace.guest.v2';
  const saved = localStorage.getItem(key);
  for (const corrupt of [
    row => row.billing.invoiceOre--, row => row.billing.registerOre--,
    row => row.billing.approvedOre--, row => row.booking.amountOre--,
    row => row.approval.quoteId = 'obsolete',
  ]) {
    const db = JSON.parse(saved);
    corrupt(db.cases[0]);
    const before = JSON.stringify(db);
    localStorage.setItem(key,before);
    await assert.rejects(act('close'), {code:'invoice_hold'});
    assert.equal(localStorage.getItem(key),before);
  }
  localStorage.setItem(key,saved);
  await act('close');
  assert.equal(c.status,'CLOSED');
});
