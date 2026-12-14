import assert from 'node:assert/strict';
import test from 'node:test';
import { compareHandoff, encodeHandoff, readHandoff, handoffSchedule } from './handoff.mjs';

const original = {
  schema: 'timbre.handoff.v1', bookingId: 'B-1A2B3C4D', room: 'Cedar', start: '10:00',
  approvedOre: 54000, recordedOre: 54000, invoiceOre: 54000, invoiceId: 'I-1A2B3C4D'
};
const link = json => '#handoff=' + Buffer.from(JSON.stringify(json)).toString('base64url');

test('only the bare workspace and its accessibility anchors select the sample', () => {
  for (const hash of ['', '#workspace', '#invoice-panel']) {
    assert.deepEqual(readHandoff(hash), {record:null,error:false});
    assert.deepEqual(readHandoff(hash,true), {record:null,error:true});
  }
  for (const hash of ['#handoff=', '#handoff=***', '#handoff=ew', '#handoff=YQ', '#handof=x',
    link(original)+'=', '#handoff='+'a'.repeat(1025), '#handoff=_w']) {
    assert.deepEqual(readHandoff(hash), {record:null,error:true});
  }
});

test('both room prices, start times and exact booking IDs survive the link', () => {
  for (const [room, amount] of [['Birch',33000], ['Cedar',54000]]) {
    for (const start of ['10:00','13:00']) {
      const record = {...original,room,start,approvedOre:amount,recordedOre:amount,invoiceOre:amount};
      const hash = link(record);
      assert.equal(encodeHandoff(record),hash);
      assert.deepEqual(readHandoff(hash,true),{record,error:false});
      const comparison = compareHandoff(record);
      assert.equal(comparison.matched,true);
      assert.equal(comparison.matchedOre,amount);
    }
  }
});

test('review holds two agreeing stale rows and the one-øre discrepancy', () => {
  for (const [recordedOre, invoiceOre, agree, difference] of [
    [33000,33000,true,'NOK 210.00 below quote'],
    [54000,54001,false,'NOK 0.01 above quote'],
    [54001,54000,false,'Invoice equals quote']
  ]) {
    const raw = {...original,recordedOre,invoiceOre};
    const before = JSON.stringify(raw);
    const result = compareHandoff(readHandoff(link(raw),true).record);
    assert.equal(result.rowsAgree,agree);
    assert.equal(result.matched,false);
    assert.equal(result.matchedOre,0);
    assert.equal(result.difference,difference);
    assert.equal(JSON.stringify(raw),before);
  }
});

test('invalid snapshots do not become unrelated recorded bookings', () => {
  for (const change of [{schema:'v2'}, {bookingId:'B-VALID'}, {invoiceId:'I-ABCDEF01'},
    {customer:'private'}, {room:'Other'}, {start:'16:00'}, {approvedOre:33000},
    {recordedOre:null}, {invoiceOre:-1}, {invoiceOre:'54000'}, {invoiceOre:3.1},
    {invoiceOre:100000000}, {invoiceId:undefined}]) {
    const row = {...original,...change};
    assert.deepEqual(readHandoff(link(row)),{record:null,error:true});
    assert.throws(() => compareHandoff(row));
  }
});

test('a formatted JSON snapshot is valid, duplicate price keys are ambiguous', () => {
  const pretty = JSON.stringify(original,null,2);
  const token = text => '#handoff=' + Buffer.from(text).toString('base64url');
  assert.deepEqual(readHandoff(token(pretty)).record, original);
  assert.equal(readHandoff(token(pretty.replace('{', '{"approvedOre":33000,'))).error,true);
});


const current = {...original, schema:'timbre.handoff.v2', date:'2026-12-18', durationMinutes:90,
  room:'Alder',start:'09:30',approvedOre:18000,recordedOre:18000,invoiceOre:18000};

test('version2 carries real dates, durations and all room prices while legacy stays compatible', () => {
  const examples = [
    current,
    {...current,room:'Birch',start:'14:30',approvedOre:24750,recordedOre:24750,invoiceOre:24750},
    {...current,room:'Cedar',start:'19:30',durationMinutes:180,approvedOre:81000,recordedOre:81000,invoiceOre:81000},
    {...current,room:'Cedar',start:'22:00',durationMinutes:60,date:'2028-02-29',approvedOre:27000,recordedOre:27000,invoiceOre:27000},
  ];
  for (const record of examples) {
    assert.deepEqual(readHandoff(encodeHandoff(record),true),{record,error:false});
    const result=compareHandoff(record);
    assert.equal(result.reviewed,true);assert.equal(result.matched,true);assert.equal(result.matchedOre,record.approvedOre);
    assert.equal(handoffSchedule(record).duration,record.durationMinutes+' minutes');
    assert.match(handoffSchedule(record).date,new RegExp(record.date.slice(0,4)));
  }
  assert.equal(readHandoff(encodeHandoff(original)).record.schema,'timbre.handoff.v1');
  assert.equal(handoffSchedule(original).duration,'120 minutes');
  assert.match(handoffSchedule(original).date,/Not included/);
});

test('an unreviewed reservation is carried without inventing finance values or a hold', () => {
  const record={...current,recordedOre:null,invoiceOre:null};
  assert.deepEqual(readHandoff(encodeHandoff(record)).record,record);
  const result=compareHandoff(record);
  assert.equal(result.reviewed,false);assert.equal(result.matched,false);assert.equal(result.matchedOre,0);
  assert.equal(result.difference,'Not reviewed');
  assert.match(result.reason,/No finance amounts have been reviewed/);
});

test('version2 still holds two matching amounts when both differ from the accepted price', () => {
  const record={...current,recordedOre:33000,invoiceOre:33000};
  const result=compareHandoff(readHandoff(encodeHandoff(record)).record);
  assert.equal(result.reviewed,true);assert.equal(result.rowsAgree,true);assert.equal(result.matched,false);
  assert.equal(result.difference,'NOK 150.00 above quote');
  assert.equal(result.matchedOre,0);
});

test('version2 rejects impossible dates, unavailable duration boundaries, invented prices and partial finance', () => {
  for (const change of [
    {date:'2026-02-29'},{date:'2026-04-31'},{date:'2026-13-01'},{date:'18/12/2026'},
    {start:'07:30'},{start:'22:30',durationMinutes:60,approvedOre:12000},{start:'09:15'},
    {durationMinutes:45},{durationMinutes:150},{room:'Other'},{approvedOre:18001},
    {recordedOre:null},{invoiceOre:null},{recordedOre:1.5},{invoiceOre:-1},
    {invoiceId:'I-00000000'},{bookingId:'B-INVALID'},{customer:'Not in this projection'},
  ]) {
    const record={...current,...change};
    assert.deepEqual(readHandoff(link(record)),{record:null,error:true});
    assert.throws(()=>encodeHandoff(record));
  }
});

test('version2 keeps duplicate keys and handoff truncation fail-closed', () => {
  const pretty=JSON.stringify(current,null,2);
  const token=text=>'#handoff='+Buffer.from(text).toString('base64url');
  assert.deepEqual(readHandoff(token(pretty)).record,current);
  assert.equal(readHandoff(token(pretty.replace('{','{"durationMinutes":120,'))).error,true);
  assert.equal(readHandoff(encodeHandoff(current).slice(0,-4),true).error,true);
});
