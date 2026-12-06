import { useState } from 'react'
import { useShortcut } from '../shortcuts.js'
import { uid } from '../utils.js'

// Lista de universos
export default function UniverseManager({ universes, comics, entities, setUniverses, onOpen }) {
  const [showForm, setShowForm] = useState(false)
  useShortcut('new', () => setShowForm(true))
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const add = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    setUniverses((prev) => [...prev, { id: uid(), name: name.trim(), description: description.trim() }])
    setName(''); setDescription(''); setShowForm(false)
  }

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Universos</h1>
          <p className="muted">Agrupe HQs e personagens que compartilham a mesma história.</p>
        </div>
        <button className="btn primary" onClick={() => setShowForm((s) => !s)}>{showForm ? 'Cancelar' : '+ Novo universo'}</button>
      </div>

      {showForm && (
        <form className="card form-grid" onSubmit={add}>
          <label>Nome<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: DC Comics" autoFocus /></label>
          <label>Descrição<input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Opcional" /></label>
          <div className="form-actions"><button className="btn primary" disabled={!name.trim()}>Criar</button></div>
        </form>
      )}

      {universes.length === 0 ? (
        <div className="empty"><p>Nenhum universo ainda.</p></div>
      ) : (
        <div className="universe-grid">
          {universes.map((u) => {
            const list = comics.filter((c) => c.universeId === u.id).sort((a, b) => a.createdAt - b.createdAt)
            const people = entities.filter((e) => e.universeId === u.id)
            const covers = [...list.filter((c) => c.cover).map((c) => c.cover), ...people.filter((e) => e.photo).map((e) => e.photo)].slice(0, 4)
            return (
              <button key={u.id} className="universe-card" onClick={() => onOpen(u.id)}>
                <div className="universe-cover">
                  {covers.length > 0 ? covers.map((src, i) => <img key={i} src={src} alt="" />) : <span>{u.name.slice(0, 1).toUpperCase()}</span>}
                </div>
                <div className="film-card-body">
                  <h3>{u.name}</h3>
                  <p className="muted clamp">{u.description || '—'}</p>
                  <div className="stats">
                    <span>{list.length} obra(s) · {people.length} personagem(ns)/equipe(s)</span>
                    {list.length > 0 && <span className="clamp">{list.map((c) => c.title).join(' · ')}</span>}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
