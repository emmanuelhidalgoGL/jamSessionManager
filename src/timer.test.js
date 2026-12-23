import { expect, it } from 'vitest'
import { SET_DURATION_MS } from './session'
import { createTimer, formatTimer, parseDuration, updateTimer } from './timer'

it.each([
  ['0', '30', 30_000, '00:30'],
  ['15', '45', 945_000, '15:45'],
  ['123', '00', 7_380_000, '123:00'],
])('accepts %s minutes and %s seconds', (minutes, seconds, duration, display) => {
  const { durationMs } = parseDuration({ minutes, seconds }, 1000)
  expect(durationMs).toBe(duration)
  const timer = createTimer(durationMs)
  expect(timer.status).toBe('stopped')
  expect(formatTimer(timer)).toBe(display)
})

it.each([
  ['', '30'], ['1', ''], [' ', '30'], ['-1', '0'], ['1', '-1'], ['+1', '1'],
  ['0', '+1'], ['0.5', '1'], ['0', '1.5'], ['1e2', '0'], ['1', 'abc'],
  ['00', '00'], ['0', '60'], ['9007199254740991', '0'],
])('rejects invalid fields %j and %j', (minutes, seconds) => {
  expect(parseDuration({ minutes, seconds }, 1000).error).toBeTruthy()
})

it('rejects an unsafe deadline even when the duration itself is safe', () => {
  const now = Number.MAX_SAFE_INTEGER - 999
  expect(parseDuration({ minutes: '0', seconds: '1' }, now).error).toMatch(/too long/)
  const paused = { status: 'paused', remainingMs: 500 }
  expect(updateTimer(paused, 'adjust', now, 1000).timer).toEqual(paused)
})

it('rejects a duration that fits at Save but would overflow on a later Play or Resume', () => {
  const now = 1_700_000_000_000
  const durationMs = (150_091_654_245 * 60 + 40) * 1000
  expect(Number.isSafeInteger(now + durationMs)).toBe(true)
  expect(Number.isSafeInteger(now + 1001 + durationMs)).toBe(false)
  expect(parseDuration({ minutes: '150091654245', seconds: '40' }, now).error).toMatch(/too long/)
  const paused = { status: 'paused', remainingMs: 1250 }
  expect(updateTimer(paused, 'adjust', now, durationMs).timer).toEqual(paused)
})

it('keeps the largest allowed duration exact on delayed Play and fractional Resume', () => {
  const latest = 8_640_000_000_000_000
  const minutes = '6119987579'
  const { durationMs } = parseDuration({ minutes, seconds: '00' }, 0)
  expect(durationMs).toBe(367_199_254_740_000)
  expect(parseDuration({ minutes, seconds: '01' }, 0).error).toMatch(/too long/)
  const started = updateTimer(createTimer(durationMs), 'start', latest).timer
  expect(Number.isSafeInteger(started.deadlineMs)).toBe(true)
  expect(started.deadlineMs - latest).toBe(durationMs)
  const running = updateTimer(createTimer(durationMs), 'start', 0).timer
  const paused = updateTimer(running, 'pause', 251).timer
  const resumed = updateTimer(paused, 'resume', latest).timer
  expect(Number.isSafeInteger(resumed.deadlineMs)).toBe(true)
  expect(resumed.deadlineMs - latest).toBe(durationMs - 251)
})

it('sets a new deadline from Save and preserves a paused adjustment until Resume', () => {
  const running = updateTimer(createTimer(2000), 'start', 1000).timer
  const extended = updateTimer(running, 'adjust', 2500, 10_000).timer
  expect(extended).toEqual({ status: 'running', remainingMs: 10_000, deadlineMs: 12_500 })
  const paused = updateTimer(extended, 'pause', 3500).timer
  const shortened = updateTimer(paused, 'adjust', 4000, 1000).timer
  expect(shortened).toEqual({ status: 'paused', remainingMs: 1000 })
  const resumed = updateTimer(shortened, 'resume', 15_000).timer
  expect(updateTimer(resumed, 'adjust', 16_000, 5000).expiredNow).toBe(true)
})

it('waits for an explicit start, even after a long delay', () => {
  const ready = createTimer()
  expect(ready).toEqual({ status: 'stopped', remainingMs: SET_DURATION_MS })
  expect(formatTimer(ready)).toBe('12:00')
  for (const action of ['tick', 'pause', 'resume']) {
    expect(updateTimer(ready, action, 2 * SET_DURATION_MS)).toEqual({ timer: ready, expiredNow: false })
  }
  const { timer } = updateTimer(ready, 'start', 3 * SET_DURATION_MS)
  expect(timer.status).toBe('running')
  expect(formatTimer(timer)).toBe('12:00')
})

it('uses elapsed time across background gaps and rounds up until the exact deadline', () => {
  const start = 5000
  const { timer } = updateTimer(createTimer(), 'start', start)
  const { timer: returned } = updateTimer(timer, 'tick', start + 365_678)
  expect(returned.remainingMs).toBe(SET_DURATION_MS - 365_678)
  expect(formatTimer(returned)).toBe('05:55')
  const last = updateTimer(returned, 'tick', start + SET_DURATION_MS - 1)
  expect(last.expiredNow).toBe(false)
  expect(formatTimer(last.timer)).toBe('00:01')
  const end = updateTimer(last.timer, 'tick', start + SET_DURATION_MS)
  expect(end.expiredNow).toBe(true)
  expect(formatTimer(end.timer)).toBe('00:00')
})

it('pauses between ticks and excludes multiple pauses without resetting on repeated controls', () => {
  let timer = createTimer()
  function apply(action, nowMs) {
    timer = updateTimer(timer, action, nowMs).timer
  }
  apply('start', 0)
  apply('start', 1000)
  apply('tick', 2000)
  apply('pause', 2345)
  apply('pause', 5000)
  apply('start', 6000)
  apply('tick', 900_000)
  expect(timer).toEqual({ status: 'paused', remainingMs: SET_DURATION_MS - 2345 })
  apply('resume', 901_000)
  apply('resume', 902_000)
  apply('pause', 904_000)
  expect(timer.remainingMs).toBe(SET_DURATION_MS - 5345)
  apply('resume', 910_000)
  apply('tick', 911_000)
  expect(timer.status).toBe('running')
  expect(timer.remainingMs).toBe(SET_DURATION_MS - 6345)
  expect(updateTimer(timer, 'tick', 910_000 + SET_DURATION_MS - 5345).expiredNow).toBe(true)
})

it.each(['tick', 'pause', 'resume', 'start'])('expires once on a late %s and leaves a new timer stopped', action => {
  const { timer } = updateTimer(createTimer(), 'start', 0)
  const late = 5 * SET_DURATION_MS
  const end = updateTimer(timer, action, late)
  expect(end).toEqual({ timer: { status: 'expired', remainingMs: 0 }, expiredNow: true })
  expect(formatTimer(end.timer)).toBe('00:00')
  for (const repeated of ['tick', 'pause', 'resume', 'start']) {
    expect(updateTimer(end.timer, repeated, late + 1)).toEqual({ timer: end.timer, expiredNow: false })
  }
  const next = updateTimer(createTimer(), 'tick', late + 2)
  expect(next.timer.status).toBe('stopped')
  expect(formatTimer(next.timer)).toBe('12:00')
})
