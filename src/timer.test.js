import { expect, it } from 'vitest'
import { SET_DURATION_MS } from './session'
import { createTimer, formatTimer, updateTimer } from './timer'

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
