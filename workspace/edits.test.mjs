import test from 'node:test';
import assert from 'node:assert/strict';
import {demoRequest, guestEdits} from './demo.mjs';
import {makeAdapter} from './adapter.mjs';

const storage=()=>{
  const data=new Map();
  return {
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,String(value)),
    removeItem:key=>data.delete(key),
  };
};

// Exercise the actual routes and event handlers against a small form stub.
// The Chromium suite checks the complete journey separately.
test('guest navigation keeps drafts separate from signed-off case data',async()=>{
  globalThis.localStorage=storage();
  globalThis.sessionStorage=storage();
  const api=makeAdapter('guest');
  let c=await api.createCase({...demoRequest,date:'2032-09-10',requestId:crypto.randomUUID(),reviewed:true});
  const act=async(type,fields={})=>(c=await api.action(c.id,{type,revision:c.revision,...fields}));
  await act('quote',{roomId:'cedar'});
  await act('approve',{quoteId:c.quote.id,acceptedBy:'Northbound'});
  await act('book',{quoteId:c.quote.id,operationId:crypto.randomUUID()});
  await act('reconcile',{registerOre:54000,invoiceOre:54000});
  const handlers={};
  const app={addEventListener(name,handler){handlers[name]=handler;},querySelectorAll:()=>[close]};
  const close={disabled:false,dataset:{}};
  const warning={hidden:true},detail={open:false};
  const form={
    elements:{register:{value:'540.00'},invoice:{value:'539.99'}},
    closest:selector=>selector==='details'?detail:null,
  };
  const elements={app,announcer:{},'billing-form':form,'billing-edits':warning};
  globalThis.FormData=class {
    constructor(form){return Object.entries(form.elements).map(([name,input])=>[name,input.value]);}
  };
  globalThis.document={
    querySelector:sel=>sel==='meta[name=runtime]'?{content:'guest'}:null,
    getElementById:id=>elements[id]??null,
    querySelectorAll:()=>[],
  };
  globalThis.window={addEventListener(name,handler){handlers[name]=handler;},scrollTo(){}};
  globalThis.location={hash:'#/demo/'+c.id};
  await import('./app.mjs?guest-edits');
  assert.match(app.innerHTML,/href="\.\.\/#demos"/);
  assert.match(app.innerHTML,/href="\.\.\/port-call\/">Logistics/);
  for(const file of ['adapter.mjs','evidence/guided-browser.cjs','evidence/acceptance']){
    assert.ok(app.innerHTML.includes('/main/workspace/'+file));
  }
  handlers.input({target:{closest:selector=>selector==='#billing-form'?form:null}});
  assert.equal(close.disabled,true);
  form.elements.invoice.value='540.00';
  close.disabled=false;
  location.hash='#/case/'+c.id;
  await handlers.hashchange();
  assert.equal(form.elements.invoice.value,'539.99');
  assert.equal(close.disabled,true);
  assert.equal(detail.open,true);
  assert.equal((await api.getCase(c.id)).billing.invoiceOre,54000);

  // A comparison in another tab invalidates the older local edit.
  await act('reconcile',{registerOre:33000,invoiceOre:33000});
  await handlers.hashchange();
  assert.equal(guestEdits(c.id),null);

  guestEdits('new',{requestId:crypto.randomUUID(),fields:{title:'Unsaved rehearsal',reviewed:true}});
  location.hash='#/new';
  await handlers.hashchange();
  assert.match(app.innerHTML,/value="Unsaved rehearsal"/);
  assert.doesNotMatch(app.innerHTML,/name="reviewed"[^>]*checked/);
  await handlers.click({target:{closest:sel=>sel==='[data-action]'?{dataset:{action:'clear-request'}}:null}});
  assert.equal(guestEdits('new'),null);
  assert.doesNotMatch(app.innerHTML,/Unsaved rehearsal/);
  assert.equal((await api.workspace()).cases.length,1);
});
