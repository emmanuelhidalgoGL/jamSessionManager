const musicians = [
  { name: 'Maya', instruments: ['Guitar', 'Vocals'] },
  { name: 'Nico', instruments: ['Drums'] },
  { name: 'Luz', instruments: ['Bass'] },
  { name: 'Elena', instruments: ['Guitar'] },
  { name: 'Tomás', instruments: ['Saxophone'] },
  { name: 'Sofía', instruments: ['Drums'] },
]

export function loadDemoSession(dispatch) {
  dispatch({ type: 'start' })
  dispatch({ type: 'add', name: 'Saxophone', required: false })
  for (const musician of musicians) {
    dispatch({ type: 'registerMusician', ...musician })
  }
}
