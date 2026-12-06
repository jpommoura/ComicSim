import { useMemo, useState } from 'react'
import { useShortcut } from '../shortcuts.js'
import { appearanceUnits, newEntity, ROLE_LABEL, useLocalStorage } from '../utils.js'
import { Check, SearchBox } from './ListControls.jsx'

// Página "Personagens": personagens e equipes/símbolos de todos os universos
export default function EntityList({ entities, comics, universes, onCreate, onOpen }) {
  const [showForm, setShowForm] = useState(false)
  useShortcut('new', () => setShowForm(true))
  const [name, setName] = useState('')
  const [type, setType] = useState('character')
  const [universeId, setUniverseId] = useState('')
  const [types, setTypes] = useLocalStorage('comicsim:entities:types', ['character', 'team'])
  const [filterUniverse, setFilterUniverse] = useState('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useLocalStorage('comicsim:entities:sort', 'appearances')

  const counts = useMemo(() => {
    const m = new Map()
    comics.forEach((c) => appearanceUnits(c).forEach((u) => new Set([...u.characterIds, ...u.teamIds]).forEach((id) => m.set(id, (m.get(id) || 0) + 1))))
    return m
  }, [comics])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = entities.filter((e) => {
      if (!types.includes(e.type === 'team' ? 'team' : 'character')) return false
      if (filterUniverse === 'none' && e.universeId) return false
      if (filterUniverse !== 'all' && filterUniverse !== 'none' && e.universeId !== filterUniverse) return false
      return !q || e.name.toLowerCase().includes(q)
    })
    return list.sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name, 'pt-BR') : (counts.get(b.id) || 0) - (counts.get(a.id) || 0) || a.name.localeCompare(b.name, 'pt-BR'))
  }, [entities, types, filterUniverse, search, sort, counts])

  const submit = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    onCreate(newEntity({ name: name.trim(), type, universeId: universeId || null }))
    setName(''); setShowForm(false)
  }
  const toggleType = (k) => setTypes((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]))
  const universeName = (id) => universes.find((u) => u.id === id)?.name

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Personagens</h1>
          <p className="muted">{entities.filter((e) => e.type !== 'team').length} personagem(ns) · {entities.filter((e) => e.type === 'team').length} equipe(s)</p>
        </div>
        <button className="btn primary" onClick={() => setShowForm((s) => !s)}>{showForm ? 'Cancelar' : '+ Novo'}</button>
      </div>

      {showForm && (
        <form className="card form-grid" onSubmit={submit}>
          <div>
            <span className="label">Tipo</span>
            <div className="kind-switch" role="group">
              <button type="button" className={type === 'character' ? 'active' : ''} onClick={() => setType('character')}>Personagem</button>
              <button type="button" className={type === 'team' ? 'active' : ''} onClick={() => setType('team')}>Equipe</button>
            </div>
          </div>
          <label>Nome<input value={name} onChange={(e) => setName(e.target.value)} placeholder={type === 'team' ? 'Ex.: Liga da Justiça' : 'Ex.: Superman'} autoFocus /></label>
          <label>
            Universo
            <select value={universeId} onChange={(e) => setUniverseId(e.target.value)}>
              <option value="">Nenhum</option>
              {universes.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </label>
          <div className="form-actions"><button className="btn primary" disabled={!name.trim()}>Criar</button></div>
        </form>
      )}

      {entities.length > 0 && (
        <>
          <div className="filters">
            <SearchBox value={search} onChange={setSearch} placeholder="Buscar pelo nome" />
            <select value={filterUniverse} onChange={(e) => setFilterUniverse(e.target.value)}>
              <option value="all">Todos os universos</option>
              <option value="none">Sem universo</option>
              {universes.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordenar">
              <option value="appearances">Ordenar: Mais aparições</option>
              <option value="name">Ordenar: Nome</option>
            </select>
          </div>
          <div className="kind-checks">
            <Check on={types.includes('character')} label="Personagens" onToggle={() => toggleType('character')} />
            <Check on={types.includes('team')} label="Equipes" onToggle={() => toggleType('team')} />
          </div>
        </>
      )}

      {visible.length === 0 ? (
        <div className="empty"><p>{entities.length ? 'Nada encontrado com esses filtros.' : 'Nenhum personagem ainda.'}</p></div>
      ) : (
        <div className="char-grid">
          {visible.map((e) => (
            <button key={e.id} className="card char-card entity-card" onClick={() => onOpen(e.id)}>
              <div className="photo static">
                {e.photo ? <img src={e.photo} alt={e.name} /> : <span className="initial">{e.name.slice(0, 1).toUpperCase()}</span>}
              </div>
              <div>
                <h3>{e.name}</h3>
                <div className="card-badges">
                  <span className={`kind-badge ${e.type === 'team' ? 'kind-team' : ''}`}>{e.type === 'team' ? 'Equipe' : 'Personagem'}</span>
                  {e.role && <span className="role-badge">{ROLE_LABEL[e.role]}</span>}
                  {universeName(e.universeId) && <span className="universe-badge">{universeName(e.universeId)}</span>}
                </div>
              </div>
              <small className="muted">{counts.get(e.id) || 0} aparição(ões){(e.versions || []).length ? ` · ${e.versions.length} versão(ões)` : ''}</small>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
