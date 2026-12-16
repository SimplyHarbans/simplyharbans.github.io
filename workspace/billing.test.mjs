import test from 'node:test';
import assert from 'node:assert/strict';
import {differences, needsComparison, readBilling} from './billing.mjs';

test('editing either reviewed amount requires a new comparison until edits are reverted', () => {
  const saved = {registerOre: 54000, invoiceOre: 54000};
  for (const field of ['register', 'invoice']) {
    for (const value of ['', '330', '540.001', '0', '1000000']) {
      assert.equal(needsComparison(saved, {register: '540', invoice: '540.00', [field]: value}), true);
    }
  }
  assert.equal(needsComparison(saved, {register: '540.0', invoice: '540'}), false);
  assert.equal(needsComparison({registerOre: 0, invoiceOre: 0}, {register: '', invoice: '0'}), true);
  assert.deepEqual(readBilling({register: '247.50', invoice: '19.99'}), {registerOre: 24750, invoiceOre: 1999});
  assert.deepEqual(readBilling({register: '0', invoice: '999999.99'}), {registerOre: 0, invoiceOre: 99999999});
  assert.deepEqual(readBilling({register: '-1', invoice: '123.456'}), {registerOre: null, invoiceOre: null});
});

test('each held amount shows its direction relative to the agreement', () => {
  const compare = (registerOre, invoiceOre) => differences({registerOre, invoiceOre, approvedOre: 54000});
  assert.deepEqual(compare(null, null), []);
  assert.deepEqual(compare(54000, 54000), []);
  assert.deepEqual(compare(33000, 33000), [{label:'Both records', deltaOre:-21000}]);
  assert.deepEqual(compare(54001, 54000), [{label:'Studio register', deltaOre:1}]);
  assert.deepEqual(compare(54000, 33000), [{label:'Invoice', deltaOre:-21000}]);
  assert.deepEqual(compare(33000, 56000), [
    {label:'Studio register', deltaOre:-21000}, {label:'Invoice', deltaOre:2000}
  ]);
});

test('NOK amounts accept at most two decimal places and reject scientific notation', () => {
  const saved = {registerOre:54000, invoiceOre:54000};
  for (const value of ['540.0000000001', '540.000', '54e1', '0x21c', undefined]) {
    const fields = {register:'540', invoice:value};
    assert.equal(readBilling(fields).invoiceOre, null);
    assert.equal(needsComparison(saved, fields), true);
  }
  assert.deepEqual(readBilling({register:'.05', invoice:'7.5'}), {registerOre:5, invoiceOre:750});
});
