import { useRef } from 'react'
import { ArrowRight, ArrowUp, AudioLines, CircleStop, Disc3, Info, Timer } from 'lucide-react'
import StageEditor from './StageEditor'
import RosterEditor from './RosterEditor'
import { loadDemoSession } from './demoSession'
import Dashboard from './Dashboard'
import styles from './Dashboard.module.css'
import { waitingByPriority } from './rotation'
import useSetPlayback from './useSetPlayback'
import { formatTimer, SET_DURATION_MS } from './timer'
import turntable from './turntable.svg'

const storageWarnings = {
  unavailable: 'Can’t read browser storage. Your jam may be lost if you close or refresh this tab.',
  invalid: 'Couldn’t restore the saved jam. Its data is incomplete or damaged.',
  unsupported: 'This app can’t open the saved jam’s format.',
  save: 'Couldn’t save this jam. Keep this tab open or you may lose changes.',
  clear: 'Couldn’t clear the saved jam. It may return when you reopen the app.',
}

export default function App({ children }) {
  const { session, dispatch, playback, storageError, retryStorage } = useSetPlayback()
  const setHeading = useRef(null)
  const stage = useRef(null)
  const roster = useRef(null)

  function startSession(demo) {
    if (storageError && !window.confirm('Starting a new jam may replace the saved jam in this browser. Continue?')) return
    if (demo) loadDemoSession(dispatch)
    else dispatch({ type: 'start' })
  }

  function endSession() {
    if (window.confirm('End this jam session? This will clear the saved jam, including the stage, roster, queue and set history.')) {
      dispatch({ type: 'end' })
    }
  }

  return (
    <div className="shell">
      <header>
        <div className="brand">
          <AudioLines aria-hidden="true" strokeWidth={3} />
          Jam Manager
        </div>
        {session ? (
          <button className="end" onClick={endSession}>
            <CircleStop size={18} aria-hidden="true" /> End session
          </button>
        ) : (
          <span className="status"><i /> No active session</span>
        )}
      </header>

      {storageError && (
        <div className="storage-warning" role="alert">
          {storageWarnings[storageError]}
          {storageError === 'save' && <button onClick={retryStorage}>Retry saving</button>}
          {storageError === 'clear' && <button onClick={retryStorage}>Retry clearing</button>}
        </div>
      )}

      {session ? (
        <main>
          <Dashboard
            {...playback}
            setHeadingRef={setHeading}
            waiting={waitingByPriority(session)}
            unavailable={session.roster.filter(person => !person.available)}
            roster={session.roster}
            history={session.history}
            onEditStage={() => stage.current.focus()}
            onRegister={() => roster.current.register()}
            onAvailability={(id, available) => dispatch({ type: 'setAvailability', id, available })}
          />
          <div className="editor">
            <div className={styles.editorNav}>
              {playback.timeUp && <strong aria-hidden="true">Time’s up!</strong>}
              {playback.endedEarly && <strong aria-hidden="true">Set ended early</strong>}
              <button type="button" onClick={() => setHeading.current.focus()}>
                <ArrowUp size={18} aria-hidden="true" /> Back to dashboard
              </button>
            </div>
            <section ref={stage} tabIndex={-1} aria-label="Stage setup">
              <StageEditor stage={session.stage} durationMs={session.durationMs} dispatch={dispatch} />
            </section>
            <RosterEditor ref={roster} session={session} dispatch={dispatch} />
          </div>
          {children}
        </main>
      ) : (
        <main className="welcome">
          <div className="intro">
            <h1>Ready to <em>jam?</em></h1>
            <p>Set up the stage, choose your instruments and get the next jam session going.</p>
            <div className="welcome-actions">
              <button className="primary start" onClick={() => startSession(false)}>
                Start jam session <ArrowRight aria-hidden="true" />
              </button>
              <button className="demo" onClick={() => startSession(true)}>
                <Disc3 size={20} aria-hidden="true" /> Load demo session
              </button>
            </div>
          </div>
          <img className="deck" src={turntable} alt="" />
        </main>
      )}

      <footer>
        <span><Info size={17} aria-hidden="true" />
          {storageError
            ? 'Browser storage needs attention. Check the warning above.'
            : 'Jams are saved in this browser. Confirm End session to clear yours.'}
        </span>
        <span><Timer size={18} aria-hidden="true" /> Set length {formatTimer({ remainingMs: session?.durationMs ?? SET_DURATION_MS })}</span>
      </footer>
    </div>
  )
}
