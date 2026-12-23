import { expect, it } from 'vitest'
import { captureSet, sessionReducer } from './session'

const start = () => sessionReducer(null, { type: 'start' })

it('creates a fresh default stage for each event', () => {
  const { stage } = start()
  expect(stage.map(slot => [slot.name, slot.required])).toEqual([
    ['Drums', true], ['Guitar', true], ['Bass', true], ['Vocals', false],
  ])
  expect(start().stage[0]).not.toBe(stage[0])
})

it('captures the fixed set duration and isolates a playing set from upcoming edits', () => {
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
