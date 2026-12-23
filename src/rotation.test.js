import { expect, it } from 'vitest'
import { proposeLineup, waitingByPriority } from './rotation'

const person = (id, ...instruments) => ({ id, name: 'Sam', available: true, instruments })
const slot = (id, name, required = true) => ({ id, name, required })
const completed = (number, ...people) => ({ number, lineup: people.map(musician => ({ musician })) })

it('reassigns a chain of flexible players to avoid a repeat and fill every required role', () => {
  const a = person(1, 'Guitar', 'Bass')
  const b = person(2, 'Bass', 'Drums')
  const c = person(3, 'Guitar')
  const recent = person(4, 'Drums')
  const session = {
    stage: [slot(1, 'Guitar'), slot(2, 'Bass'), slot(3, 'Drums')],
    roster: [recent, a, b, c],
    history: [completed(1, recent)],
  }
  expect(proposeLineup(session)).toEqual({
    number: 2,
    lineup: [
      { musician: c, instrument: 'Guitar', slotId: 1 },
      { musician: a, instrument: 'Bass', slotId: 2 },
      { musician: b, instrument: 'Drums', slotId: 3 },
    ],
    canPlay: true,
    missing: [],
  })
})

it('uses the earlier compatible pair even when a later specialist would be easier to place', () => {
  const session = {
    stage: [slot(1, 'Guitar'), slot(2, 'Bass')],
    roster: [person(1, 'Guitar', 'Bass'), person(2, 'Guitar'), person(3, 'Bass')],
    history: [],
  }
  expect(proposeLineup(session).lineup.map(item => item.musician.id)).toEqual([2, 1])
})

it('keeps a required slot covered before an optional slot, moving a flexible player when possible', () => {
  const flexible = person(1, 'Bass', 'Vocals')
  const specialist = person(2, 'Bass')
  const session = {
    stage: [slot(1, 'Vocals', false), slot(2, 'Bass')],
    roster: [flexible],
    history: [],
  }
  expect(proposeLineup(session)).toMatchObject({
    lineup: [{ musician: flexible, slotId: 2 }], canPlay: true, missing: [],
  })
  const full = proposeLineup({ ...session, roster: [flexible, specialist] })
  expect(full.lineup.map(item => item.musician.id)).toEqual([1, 2])
})

it('keeps the fairest group across optional and required roles', () => {
  const session = {
    stage: [slot(1, 'Bass'), slot(2, 'Guitar', false)],
    roster: [person(1, 'Bass', 'Guitar'), person(2, 'Bass'), person(3, 'Guitar')],
    history: [],
  }
  expect(proposeLineup(session).lineup.map(item => item.musician.id)).toEqual([2, 1])
})

it('distinguishes repeated slots and names, excludes absent musicians and lists each unmet requirement', () => {
  const a = person(1, 'Guitar', 'Bass')
  const b = person(2, 'Guitar')
  const unavailable = { ...person(3, 'Bass'), available: false }
  const session = {
    stage: [
      slot(1, 'Guitar'), slot(2, 'Guitar'), slot(3, 'Bass'), slot(4, 'Bass'),
      slot(5, 'Keys'), slot(6, 'Vocals', false),
    ],
    roster: [a, b, unavailable],
    history: [],
  }
  expect(proposeLineup(session)).toMatchObject({
    lineup: [{ musician: a, slotId: 1 }, { musician: b, slotId: 2 }],
    missing: ['Bass', 'Bass', 'Keys'],
    canPlay: false,
  })
})

it('blocks an empty lineup even if all roles are optional', () => {
  const session = { stage: [slot(1, 'Vocals', false)], roster: [], history: [] }
  expect(proposeLineup(session)).toMatchObject({ lineup: [], missing: [], canPlay: false })
})

it('ranks first turns, oldest last appearance and registration order without changing session state', () => {
  const [a, b, c, d] = [1, 2, 3, 4].map(id => person(id, 'Bass'))
  const session = {
    stage: [slot(1, 'Bass'), slot(2, 'Bass')],
    roster: [a, b, c, d],
    queue: [3, 2, 1, 4],
    history: [completed(3, a), completed(2, b, c), completed(1, a, b)],
  }
  const before = structuredClone(session)
  const first = proposeLineup(session)
  expect(first.lineup.map(item => item.musician.id)).toEqual([4, 2])
  expect(proposeLineup(session)).toEqual(first)
  expect(session).toEqual(before)
})

it('orders waiting musicians by first turn, oldest last set and registration, independent of queue order', () => {
  const [recent, tiedA, tiedB, selected, first] = [1, 2, 3, 4, 5].map(id => person(id, 'Bass'))
  const session = {
    stage: [slot(1, 'Bass')],
    roster: [recent, tiedA, tiedB, selected, first],
    queue: [3, 2, 1, 5, 4],
    history: [completed(3, recent), completed(2, tiedA, tiedB), completed(1, recent)],
  }
  const before = structuredClone(session)
  const proposal = proposeLineup(session)
  const waiting = waitingByPriority(session)
  expect(waiting).toEqual([first, tiedA, tiedB, recent])
  expect(waitingByPriority(session)).toEqual(waiting)
  expect(proposeLineup(session)).toEqual(proposal)
  expect(session).toEqual(before)
})

it('excludes partial picks and keeps same-named musicians waiting even without a compatible slot', () => {
  const selected = person(1, 'Bass')
  const waiting = person(2, 'Guitar', 'Keys')
  const unavailable = { ...person(3, 'Drums'), available: false }
  const removed = person(4, 'Drums')
  const session = {
    stage: [slot(1, 'Bass'), slot(2, 'Drums')],
    roster: [selected, waiting, unavailable],
    history: [completed(1, person(2, 'Vocals'), removed)],
  }
  expect(waitingByPriority(session)).toEqual([waiting])
  expect(waitingByPriority({ ...session, stage: [slot(2, 'Drums')] })).toEqual([selected, waiting])
})

it('uses the captured lineup while playing or paused despite stage and roster edits', () => {
  const onStage = person(1, 'Bass')
  const edited = { ...person(1, 'Keys'), name: 'Alex' }
  const waiting = person(2, 'Guitar')
  const session = {
    stage: [slot(2, 'Guitar')],
    roster: [edited, waiting],
    activeSet: { number: 1, lineup: [{ musician: onStage, instrument: 'Bass', slotId: 1 }] },
    history: [],
  }
  const before = structuredClone(session)
  expect(waitingByPriority(session)).toEqual([waiting])
  expect(session).toEqual(before)
})
