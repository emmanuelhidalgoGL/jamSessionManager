import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { loadDemoSession } from './demoSession'
import { clearJam, JAM_KEY, loadJam, saveJam } from './jamStorage'
import { proposeLineup, waitingByPriority } from './rotation'
import { sessionReducer } from './session'
import { createTimer } from './timer'

beforeEach(() => {
  vi.stubGlobal('localStorage', jsdom.window.localStorage)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  jsdom.window.localStorage.removeItem(JAM_KEY)
})

function activeJam() {
  let session
  function dispatch(action) {
    session = sessionReducer(session, action)
  }
  loadDemoSession(dispatch)
  dispatch({ type: 'add', name: 'Guitar', required: true })
  dispatch({ type: 'registerMusician', name: 'Maya', instruments: ['Guitar'] })
  dispatch({ type: 'play', proposal: proposeLineup(session) })
  dispatch({ type: 'registerMusician', name: 'Robin', instruments: ['Flute'] })
  dispatch({ type: 'joinSet', activeSet: session.activeSet, id: 8, instrument: 'Flute' })
  dispatch({ type: 'removeMusician', id: 8 })
  dispatch({ type: 'remove', id: 6 })
  dispatch({ type: 'setAvailability', id: 6, available: false })
  return { session, timer: { status: 'paused', remainingMs: 1_200_123 } }
}

it('round trips duplicate names and slots, removed guests, history and both ID counters', () => {
  const active = activeJam()
  saveJam(active)
  const { session } = loadJam().snapshot
  expect(session).toEqual(active.session)
  expect(session.activeSet.lineup.filter(item => item.musician.name === 'Maya')).toHaveLength(2)
  expect(session.activeSet.lineup.filter(item => item.instrument === 'Guitar')).toHaveLength(2)
  expect(session.activeSet.lineup.at(-1)).toMatchObject({ instrument: 'Flute', musician: { id: 8 } })
  expect(loadJam().snapshot.timer).toEqual(active.timer)

  const completed = sessionReducer(session, { type: 'completeSet', number: 1 })
  saveJam({ session: completed, timer: createTimer(), completion: 'early' })
  const restored = loadJam().snapshot.session
  expect(restored).toEqual(completed)
  expect(proposeLineup(restored)).toEqual(proposeLineup(completed))
  expect(waitingByPriority(restored)).toEqual(waitingByPriority(completed))
  expect(sessionReducer(restored, { type: 'add', name: 'Violin', required: true }).stage.at(-1).id).toBe(7)
  expect(sessionReducer(restored, {
    type: 'registerMusician', name: 'Robin', instruments: ['Violin'],
  }).roster.at(-1).id).toBe(9)
})

it.each([
  ['unknown version', '{"version":2}', 'unsupported'],
  ['broken JSON', '{', 'invalid'],
  ['incomplete record', '{"version":1}', 'invalid'],
])('preserves %s without attempting automatic repair', (_, raw, error) => {
  localStorage.setItem(JAM_KEY, raw)
  expect(loadJam()).toEqual({ error })
  expect(localStorage.getItem(JAM_KEY)).toBe(raw)
})

it.each([
  ['reused musician ID', ({ session }) => { session.nextMusicianId = 8 }],
  ['reused slot ID', ({ session }) => { session.nextSlotId = 6 }],
  ['duplicate queue ID', ({ session }) => { session.queue[0] = session.queue[1] }],
  ['unavailable in queue', ({ session }) => { session.queue[0] = 6 }],
  ['invalid instruments', ({ session }) => { session.roster[0].instruments = [null] }],
  ['uncaptured slot', ({ session }) => { session.activeSet.lineup[0].slotId = 9 }],
  ['duplicate player', ({ session }) => { session.activeSet.lineup.push(session.activeSet.lineup[0]) }],
  ['incorrect set number', ({ session }) => { session.activeSet.number = 2 }],
  ['missing deadline', ({ timer }) => { timer.status = 'running' }],
  ['invalid remainder', ({ timer }) => { timer.remainingMs = 0 }],
  ['stopped active set', ({ timer }) => { timer.status = 'stopped' }],
  ['stale notice', state => { state.completion = 'expired' }],
])('rejects an inconsistent save with %s', (_, corrupt) => {
  const state = activeJam()
  corrupt(state)
  const raw = JSON.stringify({ ...state, version: 1 })
  localStorage.setItem(JAM_KEY, raw)
  expect(loadJam()).toEqual({ error: 'invalid' })
  expect(localStorage.getItem(JAM_KEY)).toBe(raw)
})

it('distinguishes no saved jam from a browser that denies access to storage itself', () => {
  expect(loadJam()).toEqual({})
  vi.stubGlobal('window', {
    get localStorage() { throw new DOMException('Blocked', 'SecurityError') },
  })
  expect(loadJam()).toEqual({ error: 'unavailable' })
  expect(saveJam(activeJam())).toBe('save')
  expect(clearJam()).toBe('clear')
})
