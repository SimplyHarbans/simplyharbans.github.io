import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { examples, reconcile } from './identity.mjs'
import { defaults, simulate } from './ai-engineering/decision.mjs'

test('Three musicians have three different rows but only two destinations', () => {
  const { eligible, links } = examples.collision
  assert.deepEqual(eligible, ['A', 'B', 'C'])
  assert.deepEqual(links, [['A', '1'], ['B', '1'], ['C', '3']])
  assert.equal(links.length, eligible.length)
  assert.equal(new Set(links.map(([, id]) => id)).size, 2)

  assert.deepEqual(reconcile({ eligible, links }), {
    rows: [
      { source: 'A', ids: ['1'], status: 'Shared target' },
      { source: 'B', ids: ['1'], status: 'Shared target' },
      { source: 'C', ids: ['3'], status: 'Matched' }
    ],
    repeats: 0,
    ready: false
  })
})

test('A fourth row repeating the bass player’s link leaves all three matches intact', () => {
  const clean = reconcile(examples.clean)
  assert.deepEqual(clean, {
    rows: [
      { source: 'A', ids: ['1'], status: 'Matched' },
      { source: 'B', ids: ['2'], status: 'Matched' },
      { source: 'C', ids: ['3'], status: 'Matched' }
    ],
    repeats: 0,
    ready: true
  })
  assert.deepEqual(examples.replay.links, [...examples.clean.links, ['B', '2']])
  assert.deepEqual(reconcile(examples.replay), { ...clean, repeats: 1 })
})

test('Swapping the drummer and bass player still passes the one-to-one check', () => {
  const swapped = reconcile({
    eligible: ['A', 'B', 'C'],
    links: [['A', '2'], ['B', '1'], ['C', '3']]
  })
  assert.equal(swapped.ready, true)
  assert.deepEqual(swapped.rows.map(row => row.status), ['Matched', 'Matched', 'Matched'])

  const tempoByAccount = new Map([['1', 72], ['2', 96]])
  const drummer = swapped.rows.find(row => row.source === 'A')
  assert.equal(tempoByAccount.get(drummer.ids[0]), 96)
})

// Use the settings readers get from the links, including any overrides of the defaults.
const note = readFileSync(new URL('./content/blog/0006-one-good-run.md', import.meta.url), 'utf8')
const page = 'https://simplyharbans.github.io/blog/one-good-run/'
const links = [...note.matchAll(/\]\(([^)]+#walkthrough)\)/g)].map(([, href]) => new URL(href, page))

function walkthrough(events, logic) {
  const link = links.find(({ searchParams }) =>
    searchParams.get('events') === events && searchParams.get('logic') === logic)
  assert.ok(link, `Missing walkthrough for ${events} with ${logic} logic`)
  assert.equal(link.origin + link.pathname, 'https://simplyharbans.github.io/ai-engineering/')
  return simulate({ ...defaults, ...Object.fromEntries(link.searchParams) })
}

const ordered = [
  ['A', 1, 'returned'], ['A', 2, 'cleared'],
  ['B', 1, 'returned'], ['B', 2, 'cleared'], ['B', 3, 'held']
]
const delayed = [...ordered.slice(0, 3), ordered[4], ordered[3]]

test('Ordered arrivals pass forecast accuracy while two regression cases fail', () => {
  const run = walkthrough('ordered', 'arrival')
  assert.deepEqual(run.stream, ordered)
  assert.deepEqual(run.units, ['A'])
  assert.equal(run.checks.find(c => c.stage === 'Forecast accuracy')?.status, 'Pass')
  assert.equal(run.suite.filter(c => c.pass).length, 3)
  assert.deepEqual(run.suite.filter(c => !c.pass), [
    { name: 'Late clearance', actual: ['A', 'B'], want: ['A'], pass: false },
    { name: 'Replayed clearance', actual: ['A', 'B'], want: ['A'], pass: false }
  ])
  assert.equal(run.checks.find(c => c.status === 'Hold')?.stage, 'Regression suite')
  assert.equal(run.decision, 'Hold release')
})

test('Moving the clearance behind the hold makes arrival logic offer B', () => {
  const run = walkthrough('delayed', 'arrival')
  assert.deepEqual(run.stream, delayed)
  assert.deepEqual(run.units, ['A', 'B'])
  assert.equal(run.checks.find(c => c.status === 'Hold')?.stage, 'Forecast accuracy')
  assert.equal(run.decision, 'Hold release')
})

test('Per-unit versions preserve the hold on the same delayed input', () => {
  const run = walkthrough('delayed', 'version')
  assert.deepEqual(run.stream, delayed)
  assert.deepEqual(run.units, ['A'])
  assert.equal(run.suite.length, 5)
  assert.ok(run.suite.every(c => c.pass))
  assert.equal(run.decision, 'Expand canary')
  assert.deepEqual(simulate({ ...run.config, events: 'ordered' }).units, ['A'])
})

test('Missing B’s clearance leaves the forecast unknown even with five passing tests', () => {
  const run = walkthrough('gap', 'version')
  assert.deepEqual(run.stream, delayed.slice(0, -1))
  assert.equal(run.units, null)
  assert.equal(run.suite.length, 5)
  assert.ok(run.suite.every(c => c.pass))
  assert.equal(run.checks.find(c => c.status === 'Hold')?.stage, 'Event completeness')
  assert.equal(run.decision, 'Hold release')
})
