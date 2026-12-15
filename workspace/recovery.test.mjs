import test from 'node:test';
import assert from 'node:assert/strict';
import {makeAdapter} from './adapter.mjs';
import {demoRequest} from './demo.mjs';

// Two app instances share the guest adapter's storage. Deliver no storage
// events, so both controllers hold the original approved case when clicked.
// This checks the handlers and saved state, not layout or actual browser tabs.
test('a stale booking action cannot overwrite a pending attempt from another tab', async () => {
  const data = new Map();
  globalThis.localStorage = {getItem:key=>data.get(key)??null, setItem:(key,value)=>data.set(key,String(value))};
  const api = makeAdapter('guest');
  let current = await api.createCase({...demoRequest,date:'2032-09-10',requestId:crypto.randomUUID(),reviewed:true});
  current = await api.action(current.id,{type:'quote',revision:current.revision,roomId:'cedar'});
  current = await api.action(current.id,{type:'approve',revision:current.revision,quoteId:current.quote.id,acceptedBy:'Northbound'});
  const pending = () => JSON.parse(data.get('timbre.workspace.pending.guest.Guest coordinator') || '{}')[current.id];
  globalThis.location = {hash:'#/demo/'+current.id};
  globalThis.window = {addEventListener(){}};
  let app;
  globalThis.document = {
    querySelector: selector=>selector==='meta[name=runtime]'?{content:'guest'}:null,
    getElementById: id=>id==='app'?app:id==='announcer'?{}:null,
    querySelectorAll: ()=>[],
  };
  async function open(tab) {
    let click;
    const root = app = {addEventListener(type,handler){if(type==='click') click=handler;}};
    await import('./app.mjs?tab='+tab);
    assert.match(root.innerHTML,/Book & interrupt the reply/);
    return async action => {
      await click({target:{closest:selector=>selector==='[data-action]'?{dataset:{action}}:null}});
      return root.innerHTML;
    };
  }
  const a = await open('A'), b = await open('B');
  assert.match(await a('lost'),/Did the booking go through/);
  const original = await api.getCase(current.id);
  assert.equal(pending().operationId,original.booking.operationId);
  const stale = await b('lost');
  assert.match(stale,/Did the booking go through/);
  assert.ok(!stale.includes(original.booking.id));
  assert.equal(pending().operationId,original.booking.operationId);
  assert.match(await b('retry'),/The room is confirmed/);
  assert.equal(pending(),undefined);
  assert.match(await a('recover'),/The room is confirmed/);
  assert.deepEqual(await api.getCase(current.id),original);
});
