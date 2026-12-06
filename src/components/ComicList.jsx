import { useEffect, useMemo, useState } from 'react'
import { useShortcut } from '../shortcuts.js'
import { KINDS, KIND_LABEL, matchesTerms, newComic, searchTerms, SORTS, SORT_LABEL, sortComics, useLocalStorage } from '../utils.js'
import ComicCard from './ComicCard.jsx'
import ComicGrid from './ComicGrid.jsx'
import { KindChecks, SearchBox } from './ListControls.jsx'

// Lista de obras com busca, tipos, universo e ordenação.
// fixedUniverseId: usada dentro da página do universo (esconde o filtro de universo).
export default function ComicList({ comics, universes, entitiesById, onCreate, onOpen, onPatch, fixedUniverseId, storageKey = 'comicsim:list', title = 'HQs', subtitle }) {
  const [showForm, setShowForm] = useState(false)
  useShortcut('new', () => setShowForm(true))
  const [newTitle, setNewTitle] = useState('')
  const [newKind, setNewKind] = useState('series')
  const [newUniverse, setNewUniverse] = useState('')
  const [rawKinds, setKinds] = useLocalStorage(`${storageKey}:classes`, [...KINDS])
  const kinds = rawKinds.filter((k) => KINDS.includes(k))
  const [sort, setSort] = useLocalStorage(`${storageKey}:sort`, fixedUniverseId ? 'story' : 'release')
  const [filterUniverse, setFilterUniverse] = useState('all')
  const [search, setSearch] = useState('')
  const toggleKind = (k) => setKinds((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]))

  const base = fixedUniverseId ? comics.filter((c) => c.universeId === fixedUniverseId) : comics
  const universeName = (id) => universes.find((u) => u.id === id)?.name

  const visible = useMemo(() => {
    const terms = searchTerms(search)
    return sortComics(
      base.filter((c) => {
        if (!kinds.includes(c.kind)) return false
        if (!fixedUniverseId) {
          if (filterUniverse === 'none' && c.universeId) return false
          if (filterUniverse !== 'all' && filterUniverse !== 'none' && c.universeId !== filterUniverse) return false
        }
        return matchesTerms(c, terms)
      }),
      sort
    )
  }, [base, kinds, filterUniverse, search, sort, fixedUniverseId])

  const submit = (e) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    onCreate(newComic({ title: newTitle.trim(), kind: newKind, universeId: fixedUniverseId || newUniverse }))
    closeForm()
  }

  const closeForm = () => {
    setNewTitle(''); setNewKind('series'); setNewUniverse(''); setShowForm(false)
  }

  // Esc fecha a janela de nova obra
  useEffect(() => {
    if (!showForm) return
    const onKey = (e) => e.key === 'Escape' && closeForm()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showForm])

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>{title}</h1>
          <p className="muted">{subtitle ?? `${base.length} obra(s)`}</p>
        </div>
        <button className="btn primary" onClick={() => setShowForm(true)}>+ Nova série</button>
      </div>

      {showForm && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && closeForm()}>
          <form className="card create-modal" onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="create-title">
            <div className="create-head">
              <div>
                <h2 id="create-title">Nova obra</h2>
                <p className="muted small">Escolha a classificação e dê um título. As edições você adiciona depois.</p>
              </div>
              <button type="button" className="icon" onClick={closeForm} aria-label="Fechar">✕</button>
            </div>

            <div className="create-kind" role="radiogroup" aria-label="Classificação">
              {KINDS.map((k) => (
                <button key={k} type="button" role="radio" aria-checked={newKind === k} className={newKind === k ? 'active' : ''} onClick={() => setNewKind(k)}>
                  <span className={`create-kind-icon ${k}`} aria-hidden />
                  {KIND_LABEL[k]}
                </button>
              ))}
            </div>

            <label>
              Título
              <input className="create-title-input" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Ex.: Action Comics, Crise nas Infinitas Terras…" autoFocus />
            </label>
            {!fixedUniverseId && (
              <label>
                Universo
                <select value={newUniverse} onChange={(e) => setNewUniverse(e.target.value)}>
                  <option value="">Nenhum</option>
                  {universes.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </label>
            )}

            <div className="create-foot">
              <button type="button" className="btn" onClick={closeForm}>Cancelar</button>
              <button className="btn primary" type="submit" disabled={!newTitle.trim()}>Criar</button>
            </div>
          </form>
        </div>
      )}

      {base.length > 0 && (
        <>
          <div className="filters">
            <SearchBox value={search} onChange={setSearch} />
            {!fixedUniverseId && (
              <select value={filterUniverse} onChange={(e) => setFilterUniverse(e.target.value)}>
                <option value="all">Todos os universos</option>
                <option value="none">Sem universo</option>
                {universes.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            )}
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordenar">
              {SORTS.map((m) => <option key={m} value={m}>Ordenar: {SORT_LABEL[m]}</option>)}
            </select>
          </div>
          <KindChecks kinds={kinds} onToggle={toggleKind} />
          {sort !== 'release' && visible.length > 1 && <p className="muted small reorder-hint">Ordene por lançamento pra arrastar e reordenar as obras do mesmo ano.</p>}
        </>
      )}

      {visible.length === 0 ? (
        <div className="empty">
          <p>{base.length ? 'Nada encontrado com esses filtros.' : 'Nenhuma obra ainda.'}</p>
          {!base.length && <p className="muted">Crie uma série pra começar (depois você classifica como série, minissérie ou saga).</p>}
        </div>
      ) : (
        <ComicGrid
          items={visible}
          allComics={comics}
          reorderable={sort === 'release'}
          onPatch={onPatch}
          renderCard={(c) => <ComicCard comic={c} universeName={fixedUniverseId ? null : universeName(c.universeId)} entitiesById={entitiesById} onOpen={onOpen} />}
        />
      )}
    </section>
  )
}
