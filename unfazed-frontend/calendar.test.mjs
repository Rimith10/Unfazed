import test from 'node:test'
import assert from 'node:assert/strict'
import {
  dateKey,
  groupAvailable,
  monthCells,
  monthOffset,
} from './src/pages/calendar.js'
import { workspaceView, upcoming } from './src/pages/workspace.js'

test('Indian midnight, past and duplicate slots', () => {
  const now = Date.parse('2026-12-21T18:29:00Z')
  const next = Date.parse('2026-12-21T18:30:00Z')
  assert.equal(dateKey(next,'America/New_York'), '2026-12-21')
  assert.equal(dateKey(now,'Asia/Kolkata'), '2026-12-21')
  assert.equal(dateKey(next,'Asia/Kolkata'), '2026-12-22')
  assert.deepEqual(groupAvailable([next, next, now, now - 1, NaN], now,'Asia/Kolkata'), {
    '2026-12-22': [next],
  })
})
test('Month boundaries and Gregorian leap years', () => {
  assert.equal(monthOffset('2026-12', 1), '2027-01')
  assert.equal(monthOffset('2027-01', -1), '2026-12')
  assert.equal(monthCells('2028-02').filter(Boolean).length, 29)
  assert.equal(monthCells('2027-02').filter(Boolean).length, 28)
  assert.equal(monthCells('2026-12')[0], null)
  assert.equal(monthCells('2026-12')[1], '2026-12-01')
})
test('Existing deep links retain their destination and role separation', () => {
  for (const [hash, therapist, expected] of [
    ['#agenda-mira', false, 'appointments'],
    ['#billing-mira', false, 'billing'],
    ['#c123', true, 'clients'],
    ['#hours', true, 'hours'],
    ['#hours', false, 'overview'],
    ['#messages', true, 'messages'],
    ['#account', false, 'account'],
    ['', true, 'overview'],
  ])
    assert.equal(workspaceView(hash, therapist), expected)
  assert.equal(upcoming({ status: 'confirmed', time: 1001 }, 1000), true)
  assert.equal(upcoming({ status: 'cancelled', time: 1001 }, 1000), false)
  assert.equal(upcoming({ status: 'reserved', time: 1000 }, 1000), false)
})
test('Reviews are therapist-only and in-progress sessions stay available',()=>{
  assert.equal(workspaceView('#reviews',true),'reviews')
  assert.equal(workspaceView('#reviews',false),'overview')
  assert(upcoming({status:'confirmed',time:1000,duration:45},2000))
  assert(!upcoming({status:'confirmed',time:1000,duration:45},2701000))
})
