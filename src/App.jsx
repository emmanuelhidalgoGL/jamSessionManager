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

export default function App({ children }) {
  const { session, dispatch, playback } = useSetPlayback()
  const setHeading = useRef(null)
  const stage = useRef(null)
  const roster = useRef(null)

  function endSession() {
    if (window.confirm('End this jam session? This will clear the stage, roster, queue and set history.')) {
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
              <button className="primary start" onClick={() => dispatch({ type: 'start' })}>
                Start jam session <ArrowRight aria-hidden="true" />
              </button>
              <button className="demo" onClick={() => loadDemoSession(dispatch)}>
                <Disc3 size={20} aria-hidden="true" /> Load demo session
              </button>
            </div>
          </div>
          <img className="deck" src={turntable} alt="" />
        </main>
      )}

      <footer>
        <span><Info size={17} aria-hidden="true" /> Refreshing this tab clears your session.</span>
        <span><Timer size={18} aria-hidden="true" /> Set length {formatTimer({ remainingMs: session?.durationMs ?? SET_DURATION_MS })}</span>
      </footer>
    </div>
  )
}
