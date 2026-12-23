import { useRef, useState } from 'react'
import { Drum, Guitar, MicVocal, Music2, Plus, Timer, Trash2 } from 'lucide-react'
import { formatTimer, SET_DURATION_MS } from './timer'

const icons = new Map([['Drums', Drum], ['Guitar', Guitar], ['Bass', Guitar], ['Vocals', MicVocal]])

export default function StageEditor({ stage, durationMs = SET_DURATION_MS, dispatch }) {
  const [name, setName] = useState('')
  const [required, setRequired] = useState(false)
  const input = useRef(null)

  function addSlot(event) {
    event.preventDefault()
    if (!name.trim()) return
    dispatch({ type: 'add', name, required })
    setName('')
    setRequired(false)
    input.current.focus()
  }

  return (
    <>
      <div className="stage-heading">
        <div>
          <span className="status active"><i /> Session active</span>
          <h1>Stage setup<em>.</em></h1>
        </div>
        <div className="duration">
          <Timer aria-hidden="true" size={23} />
          <span>Set length</span>
          <strong>{formatTimer({ remainingMs: durationMs })}</strong>
        </div>
      </div>
      <p>Choose which instruments each set needs. Changes apply to upcoming sets.</p>
      <div className="stage">
        <section aria-labelledby="slots-title">
          <h2 id="slots-title">Instrument slots <span>{stage.length}</span></h2>
          <ul>
            {stage.map((slot, index) => {
              const Icon = icons.get(slot.name) ?? Music2
              const label = `${slot.name} slot ${index + 1}`
              return (
                <li key={slot.id}>
                  <span className="position">{String(index + 1).padStart(2, '0')}</span>
                  <span className="icon"><Icon aria-hidden="true" size={22} /></span>
                  <strong>{slot.name}</strong>
                  <label className="toggle">
                    {slot.required ? 'Required' : 'Optional'}
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label={`${label} required`}
                      checked={slot.required}
                      onChange={() => dispatch({ type: 'toggle', id: slot.id })}
                    />
                  </label>
                  {slot.extra && (
                    <button
                      className="remove"
                      aria-label={`Remove ${label}`}
                      onClick={() => dispatch({ type: 'remove', id: slot.id })}
                    >
                      <Trash2 size={18} aria-hidden="true" />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
        <form onSubmit={addSlot}>
          <h2>Add an instrument</h2>
          <label htmlFor="instrument">Instrument name</label>
          <input
            id="instrument"
            type="text"
            placeholder="e.g. Saxophone"
            value={name}
            ref={input}
            onChange={event => setName(event.target.value)}
            autoComplete="off"
            required
          />
          <label className="check">
            <input type="checkbox" checked={required} onChange={event => setRequired(event.target.checked)} />
            Required for every set
          </label>
          <button className="primary" disabled={!name.trim()}><Plus size={20} aria-hidden="true" /> Add slot</button>
        </form>
      </div>
    </>
  )
}
