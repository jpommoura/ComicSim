import { useEffect, useMemo, useRef, useState } from 'react'
import { buildBackup, downloadJSON, mergeById, normalizeComic, normalizeEntity, parseBackup, useLocalStorage } from './utils.js'
import ComicList from './components/ComicList.jsx'
import ComicEditor from './components/ComicEditor.jsx'
import EntityList from './components/EntityList.jsx'
import EntityEditor from './components/EntityEditor.jsx'
import UniverseManager from './components/UniverseManager.jsx'
import UniverseDetail from './components/UniverseDetail.jsx'
import WebMap from './components/WebMap.jsx'
import { UndoProvider, UndoToast, useUndoState } from './undo.jsx'
import { emit } from './shortcuts.js'

// Rotas por hash: #/comics, #/characters, #/universes, #/map(/:foco), #/comic/:id, #/entity/:id, #/universe/:id
const parseHash = () => {
  const [, page = 'comics', id] = window.location.hash.replace(/^#/, '').split('/')
  return { page: page || 'comics', id }
}

const HOME_TABS = [
  { id: 'comics', label: 'HQs' },
  { id: 'characters', label: 'Personagens' },
  { id: 'universes', label: 'Universos' },
  { id: 'map', label: 'Mapa' },
]

export default function App() {
  const [comics, setComics] = useLocalStorage('comicsim:comics', [])
  const [entities, setEntities] = useLocalStorage('comicsim:entities', [])
  const [universes, setUniverses] = useLocalStorage('comicsim:universes', [])
  const [theme, setTheme] = useLocalStorage('comicsim:theme', 'dark')
  const [route, setRoute] = useState(parseHash)
  const [depth, setDepth] = useState(0)
  const fileRef = useRef(null)
  const { toast, showUndo, undo, dismiss } = useUndoState()

  // Migração: garante os campos novos em dados salvos antes
  useEffect(() => {
    setComics((prev) => prev.map(normalizeComic))
    setEntities((prev) => prev.map(normalizeEntity))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => {
    const onHash = () => { setRoute(parseHash()); window.scrollTo({ top: 0 }) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Atalho: Alt+N = novo (série, personagem ou universo, conforme a tela; dentro da série, nova edição)
  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyN') { e.preventDefault(); emit('new') }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const entitiesById = useMemo(() => new Map(entities.map((e) => [e.id, e])), [entities])

  const go = (path) => { setDepth((d) => d + 1); window.location.hash = path }
  const back = (fallback) => {
    if (depth > 0) { setDepth((d) => d - 1); window.history.back() }
    else window.location.hash = fallback
  }

  /* ---------- Obras ---------- */
  const updateComic = (id, patch) =>
    setComics((prev) => prev.map((c) => (c.id === id ? (typeof patch === 'function' ? patch(c) : { ...c, ...patch }) : c)))
  const patchComics = (patches) =>
    setComics((prev) => prev.map((c) => { const p = patches.find((x) => x.id === c.id); return p ? { ...c, ...p.patch } : c }))
  const createComic = (comic) => { setComics((prev) => [comic, ...prev]); go(`/comic/${comic.id}`) }
  const deleteComic = (id) => {
    const index = comics.findIndex((c) => c.id === id)
    const removed = comics[index]
    setComics((prev) => prev.filter((c) => c.id !== id))
    window.location.hash = '/comics'
    if (removed) showUndo(`“${removed.title || 'Sem título'}” excluída`, () => {
      setComics((prev) => (prev.some((c) => c.id === id) ? prev : [...prev.slice(0, index), removed, ...prev.slice(index)]))
      window.location.hash = `/comic/${id}`
    })
  }

  /* ---------- Personagens / equipes ---------- */
  const createEntity = (e) => setEntities((prev) => [...prev, e])
  const updateEntity = (id, patch) => setEntities((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)))
  const deleteEntity = (id) => {
    const snap = { comics, entities }
    const removed = entities.find((e) => e.id === id)
    const strip = (o) => ({ ...o, characterIds: (o.characterIds || []).filter((x) => x !== id), teamIds: (o.teamIds || []).filter((x) => x !== id) })
    setComics((prev) => prev.map((c) => ({ ...strip(c), issues: c.issues.map(strip) })))
    setEntities((prev) => prev.filter((e) => e.id !== id).map((e) => ({ ...e, memberIds: (e.memberIds || []).filter((x) => x !== id) })))
    window.location.hash = '/characters'
    if (removed) showUndo(`“${removed.name}” excluído`, () => {
      setComics(snap.comics)
      setEntities(snap.entities)
      window.location.hash = `/entity/${id}`
    })
  }

  /* ---------- Universos ---------- */
  const updateUniverse = (id, patch) => setUniverses((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)))
  const deleteUniverse = (id) => {
    const snap = { comics, entities, universes }
    const removed = universes.find((u) => u.id === id)
    setUniverses((prev) => prev.filter((u) => u.id !== id))
    setComics((prev) => prev.map((c) => (c.universeId === id ? { ...c, universeId: null } : c)))
    setEntities((prev) => prev.map((e) => (e.universeId === id ? { ...e, universeId: null } : e)))
    window.location.hash = '/universes'
    if (removed) showUndo(`Universo “${removed.name}” excluído`, () => {
      setUniverses(snap.universes); setComics(snap.comics); setEntities(snap.entities)
      window.location.hash = `/universe/${id}`
    })
  }

  /* ---------- Backup ---------- */
  const exportData = () => downloadJSON(buildBackup({ comics, entities, universes }), `comicsim-backup-${new Date().toISOString().slice(0, 10)}.json`)
  const importData = async (file) => {
    if (!file) return
    const data = parseBackup(await file.text())
    fileRef.current.value = ''
    if (!data) { alert('Arquivo inválido: não é um backup do ComicSim.'); return }
    const msg = `${data.comics.length} obra(s), ${data.entities.length} personagem(ns)/equipe(s), ${data.universes.length} universo(s).`
    if (window.confirm(`${msg}\n\nOK = juntar com o que já existe\nCancelar = outras opções`)) {
      setComics((p) => mergeById(p, data.comics)); setEntities((p) => mergeById(p, data.entities)); setUniverses((p) => mergeById(p, data.universes))
    } else if (window.confirm('Substituir TUDO pelos dados do backup?')) {
      setComics(data.comics); setEntities(data.entities); setUniverses(data.universes)
    }
  }
  /* ---------- Páginas ---------- */
  const openComic = (id) => go(`/comic/${id}`)
  const openEntity = (id) => go(`/entity/${id}`)
  const openUniverse = (id) => go(`/universe/${id}`)

  const comic = route.page === 'comic' && comics.find((c) => c.id === route.id)
  const entity = route.page === 'entity' && entities.find((e) => e.id === route.id)
  const universe = route.page === 'universe' && universes.find((u) => u.id === route.id)
  const homeIndex = HOME_TABS.findIndex((t) => t.id === route.page)

  let page
  if (comic) {
    page = (
      <ComicEditor key={comic.id} comic={comic} universes={universes} entities={entities} entitiesById={entitiesById}
        onChange={(patch) => updateComic(comic.id, patch)} onDelete={() => deleteComic(comic.id)} onBack={() => back('/comics')}
        onOpenUniverse={openUniverse} onOpenEntity={openEntity} onCreateEntity={createEntity} />
    )
  } else if (entity) {
    page = (
      <EntityEditor key={entity.id} entity={entity} entities={entities} comics={comics} universes={universes}
        onChange={(patch) => updateEntity(entity.id, patch)} onDelete={() => deleteEntity(entity.id)} onBack={() => back('/characters')}
        onOpenComic={openComic} onOpenEntity={openEntity} onOpenMap={(id) => go(`/map/${id}`)} />
    )
  } else if (universe) {
    page = (
      <UniverseDetail key={universe.id} universe={universe} comics={comics} entities={entities} entitiesById={entitiesById} universes={universes}
        onChange={(patch) => updateUniverse(universe.id, patch)} onDelete={() => deleteUniverse(universe.id)} onBack={() => back('/universes')}
        onOpenComic={openComic} onOpenEntity={openEntity} onCreateComic={createComic} onPatchComics={patchComics} />
    )
  } else if (homeIndex >= 0) {
    page = (
      <>
        <div className="segmented-wrap">
          <div className="segmented four" role="tablist">
            <span className="segmented-thumb" style={{ transform: `translateX(${homeIndex * 100}%)` }} aria-hidden />
            {HOME_TABS.map((tb) => (
              <button key={tb.id} role="tab" aria-selected={route.page === tb.id} className={route.page === tb.id ? 'active' : ''} onClick={() => (window.location.hash = `/${tb.id}`)}>
                {tb.label}
                {tb.id === 'comics' && <span className="count">{comics.length}</span>}
                {tb.id === 'characters' && <span className="count">{entities.length}</span>}
                {tb.id === 'universes' && <span className="count">{universes.length}</span>}
              </button>
            ))}
          </div>
        </div>

        {route.page === 'comics' && (
          <ComicList comics={comics} universes={universes} entitiesById={entitiesById} onCreate={createComic} onOpen={openComic} onPatch={patchComics} />
        )}
        {route.page === 'characters' && (
          <EntityList entities={entities} comics={comics} universes={universes} onCreate={(e) => { createEntity(e); openEntity(e.id) }} onOpen={openEntity} />
        )}
        {route.page === 'universes' && (
          <UniverseManager universes={universes} comics={comics} entities={entities} setUniverses={setUniverses} onOpen={openUniverse} />
        )}
        {route.page === 'map' && (
          <>
            <div className="page-head"><div><h1>Mapa</h1><p className="muted">A teia de quem aparece com quem.</p></div></div>
            <WebMap key={route.id || 'map'} comics={comics} entities={entities} universes={universes} focusId={route.id} onOpenEntity={openEntity} onOpenComic={openComic} />
          </>
        )}
      </>
    )
  } else {
    page = (
      <div className="empty">
        <p>Não encontrado.</p>
        <button className="link" onClick={() => (window.location.hash = '/comics')}>← Voltar pro início</button>
      </div>
    )
  }

  return (
    <UndoProvider value={showUndo}>
      <div className="app">
        <header className="topbar">
          <button className="logo" onClick={() => (window.location.hash = '/comics')}>COMIC<span>SIM</span></button>
          <nav>
            <button className="btn small" onClick={exportData} title="Baixar um backup em JSON">⬇ Exportar</button>
            <button className="btn small" onClick={() => fileRef.current.click()} title="Carregar um backup">⬆ Importar</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => importData(e.target.files[0])} />
            <button className="theme-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Trocar tema">
              {theme === 'dark' ? '☀' : '☾'}
            </button>
          </nav>
        </header>
        <main className="content">{page}</main>
        <footer className="footer"><span>ComicSim · seus dados ficam salvos neste navegador (use Exportar pra fazer backup) · Alt+N = novo</span></footer>
      </div>
      <UndoToast toast={toast} onUndo={undo} onDismiss={dismiss} />
    </UndoProvider>
  )
}
