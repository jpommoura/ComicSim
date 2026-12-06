import { useState } from 'react'
import TagInput from './TagInput.jsx'
import IssuesEditor from './IssuesEditor.jsx'
import { comicCast, KINDS, KIND_LABEL, newIssue, resizeImage } from '../utils.js'
import { useShortcut } from '../shortcuts.js'

export default function ComicEditor({ comic, universes, entities, entitiesById, onChange, onDelete, onBack, onOpenUniverse, onOpenEntity, onCreateEntity }) {
  const [tab, setTab] = useState('geral')
  const [focusIssue, setFocusIssue] = useState(null)
  useShortcut('new', () => {
    const next = comic.issues.reduce((m, i) => Math.max(m, Number(i.number) || 0), 0) + 1
    const issue = newIssue({ number: next })
    onChange((c) => ({ ...c, issues: [...c.issues, issue] }))
    setTab('edicoes')
    setFocusIssue(issue.id)
  })
  const universe = universes.find((u) => u.id === comic.universeId)
  const cast = comicCast(comic)
  const numOrNull = (v) => (v === '' ? null : Number(v))

  const onCover = async (file) => {
    if (!file) return
    try { onChange({ cover: await resizeImage(file, 600) }) } catch { alert('Não consegui ler essa imagem.') }
  }

  const TABS = [
    { id: 'geral', label: 'Geral' },
    { id: 'edicoes', label: `Edições (${comic.issues.length})` },
    { id: 'elenco', label: `Personagens (${cast.characterIds.length + cast.teamIds.length})` },
  ]

  return (
    <section>
      <button className="link" onClick={onBack}>← Voltar</button>
      <div className="page-head">
        <div className="title-wrap">
          {universe ? (
            <button className="eyebrow link" onClick={() => onOpenUniverse(universe.id)}>Universo: {universe.name} →</button>
          ) : (
            <span className="eyebrow">{KIND_LABEL[comic.kind]}</span>
          )}
          <input className="title-input" value={comic.title} onChange={(e) => onChange({ title: e.target.value })} placeholder="Título da série" />
        </div>
        <button className="btn danger-ghost" onClick={() => window.confirm(`Excluir “${comic.title}”?`) && onDelete()}>Excluir série</button>
      </div>

      <div className="tabs">
        {TABS.map((tb) => <button key={tb.id} className={tab === tb.id ? 'active' : ''} onClick={() => setTab(tb.id)}>{tb.label}</button>)}
      </div>

      {tab === 'geral' && (
        <div className="two-col">
          <div className="card stack">
            <label>Sinopse<textarea rows={4} value={comic.synopsis} onChange={(e) => onChange({ synopsis: e.target.value })} placeholder="Do que se trata?" /></label>
            <label>Descrição / notas<textarea rows={8} value={comic.description} onChange={(e) => onChange({ description: e.target.value })} placeholder="Ideias, arcos, referências…" /></label>
          </div>
          <div className="card stack">
            <div>
              <span className="label">Classificação</span>
              <div className="kind-switch" role="group">
                {KINDS.map((k) => <button key={k} type="button" className={comic.kind === k ? 'active' : ''} onClick={() => onChange({ kind: k })}>{KIND_LABEL[k]}</button>)}
              </div>
              <small className="muted">Só um rótulo: as três funcionam igual, com edições dentro.</small>
            </div>
            <div className="poster-field">
              <span className="label">Capa</span>
              <label className="poster-upload">
                {comic.cover ? <img src={comic.cover} alt="Capa" /> : <span>+ Capa<br /><small>opcional</small></span>}
                <input type="file" accept="image/*" hidden onChange={(e) => onCover(e.target.files[0])} />
              </label>
              {comic.cover && <button className="link small" onClick={() => onChange({ cover: null })}>Remover capa</button>}
            </div>
            <label>Ano de lançamento<input type="number" value={comic.releaseYear ?? ''} onChange={(e) => onChange({ releaseYear: numOrNull(e.target.value) })} placeholder="Ex.: 1986" /></label>
            <label>
              Cronologia
              <input type="number" step="any" value={comic.storyOrder ?? ''} onChange={(e) => onChange({ storyOrder: numOrNull(e.target.value) })} placeholder="Ex.: 1986 ou 12.5" />
              <small className="muted">Posição na linha do tempo da história (aceita decimais).</small>
            </label>
            <label>
              Universo
              <select value={comic.universeId || ''} onChange={(e) => onChange({ universeId: e.target.value || null })}>
                <option value="">Nenhum</option>
                {universes.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </label>
            <div><span className="label">Tags</span><TagInput tags={comic.tags} onChange={(tags) => onChange({ tags })} /></div>
          </div>
        </div>
      )}

      {tab === 'edicoes' && <IssuesEditor focusId={focusIssue} comic={comic} entities={entities} entitiesById={entitiesById} onChange={onChange} onCreateEntity={onCreateEntity} />}

      {tab === 'elenco' && (
        <div className="stack">
          <p className="muted small">Todos que aparecem nesta série (somando as edições). Pra mudar, use a aba Edições.</p>
          {cast.characterIds.length + cast.teamIds.length === 0 ? (
            <div className="empty"><p>Ninguém marcado ainda.</p></div>
          ) : (
            <div className="entity-grid">
              {[...cast.teamIds, ...cast.characterIds].map((id) => entitiesById.get(id)).filter(Boolean).map((e) => {
                const n = comic.issues.filter((i) => (i.characterIds || []).includes(e.id) || (i.teamIds || []).includes(e.id)).length
                return (
                  <button key={e.id} className="entity-chip" onClick={() => onOpenEntity(e.id)}>
                    {e.photo ? <img className="avatar" src={e.photo} alt="" /> : <span className={`avatar avatar-empty ${e.type === 'team' ? 'hub' : ''}`}>{e.name.slice(0, 1).toUpperCase()}</span>}
                    <span>
                      <strong>{e.name}</strong>
                      <small className="muted">{e.type === 'team' ? 'Equipe' : 'Personagem'}{` · ${n} edição(ões)`}</small>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
