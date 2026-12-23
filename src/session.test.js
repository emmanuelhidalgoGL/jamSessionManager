import { expect, it } from 'vitest'
import { proposeLineup, waitingByPriority } from './rotation'
import { captureSet, sessionReducer, waitingMusicians } from './session'

const start = () => sessionReducer(null, { type: 'start' })
const register = (session, name, instruments = ['Bass']) =>
  sessionReducer(session, { type: 'registerMusician', name, instruments })

it('creates a fresh default stage for each event', () => {
  const { stage } = start()
  expect(stage.map(slot => [slot.name, slot.required])).toEqual([
    ['Drums', true], ['Guitar', true], ['Bass', true], ['Vocals', false],
  ])
  expect(start().stage[0]).not.toBe(stage[0])
})

it('captures the initial set duration and isolates a playing set from upcoming edits', () => {
  let session = start()
  session.activeSet = captureSet(session.stage)
  session.activeSet.stage.forEach((slot, index) => {
    expect(slot).not.toBe(session.stage[index])
  })
  const playing = structuredClone(session.activeSet)
  expect(playing.durationMs).toBe(720_000)
  expect(playing.stage).toEqual(session.stage)

  function edit(action) {
    session = sessionReducer(session, action)
    expect(session.activeSet).toEqual(playing)
  }
  edit({ type: 'toggle', id: session.stage[0].id })
  edit({ type: 'add', name: 'Saxophone', required: true })
  edit({ type: 'add', name: 'Trumpet', required: false })
  edit({ type: 'remove', id: session.stage.at(-2).id })
  const next = captureSet(session.stage)
  expect(next.stage.map(slot => [slot.name, slot.required])).toEqual([
    ['Drums', false], ['Guitar', true], ['Bass', true], ['Vocals', false], ['Trumpet', false],
  ])
})

it('rejects blank names and protects default slots from removal', () => {
  const session = start()
  expect(sessionReducer(session, { type: 'add', name: '   ' })).toEqual(session)
  expect(sessionReducer(session, { type: 'remove', id: session.stage[0].id })).toEqual(session)
})

it('discards all session data on end, including a populated roster, queue and history', () => {
  const session = start()
  const populated = {
    ...session,
    roster: [{ id: 42 }],
    queue: [42],
    history: [captureSet(session.stage)],
    activeSet: captureSet(session.stage),
  }
  const ended = sessionReducer(populated, { type: 'end' })
  expect(ended).toBeNull()
  expect(sessionReducer(ended, { type: 'start' })).toMatchObject({
    roster: [], queue: [], history: [], activeSet: null, stage: session.stage,
  })
})

it('registers one queue entry per person and never recycles a removed ID', () => {
  const first = register(start(), '  Max ', [' Bass', 'Guitar ', 'Bass', ' ', 'Violin'])
  const second = register(first, 'Max')
  const [a, b] = second.roster
  expect(a).toEqual({ id: a.id, name: 'Max', available: true, instruments: ['Bass', 'Guitar', 'Violin'] })
  expect(b.id).not.toBe(a.id)
  expect(first.queue).toEqual([a.id])
  expect(second.queue).toEqual([a.id, b.id])
  expect(waitingMusicians(second)).toEqual([a, b])

  const removed = sessionReducer(second, { type: 'removeMusician', id: b.id })
  expect(removed.roster).toEqual([a])
  expect(removed.queue).toEqual([a.id])
  const next = register(removed, 'Max')
  expect(new Set([a.id, b.id, next.roster[1].id]).size).toBe(3)
  expect(sessionReducer(next, { type: 'setAvailability', id: b.id, available: true })).toBe(next)
})

it.each([
  ['   ', ['Bass']],
  ['Max', []],
  ['Max', [' ', '']],
])('rejects invalid registration and edit with %j and %j', (name, instruments) => {
  const session = register(start(), 'Jo')
  const original = structuredClone(session)
  expect(register(session, name, instruments)).toBe(session)
  const action = { type: 'editMusician', id: session.roster[0].id, name, instruments }
  expect(sessionReducer(session, action)).toBe(session)
  expect(session).toEqual(original)
})

it('preserves participation and captured lineups through edits, absences, return and removal', () => {
  let session = register(register(start(), 'Jo'), 'Jo')
  const [a, b] = session.roster
  session.activeSet = { ...captureSet(session.stage), lineup: [a, b] }
  session.history = [{ ...captureSet(session.stage), lineup: [a] }]
  const original = structuredClone(session)

  function change(action) {
    session = sessionReducer(session, { ...action, id: a.id })
    expect(session.activeSet).toEqual(original.activeSet)
    expect(session.history).toEqual(original.history)
  }

  change({ type: 'setAvailability', available: false })
  change({ type: 'setAvailability', available: false })
  change({ type: 'editMusician', name: '  Jo R ', instruments: ['Drums ', ' Vocals'] })
  expect(session.roster).toEqual([
    { id: a.id, available: false, name: 'Jo R', instruments: ['Drums', 'Vocals'] }, b,
  ])
  expect(session.queue).toEqual([b.id])
  expect(waitingMusicians(session)).toEqual([b])
  change({ type: 'setAvailability', available: true })
  change({ type: 'setAvailability', available: true })
  expect(session.roster.map(person => person.id)).toEqual([a.id, b.id])
  expect(session.queue).toEqual([b.id, a.id])
  expect(waitingMusicians(session)).toEqual([b, { ...session.roster[0], available: true }])
  change({ type: 'removeMusician' })
  expect(session.roster).toEqual([b])
  expect(session.queue).toEqual([b.id])
})

function band() {
  let session = register(start(), 'Bassist A')
  session = register(session, 'Guitarist A', ['Guitar'])
  return register(session, 'Drummer A', ['Drums'])
}

const play = (session, proposal = proposeLineup(session)) =>
  sessionReducer(session, { type: 'play', proposal })
const complete = (session, number = session.activeSet.number) =>
  sessionReducer(session, { type: 'completeSet', number })

it('rechecks the live roster, participation and captured instruments before accepting a guest', () => {
  const live = register(play(band()), 'Guest', ['  bAsS ', 'Flute', 'Piano'])
  const join = { type: 'joinSet', activeSet: live.activeSet, id: 4, instrument: 'Flute' }
  for (const action of [
    { type: 'editMusician', id: 4, name: 'Guest', instruments: ['Piano'] },
    { type: 'setAvailability', id: 4, available: false },
    { type: 'removeMusician', id: 4 },
  ]) {
    const changed = sessionReducer(live, action)
    expect(sessionReducer(changed, join)).toBe(changed)
  }
  const removed = sessionReducer(live, { type: 'removeMusician', id: 1 })
  for (const instrument of ['bAsS', 'flute', 'Harp']) {
    expect(sessionReducer(removed, { ...join, instrument })).toBe(removed)
  }
  const joined = sessionReducer(live, join)
  expect(joined.activeSet.lineup).toHaveLength(4)
  expect(sessionReducer(joined, join)).toBe(joined)
  const again = { ...join, activeSet: joined.activeSet, instrument: 'Piano' }
  expect(sessionReducer(joined, again)).toBe(joined)
  const namesake = register(joined, 'Guest', ['FLUTE', 'Piano'])
  expect(sessionReducer(namesake, { ...again, id: 5, instrument: 'FLUTE' })).toBe(namesake)
  expect(sessionReducer(namesake, { ...again, id: 5 }).activeSet.lineup.at(-1).musician.id).toBe(5)
})

it('captures a guest for this set only and credits one turn on shared completion', () => {
  const previous = complete(play(band()))
  let session = play(previous)
  session = register(session, 'Before', ['Keys'])
  session = register(session, 'Guest', ['Flute', 'Bass'])
  session = register(session, 'Next bassist')
  const original = structuredClone(session)
  const { activeSet, roster } = session
  const joined = sessionReducer(session, { type: 'joinSet', activeSet, id: 5, instrument: 'Flute' })
  expect(session).toEqual(original)
  expect(joined.queue).toEqual(original.queue)
  expect(joined.history).toEqual(original.history)
  expect(waitingByPriority(joined).map(person => person.id)).toEqual([4, 6])
  expect(joined.activeSet).toEqual({
    ...activeSet, lineup: [...activeSet.lineup, { musician: roster[4], instrument: 'Flute' }],
  })
  const guest = joined.activeSet.lineup.at(-1).musician
  expect(guest).not.toBe(roster[4])
  expect(guest.instruments).not.toBe(roster[4].instruments)

  const edited = sessionReducer(joined, { type: 'editMusician', id: 5, name: 'Lee', instruments: ['Bass'] })
  const done = complete(edited)
  expect(complete(done, 2)).toBe(done)
  expect(done.queue).toEqual([4, 6, 1, 2, 3, 5])
  expect(done.history).toEqual([joined.activeSet, ...original.history])
  expect(done.history[0].lineup.at(-1)).toEqual({ musician: original.roster[4], instrument: 'Flute' })
  expect(done.stage).toEqual(original.stage)
  expect(done.roster[4].name).toBe('Lee')
  // The later registrant still needs a first turn. The guest now waits with the band.
  expect(proposeLineup(done).lineup.find(item => item.instrument === 'Bass').musician.id).toBe(6)
  expect(waitingByPriority(done).map(person => person.id)).toEqual([4, 1, 5])
})

it('captures the session default at Play and preserves original timing across new defaults', () => {
  const setDuration = (session, durationMs) =>
    sessionReducer(session, { type: 'setDuration', durationMs, now: 1000 })
  const ready = setDuration(band(), 300_000)
  for (const invalid of [0, -1000, 1500, Number.MAX_SAFE_INTEGER]) {
    expect(setDuration(ready, invalid)).toBe(ready)
  }
  const playing = play(ready)
  expect(playing.activeSet.durationMs).toBe(300_000)
  expect(setDuration(playing, 30_000)).toBe(playing)
  const next = play(setDuration(complete(playing), 30_000))
  expect(next.activeSet.durationMs).toBe(30_000)
  expect(next.history[0]).toBe(playing.activeSet)
  expect(next.history[0].durationMs).toBe(300_000)
  expect(start().durationMs).toBe(720_000)
})

it('rotates other roles around a sole bassist, then alternates bassists as soon as a second joins', () => {
  let session = register(band(), 'Guitarist B', ['Guitar'])
  session = register(session, 'Drummer B', ['Drums'])

  function perform(drums, guitar, bass) {
    const playing = play(session)
    expect(playing.activeSet.lineup.map(item => item.musician.name)).toEqual([drums, guitar, bass])
    session = complete(playing)
  }
  perform('Drummer A', 'Guitarist A', 'Bassist A')
  perform('Drummer B', 'Guitarist B', 'Bassist A')
  perform('Drummer A', 'Guitarist A', 'Bassist A')
  session = register(session, 'Bassist B')
  perform('Drummer B', 'Guitarist B', 'Bassist B')
  perform('Drummer A', 'Guitarist A', 'Bassist A')
  perform('Drummer B', 'Guitarist B', 'Bassist B')
})

it('blocks missing required roles and rechecks a stale proposal even with another bassist available', () => {
  const incomplete = register(start(), 'Bassist')
  expect(play(incomplete)).toBe(incomplete)

  const session = register(band(), 'Bassist B')
  const proposal = proposeLineup(session)
  expect(proposal.canPlay).toBe(true) // Vocals is optional.
  for (const action of [
    { type: 'setAvailability', id: 1, available: false },
    { type: 'removeMusician', id: 1 },
    { type: 'editMusician', id: 1, name: 'A', instruments: ['Keys'] },
    { type: 'toggle', id: 4 },
  ]) {
    const changed = sessionReducer(session, action)
    expect(play(changed, proposal)).toBe(changed)
  }
})

it('moves only participants to the back once, leaving the remaining queue in order', () => {
  let session = register(band(), 'Guitarist B', ['Guitar'])
  session = register(session, 'Drummer B', ['Drums'])
  const original = structuredClone(session)
  const proposal = proposeLineup(session)
  const playing = play(session, proposal)
  expect(playing.activeSet).toMatchObject({ number: 1, lineup: proposal.lineup, durationMs: 720_000 })
  expect(playing.queue).toEqual(original.queue)
  expect(playing.history).toEqual([])
  expect(play(playing, proposal)).toBe(playing)
  expect(proposeLineup(playing).canPlay).toBe(false)

  const done = complete(playing)
  expect(done.queue).toEqual([4, 5, 1, 2, 3])
  expect(done.history).toEqual([playing.activeSet])
  expect(done.activeSet).toBeNull()
  expect(complete(done, 1)).toBe(done)
  expect(play(done, proposal)).toBe(done)
  expect(session).toEqual(original)

  const second = play(done)
  expect(second.activeSet.number).toBe(2)
  expect(complete(second, 1)).toBe(second)
  expect(complete(second).history.map(set => set.number)).toEqual([2, 1])
})

it('captures stage and musicians at Play and never requeues absent or removed participants', () => {
  const session = register(band(), 'Bassist B')
  let playing = play(session)
  const captured = structuredClone(playing.activeSet)
  for (const { musician } of playing.activeSet.lineup) {
    const original = session.roster.find(person => person.id === musician.id)
    expect(musician).not.toBe(original)
    expect(musician.instruments).not.toBe(original.instruments)
  }
  for (const action of [
    { type: 'toggle', id: 4 },
    { type: 'removeMusician', id: 2 },
    { type: 'setAvailability', id: 3, available: false },
    { type: 'editMusician', id: 1, name: 'Jo', instruments: ['Keys'] },
  ]) {
    playing = sessionReducer(playing, action)
    expect(playing.activeSet).toEqual(captured)
  }
  const done = complete(playing)
  expect(done.queue).toEqual([4, 1])
  expect(proposeLineup(done).missing).toEqual(['Drums', 'Guitar', 'Vocals'])
  expect(sessionReducer(done, { type: 'removeMusician', id: 1 }).history).toEqual([captured])
})
