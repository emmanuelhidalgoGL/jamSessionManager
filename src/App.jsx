import { ArrowRight, AudioLines, CircleStop, Disc3, Info, Timer } from 'lucide-react'
import StageEditor from './StageEditor'
import RosterEditor from './RosterEditor'
import { loadDemoSession } from './demoSession'
import { Playback } from './Dashboard'
import useSetPlayback from './useSetPlayback'
import { SET_DURATION_MS } from './session'
import turntable from './turntable.svg'

export default function App({ children }) {
  const { session, dispatch, playback } = useSetPlayback()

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
        <main className="editor">
          <Playback {...playback} />
          <StageEditor stage={session.stage} dispatch={dispatch} />
          <RosterEditor session={session} dispatch={dispatch} />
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
        <span><Timer size={18} aria-hidden="true" /> {SET_DURATION_MS / 60000}-minute sets</span>
      </footer>
    </div>
  )
}
