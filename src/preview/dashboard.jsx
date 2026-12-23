import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AudioLines, Info, Timer } from 'lucide-react'
import '@fontsource-variable/bricolage-grotesque/index.css'
import '@fontsource-variable/dm-sans/index.css'
import '../styles.css'
import styles from '../Dashboard.module.css'
import Dashboard from '../Dashboard'
import { formatTimer, SET_DURATION_MS } from '../timer'

const lineup = [
  { musician: { id: 1, name: 'Nina Cruz', instruments: ['Drums'], available: true }, instrument: 'Drums' },
  { musician: { id: 2, name: 'Jules Kim', instruments: ['Bass', 'Guitar'], available: true }, instrument: 'Guitar' },
  { musician: { id: 3, name: 'Miles Reed', instruments: ['Bass'], available: true }, instrument: 'Bass' },
  { musician: { id: 4, name: 'Ava Ortiz', instruments: ['Vocals'], available: true }, instrument: 'Vocals' },
]
const waiting = [
  { id: 5, name: 'Theo Ellis', instruments: ['Drums', 'Guitar'], available: true },
  { id: 6, name: 'Ada Liu', instruments: ['Vocals', 'Keys'], available: true },
  { id: 7, name: 'Kai Brooks', instruments: ['Guitar'], available: true },
  { id: 8, name: 'Zoe Park', instruments: ['Bass', 'Guitar', 'Vocals'], available: true },
]
const unavailable = [{ id: 9, name: 'Sol Vega', instruments: ['Keys', 'Bass'], available: false }]
const history = [
  { number: 2, lineup: [
    { musician: waiting[0], instrument: 'Drums' },
    { musician: waiting[2], instrument: 'Guitar' },
    { musician: waiting[3], instrument: 'Bass' },
    { musician: waiting[1], instrument: 'Vocals' },
  ] },
  { number: 1, lineup: [
    lineup[0], { musician: waiting[0], instrument: 'Guitar' },
    { musician: unavailable[0], instrument: 'Bass' }, lineup[3],
  ] },
]

function Preview() {
  const [sample, setSample] = useState('Ready')
  const [message, setMessage] = useState('')
  const dialog = useRef(null)
  const active = sample === 'Playing' || sample === 'Paused'

  function showRequest(request) {
    setMessage(request)
    dialog.current.showModal()
  }

  function requestAvailability(id, available) {
    const people = [...lineup.map(item => item.musician), ...waiting, ...unavailable]
    const musician = people.find(person => person.id === id)
    showRequest(`Mark ${musician.name} ${available ? 'available' : 'unavailable'} for upcoming sets`)
  }

  return (
    <div className={`shell ${styles.preview}`}>
      <header>
        <div className="brand"><AudioLines aria-hidden="true" strokeWidth={3} /> Jam Manager</div>
        <label>
          Sample state
          <select value={sample} onChange={event => setSample(event.target.value)}>
            {['Ready', 'Playing', 'Paused', 'Missing instrument', 'Time’s up'].map(state =>
              <option key={state}>{state}</option>)}
          </select>
        </label>
      </header>
      <main>
        <Dashboard
          setNumber={3}
          status={active ? sample : 'Ready'}
          remainingMs={active ? 487000 : SET_DURATION_MS}
          lineup={lineup}
          waiting={waiting}
          unavailable={unavailable}
          history={history}
          missing={sample === 'Missing instrument' ? ['Saxophone'] : []}
          timeUp={sample === 'Time’s up'}
          onPlay={() => setSample('Playing')}
          onPause={() => setSample('Paused')}
          onResume={() => setSample('Playing')}
          onRegister={() => showRequest('Register a musician')}
          onEditStage={() => showRequest('Change the stage setup')}
          onAvailability={requestAvailability}
        />
      </main>
      <footer>
        <span><Info size={17} aria-hidden="true" /> Preview with sample data and a fixed clock.</span>
        <span><Timer size={18} aria-hidden="true" /> Set length {formatTimer({ remainingMs: SET_DURATION_MS })}</span>
      </footer>
      <dialog ref={dialog} aria-labelledby="request">
        <h2 id="request">{message}</h2>
        <p>This preview shows the requested action. The sample roster and stage stay the same.</p>
        <button type="button" className="primary" onClick={() => dialog.current.close()}>Close</button>
      </dialog>
    </div>
  )
}

createRoot(document.getElementById('root')).render(<Preview />)
