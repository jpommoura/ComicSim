import { useState } from 'react'
import { placeInYear, sameYear } from '../utils.js'
import { useDragReorder } from './useDragReorder.js'

const gripIcon = (
  <svg viewBox="0 0 10 16" width="10" height="16" aria-hidden><g fill="currentColor"><circle cx="2" cy="2" r="1.5" /><circle cx="8" cy="2" r="1.5" /><circle cx="2" cy="8" r="1.5" /><circle cx="8" cy="8" r="1.5" /><circle cx="2" cy="14" r="1.5" /><circle cx="8" cy="14" r="1.5" /></g></svg>
)

// Grade de obras. Com `reorderable` (ordem de lançamento), arrasta pela alça ⠿:
// ao lado de uma obra do mesmo ano só reordena; entre obras de outro ano pergunta se muda o ano.
export default function ComicGrid({ items, allComics, reorderable, renderCard, onPatch }) {
  const [pending, setPending] = useState(null)
  const ids = items.map((c) => c.id)
  const byId = Object.fromEntries(items.map((c) => [c.id, c]))

  const onDrop = (id, order) => {
    if (order.join() === ids.join()) return
    const i = order.indexOf(id)
    const item = byId[id]
    const prev = byId[order[i - 1]]
    const next = byId[order[i + 1]]
    const year = item.releaseYear ?? null
    if ((prev && sameYear(prev.releaseYear, year)) || (next && sameYear(next.releaseYear, year))) {
      onPatch(placeInYear(allComics, item, year, prev?.id, next?.id))
      return
    }
    const years = [...new Set([prev, next].filter(Boolean).map((c) => c.releaseYear ?? null))]
    setPending({ item, prevId: prev?.id, nextId: next?.id, years })
  }

  const { drag, order, startDrag, cardRef, gridRef } = useDragReorder(ids, onDrop)
  const yearLabel = (y) => (y == null ? 'sem ano' : String(y))
  const confirm = (y) => {
    onPatch(placeInYear(allComics, pending.item, y, pending.prevId, pending.nextId))
    setPending(null)
  }

  return (
    <>
      <div className="film-grid" ref={gridRef}>
        {order.map((id) => {
          const c = byId[id]
          if (!c) return null
          return (
            <div key={id} ref={cardRef(id)} className={`film-card-wrap ${drag?.id === id ? 'drag-placeholder' : ''}`}>
              {reorderable && items.length > 1 && (
                <span className="drag-handle" title="Arraste pra reordenar" onPointerDown={(e) => startDrag(e, id)}>{gripIcon}</span>
              )}
              {renderCard(c)}
            </div>
          )
        })}
      </div>

      {drag && byId[drag.id] && (
        <div className="film-card-wrap drag-ghost" style={{ width: drag.w, left: drag.x - drag.offX, top: drag.y - drag.offY }} aria-hidden>
          <span className="drag-handle">{gripIcon}</span>
          {renderCard(byId[drag.id])}
        </div>
      )}

      {pending && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setPending(null)}>
          <div className="card modal stack" role="dialog" aria-modal="true">
            <h3>Ano de lançamento diferente</h3>
            <p className="small">
              “{pending.item.title || 'Sem título'}” é de {yearLabel(pending.item.releaseYear)}, mas você soltou entre obras de{' '}
              {pending.years.map(yearLabel).join(' / ')}. Quer mudar o ano de lançamento?
            </p>
            {pending.years.map((y) => (
              <button key={String(y)} className="btn primary" onClick={() => confirm(y)}>
                {y == null ? 'Remover ano de lançamento' : `Mudar lançamento para ${y}`}
              </button>
            ))}
            <button className="btn" onClick={() => setPending(null)}>Cancelar</button>
          </div>
        </div>
      )}
    </>
  )
}
