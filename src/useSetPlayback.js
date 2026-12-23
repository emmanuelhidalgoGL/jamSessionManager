import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { clearJam, loadJam, saveJam } from './jamStorage'
import { proposeLineup } from './rotation'
import { sessionReducer } from './session'
import { createTimer, updateTimer } from './timer'

function playbackReducer(state, action) {
  const { session, timer } = state
  if (action.type === 'setDuration' && action.session !== session) return state
  if (action.type === 'adjust' && action.status !== timer.status) return state
  if (['tick', 'pause', 'resume', 'adjust', 'joinSet', 'endSet'].includes(action.type)) {
    // Set numbers repeat after a restart. Only the captured set owns this clock.
    if (!session?.activeSet || action.activeSet !== session.activeSet) return state
    const joining = action.type === 'joinSet'
    const ending = action.type === 'endSet'
    const result = updateTimer(timer, joining || ending ? 'tick' : action.type, action.now, action.durationMs)
    if (!result.expiredNow && !ending) {
      return { session: joining ? sessionReducer(session, action) : session, timer: result.timer }
    }
    return {
      session: sessionReducer(session, { type: 'completeSet', number: session.activeSet.number }),
      timer: createTimer(session.durationMs),
      completion: result.expiredNow ? 'expired' : 'early',
    }
  }

  const next = sessionReducer(session, action)
  if (next === session) return state
  if (action.type === 'play') {
    // Only an accepted proposal starts the countdown.
    return { session: next, timer: updateTimer(timer, 'start', action.now).timer }
  }
  return {
    session: next,
    timer: next?.activeSet ? timer : createTimer(next?.durationMs),
    completion: next?.history.length ? state.completion : undefined,
  }
}

const statuses = { stopped: 'Ready', running: 'Playing', paused: 'Paused' }

function restorePlayback() {
  const { snapshot, error } = loadJam()
  if (!snapshot) return { session: null, timer: createTimer(), error }
  const current = snapshot.timer.status === 'running'
    ? playbackReducer(snapshot, { type: 'tick', activeSet: snapshot.session.activeSet, now: Date.now() })
    : snapshot
  return { ...current, saved: snapshot }
}

function samePlayback(previous, { session, timer, completion }) {
  if (previous.session !== session || previous.completion !== completion) return false
  // The absolute deadline already accounts for every display-only tick.
  return !session || (previous.timer.status === timer.status &&
    previous.timer.deadlineMs === timer.deadlineMs &&
    (timer.status === 'running' || previous.timer.remainingMs === timer.remainingMs))
}

function useJamStorage(state) {
  const [storageError, setStorageError] = useState(state.error)
  const [attempt, retryStorage] = useReducer(value => value + 1, 0)
  const last = useRef({ playback: state.saved ?? { session: null }, attempt: 0 })

  useLayoutEffect(() => {
    if (last.current.attempt === attempt && samePlayback(last.current.playback, state)) return
    last.current = { playback: state, attempt }
    // Retry the current operation, never a closure over an earlier jam.
    setStorageError(state.session ? saveJam(state) : clearJam())
  }, [state, attempt])

  return { storageError, retryStorage }
}

export default function useSetPlayback() {
  const [state, dispatch] = useReducer(playbackReducer, null, restorePlayback)
  const { session, timer, completion } = state
  const storage = useJamStorage(state)
  const activeSet = session?.activeSet
  const { deadlineMs } = timer

  useEffect(() => {
    if (deadlineMs == null) return
    let timeout
    let disposed = false

    function schedule(remaining) {
      // Align updates to displayed seconds, including a fractional second after Resume.
      timeout = setTimeout(sync, remaining <= 0 ? 0 : remaining % 1000 || 1000)
    }

    function sync() {
      if (disposed) return
      clearTimeout(timeout)
      const now = Date.now()
      dispatch({ type: 'tick', activeSet, now })
      if (now < deadlineMs) schedule(deadlineMs - now)
    }

    schedule(deadlineMs - Date.now())
    document.addEventListener('visibilitychange', sync)
    return () => {
      disposed = true
      clearTimeout(timeout)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [activeSet, deadlineMs])

  if (!session) return { session, dispatch, ...storage }
  const set = activeSet ?? proposeLineup(session)
  return {
    session,
    dispatch,
    ...storage,
    playback: {
      setNumber: set.number,
      lineup: set.lineup,
      missing: set.missing,
      canPlay: set.canPlay,
      status: statuses[timer.status],
      durationMs: session.durationMs,
      remainingMs: timer.remainingMs,
      timeUp: completion === 'expired',
      endedEarly: completion === 'early',
      // A native prompt blocks ticks. Even Cancel must catch up to the original deadline.
      onEndSetDecision: activeSet ? confirmed =>
        dispatch({ type: confirmed ? 'endSet' : 'tick', activeSet, now: Date.now() }) : undefined,
      onJoin: activeSet ? (id, instrument) =>
        dispatch({ type: 'joinSet', activeSet, id, instrument, now: Date.now() }) : undefined,
      onPlay: () => dispatch({ type: 'play', proposal: set, now: Date.now() }),
      onPause: () => dispatch({ type: 'pause', activeSet, now: Date.now() }),
      onResume: () => dispatch({ type: 'resume', activeSet, now: Date.now() }),
      onEditTime: (durationMs, now) => dispatch(activeSet
        ? { type: 'adjust', activeSet, status: timer.status, durationMs, now }
        : { type: 'setDuration', session, durationMs, now }),
    },
  }
}
