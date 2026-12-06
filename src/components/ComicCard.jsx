import { comicCast, KIND_LABEL } from '../utils.js'

// Card resumido: tipo, universo, edições, anos e personagens
export default function ComicCard({ comic: c, universeName, entitiesById, onOpen }) {
  const cast = comicCast(c)
  const cover = c.cover || cast.characterIds.map((id) => entitiesById?.get(id)?.photo).find(Boolean)
  return (
    <button className="film-card" onClick={() => onOpen(c.id)}>
      <div className={`poster ${c.cover ? 'has-poster' : ''}`}>
        {cover ? <img src={cover} alt="" /> : <span>{(c.title || '?').slice(0, 1).toUpperCase()}</span>}
      </div>
      <div className="film-card-body">
        <div className="card-badges">
          <span className={`kind-badge kind-${c.kind}`}>{KIND_LABEL[c.kind]}</span>
          {universeName && <span className="universe-badge">{universeName}</span>}
        </div>
        <h3>{c.title || 'Sem título'}</h3>
        <div className="stats">
          <span>{c.issues.length} edição(ões)</span>
          {(c.releaseYear != null || c.storyOrder != null) && (
            <span>
              {[c.releaseYear != null && `Lançamento ${c.releaseYear}`, c.storyOrder != null && `Cronologia ${c.storyOrder}`].filter(Boolean).join(' · ')}
            </span>
          )}
          <span>{cast.characterIds.length} personagem(ns){cast.teamIds.length ? ` · ${cast.teamIds.length} equipe(s)` : ''}</span>
        </div>
      </div>
    </button>
  )
}
