import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {reviewRoutes, simulateRecovery} from './ai-engineering/routes.mjs';

const both = ['North', 'West'];
for (const [order, survivor] of [['north', 'West'], ['west', 'North']]) {
  test(`arrival order cannot decide which route keeps a stop (${order} first)`, () => {
    const stop = reviewRoutes({key: 'stop', order});
    assert.deepEqual(stop.different, [survivor]);
    assert.deepEqual(stop.same, [survivor]);
    assert.equal(stop.passed, 0);

    const operator = reviewRoutes({key: 'operator', order});
    assert.deepEqual(operator.different, both);
    assert.deepEqual(operator.same, [survivor]);
    assert.deepEqual(operator.checks.map(c => c.pass), [true, false, false, true, false, false]);
    assert.equal(operator.passed, 2);

    const route = reviewRoutes({key: 'route', order});
    assert.deepEqual(route.different, both);
    assert.deepEqual(route.same, both);
    assert.ok(route.checks.every(c => c.pass));
    assert.equal(route.passed, 6);
    for (const result of [stop, operator, route]) {
      assert.equal(result.total, 6);
      assert.equal(new Set(result.checks.map(c => c.name)).size, 6);
    }
  });
}

// Run the same contract as database writes using each proposed uniqueness
// constraint. Use literal expected records rather than importing the fixtures.
test('SQLite agrees on all six checks for every key and arrival order', () => {
  for (const [key, columns] of [['stop', 'stop'], ['operator', 'stop, operator'], ['route', 'stop, route']]) {
    const db = new DatabaseSync(':memory:');
    try {
      db.exec(`CREATE TABLE schedule (
        stop TEXT NOT NULL, route TEXT NOT NULL, operator TEXT NOT NULL,
        PRIMARY KEY (${columns})
      )`);
      const write = db.prepare("INSERT OR REPLACE INTO schedule VALUES ('Pier 7', ?, ?)");
      const remove = db.prepare("DELETE FROM schedule WHERE stop='Pier 7' AND " +
        ({stop: '1', operator: "operator='A'", route: "route='West'"})[key]);
      const read = db.prepare('SELECT route, operator FROM schedule ORDER BY route, operator');
      const operations = {
        N: () => write.run('North', 'A'),
        W: () => write.run('West', 'B'),
        S: () => write.run('West', 'A'),
        X: () => remove.run(),
        R: () => write.run('North', 'C')
      };
      for (const [order, sequences] of [
        ['north', ['NW', 'NS', 'SN', 'NWN', 'NSX', 'NWR']],
        ['west',  ['WN', 'SN', 'NS', 'WNW', 'SNX', 'WNR']]
      ]) {
        const expected = ['NorthA WestB', 'NorthA WestA', 'NorthA WestA',
          'NorthA WestB', 'NorthA', 'NorthC WestB'];
        const result = reviewRoutes({key, order});
        sequences.forEach((sequence, i) => {
          db.exec('DELETE FROM schedule');
          for (const operation of sequence) operations[operation]();
          const rows = read.all();
          const actual = rows.map(row => row.route + row.operator).join(' ');
          assert.equal(result.checks[i].pass, actual === expected[i],
            `${key} / ${order} / ${result.checks[i].name}`);
          if (i < 2) assert.deepEqual(rows.map(row => row.route), i ? result.same : result.different);
        });
      }
    } finally {
      db.close();
    }
  }
});

test('unknown settings cannot select a working key by accident', () => {
  for (const key of ['both', '', null, undefined, ['route']]) {
    assert.throws(() => reviewRoutes({key, order: 'north'}), RangeError);
  }
  for (const order of ['NORTH', '', null, undefined, ['west']]) {
    assert.throws(() => reviewRoutes({key: 'route', order}), RangeError);
  }
});

test('the next write after rollback erases an unrelated link, in either arrival order', () => {
  const snapshot = rows => rows.map(row => [row.stop, row.route, row.operator, row.minute]);
  const original = [['Pier 7', 'North', 'A', 600], ['Pier 7', 'West', 'A', 660]];
  for (const [order, delayed, other, minute] of [
    ['north', 'West', 'North', 675],
    ['west', 'North', 'West', 615]
  ]) {
    const rollback = simulateRecovery({order, writer: 'rollback'});
    const forward = simulateRecovery({order, writer: 'forward'});
    assert.deepEqual(snapshot(rollback.before), original);
    assert.deepEqual(snapshot(forward.before), original);
    assert.deepEqual(rollback.update, forward.update);
    assert.deepEqual(snapshot(rollback.after), [['Pier 7', delayed, 'A', minute]]);
    assert.deepEqual(rollback.lost.map(row => row.route), [other]);
    assert.deepEqual(snapshot(forward.after), original.map(row =>
      row[1] === delayed ? ['Pier 7', delayed, 'A', minute] : row));
    assert.deepEqual(forward.lost, []);
  }
});

test('SQLite confirms the four recovery outcomes against the same committed rows', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE schedule (
      stop TEXT NOT NULL, route TEXT NOT NULL, minute INTEGER NOT NULL,
      PRIMARY KEY (stop, route)
    );
    INSERT INTO schedule VALUES ('Pier 7', 'North', 600), ('Pier 7', 'West', 660);`);
    const read = db.prepare('SELECT route, minute FROM schedule ORDER BY route');
    const snapshot = () => read.all().map(({route, minute}) => [route, minute]);
    for (const [order, route] of [['north', 'West'], ['west', 'North']]) {
      for (const writer of ['rollback', 'forward']) {
        db.exec('SAVEPOINT start');
        const result = simulateRecovery({order, writer});
        assert.deepEqual(result.before.map(row => [row.route, row.minute]), snapshot());
        if (writer === 'rollback') {
          db.prepare("DELETE FROM schedule WHERE stop = 'Pier 7' AND route <> ?").run(route);
        }
        db.prepare("UPDATE schedule SET minute = minute + 15 WHERE stop = 'Pier 7' AND route = ?").run(route);
        assert.deepEqual(result.after.map(row => [row.route, row.minute]), snapshot());
        db.exec('ROLLBACK TO start; RELEASE start');
      }
    }
  } finally {
    db.close();
  }
});

test('invalid recovery choices cannot silently opt into the safe writer', () => {
  for (const invalid of [null, undefined, false, 'all', ['forward']]) {
    assert.throws(() => simulateRecovery({order: 'north', writer: invalid}), RangeError);
    assert.throws(() => simulateRecovery({order: invalid, writer: 'forward'}), RangeError);
  }
});
