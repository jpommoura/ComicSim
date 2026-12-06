import { useState } from 'react'
import { newEntity } from '../utils.js'
import { Check } from './ListControls.jsx'

// Escolhe quem aparece numa edição: personagens e equipes/símbolos.
// Os do mesmo universo da obra aparecem primeiro. Dá pra criar um novo na hora.
export default function AppearancePicker({ entities, universeId, characterIds, teamIds, onChange, onCreateEntity }) {
  const [q, setQ] = useState('')
  const [name, setName] = useState('')
  const [type, setType] = useState('character')
  const sel = new Set([...characterIds, ...teamIds])

  const toggle = (e) => {
    if (e.type === 'team') {
      if (teamIds.includes(e.id)) { onChange({ teamIds: teamIds.filter((x) => x !== e.id) }); return }
      // Marcar a equipe já marca os membros dela (dá pra desmarcar quem não aparece depois)
      const members = (e.memberIds || []).filter((id) => entities.some((x) => x.id === id))
      onChange({ teamIds: [...teamIds, e.id], characterIds: [...new Set([...characterIds, ...members])] })
      return
    }
    onChange({ characterIds: characterIds.includes(e.id) ? characterIds.filter((x) => x !== e.id) : [...characterIds, e.id] })
  }

  const rank = (e) => (e.universeId === universeId ? 0 : e.universeId ? 2 : 1)
  const filtered = entities
    .filter((e) => e.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'pt-BR'))
  const teams = filtered.filter((e) => e.type === 'team')
  const chars = filtered.filter((e) => e.type !== 'team')

  const create = (ev) => {
    ev.preventDefault()
    if (!name.trim()) return
    const e = newEntity({ name: name.trim(), type, universeId })
    onCreateEntity(e)
    onChange(type === 'team' ? { teamIds: [...teamIds, e.id] } : { characterIds: [...characterIds, e.id] })
    setName('')
  }

  const row = (e) => (
    <Check key={e.id} on={sel.has(e.id)} onToggle={() => toggle(e)}>
      {e.photo ? <img className="avatar small" src={e.photo} alt="" /> : <span className={`avatar small avatar-empty ${e.type === 'team' ? 'hub' : ''}`}>{e.name.slice(0, 1).toUpperCase()}</span>}
      <span>{e.name}</span>
    </Check>
  )

  return (
    <div className="picker stack">
      <input placeholder="Filtrar personagens e equipes…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="picker-cols">
        <div>
          <span className="label">Equipes ({teamIds.length})</span>
          <div className="picker-list">{teams.length ? teams.map(row) : <small className="muted">Nenhuma equipe.</small>}</div>
        </div>
        <div>
          <span className="label">Personagens ({characterIds.length})</span>
          <div className="picker-list">{chars.length ? chars.map(row) : <small className="muted">Nenhum personagem.</small>}</div>
        </div>
      </div>
      <form className="inline" onSubmit={create}>
        <select value={type} onChange={(e) => setType(e.target.value)} className="kind-select" aria-label="Tipo">
          <option value="character">Personagem</option>
          <option value="team">Equipe</option>
        </select>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Criar novo e já marcar…" />
        <button className="btn" disabled={!name.trim()}>Criar</button>
      </form>
      <small className="muted">Marcar uma equipe já marca os membros dela (desmarque quem não aparece). Se a edição tem equipe, no mapa cada personagem liga a ela; sem equipe, os personagens ligam entre si.</small>
    </div>
  )
}
