import { useMemo, useState } from 'react'
import { appearanceUnits, comicCast, sortComics } from '../utils.js'
import ComicList from './ComicList.jsx'
import WebMap from './WebMap.jsx'

export default function UniverseDetail({ universe, comics, entities, entitiesById, universes, onChange, onDelete, onBack, onOpenComic, onOpenEntity, onCreateComic, onPatchComics }) {
  const [tab, setTab] = useState('details')
  const list = useMemo(() => comics.filter((c) => c.universeId === universe.id), [comics, universe.id])

  // Personagens do universo: os marcados nele + os que aparecem nas HQs dele
  const people = useMemo(() => {
    const ids = new Set(entities.filter((e) => e.universeId === universe.id).map((e) => e.id))
    list.forEach((c) => { const k = comicCast(c); [...k.characterIds, ...k.teamIds].forEach((id) => ids.add(id)) })
    const count = new Map()
    list.forEach((c) => appearanceUnits(c).forEach((u) => new Set([...u.characterIds, ...u.teamIds]).forEach((id) => count.set(id, (count.get(id) || 0) + 1))))
    return [...ids].map((id) => entitiesById.get(id)).filter(Boolean).map((e) => ({ e, n: count.get(e.id) || 0 })).sort((a, b) => b.n - a.n || a.e.name.localeCompare(b.e.name, 'pt-BR'))
  }, [entities, entitiesById, list, universe.id])

  const issuesTotal = list.reduce((s, c) => s + appearanceUnits(c).length, 0)

  const TABS = [
    { id: 'details', label: 'Detalhes' },
    { id: 'comics', label: `Obras (${list.length})` },
    { id: 'people', label: `Personagens (${people.length})` },
    { id: 'map', label: 'Mapa' },
  ]

  return (
    <section>
      <button className="link" onClick={onBack}>← Voltar</button>
      <div className="page-head">
        <div className="title-wrap">
          <span className="eyebrow">Universo</span>
          <input className="title-input" value={universe.name} onChange={(e) => onChange({ name: e.target.value })} placeholder="Nome do universo" />
        </div>
        <button className="btn danger-ghost" onClick={() => window.confirm(`Excluir o universo “${universe.name}”? As obras e personagens continuam existindo, só saem dele.`) && onDelete()}>Excluir universo</button>
      </div>

      <div className="tabs">
        {TABS.map((tb) => <button key={tb.id} className={tab === tb.id ? 'active' : ''} onClick={() => setTab(tb.id)}>{tb.label}</button>)}
      </div>

      {tab === 'details' && (
        <div className="two-col">
          <div className="card stack">
            <label>Descrição<textarea rows={8} value={universe.description} onChange={(e) => onChange({ description: e.target.value })} placeholder="Como é esse universo? Regras, eras, linhas do tempo…" /></label>
          </div>
          <div className="card stack">
            <div className="kpis two">
              <div><span className="muted small">Obras</span><strong>{list.length}</strong></div>
              <div><span className="muted small">Edições</span><strong>{issuesTotal}</strong></div>
              <div><span className="muted small">Personagens</span><strong>{people.filter((p) => p.e.type !== 'team').length}</strong></div>
              <div><span className="muted small">Equipes</span><strong>{people.filter((p) => p.e.type === 'team').length}</strong></div>
            </div>
            {list.length > 0 && (
              <>
                <span className="label">Linha do tempo (cronologia)</span>
                <ol className="timeline">
                  {sortComics(list, 'story').map((c) => (
                    <li key={c.id}>
                      <button className="link" onClick={() => onOpenComic(c.id)}>{c.title || 'Sem título'}</button>
                      {c.storyOrder != null && <span className="muted small"> · {c.storyOrder}</span>}
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'comics' && (
        <ComicList
          comics={comics}
          universes={universes}
          entitiesById={entitiesById}
          fixedUniverseId={universe.id}
          storageKey="comicsim:universe-list"
          title="Obras do universo"
          onCreate={onCreateComic}
          onOpen={onOpenComic}
          onPatch={onPatchComics}
        />
      )}

      {tab === 'people' && (
        people.length === 0 ? (
          <div className="empty"><p>Nenhum personagem neste universo ainda.</p></div>
        ) : (
          <div className="entity-grid">
            {people.map(({ e, n }) => (
              <button key={e.id} className="entity-chip" onClick={() => onOpenEntity(e.id)}>
                {e.photo ? <img className="avatar" src={e.photo} alt="" /> : <span className={`avatar avatar-empty ${e.type === 'team' ? 'hub' : ''}`}>{e.name.slice(0, 1).toUpperCase()}</span>}
                <span>
                  <strong>{e.name}</strong>
                  <small className="muted">{e.type === 'team' ? 'Equipe' : 'Personagem'} · {n} aparição(ões)</small>
                </span>
              </button>
            ))}
          </div>
        )
      )}

      {tab === 'map' && (
        <WebMap comics={comics} entities={entities} universes={universes} fixedUniverseId={universe.id} onOpenEntity={onOpenEntity} onOpenComic={onOpenComic} />
      )}
    </section>
  )
}
