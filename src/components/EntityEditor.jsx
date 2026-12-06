import { useMemo } from 'react'
import { appearanceUnits, KIND_LABEL, resizeImage, ROLES, ROLE_LABEL } from '../utils.js'
import VersionsEditor from './VersionsEditor.jsx'
import { Check } from './ListControls.jsx'

// Página de um personagem ou equipe
export default function EntityEditor({ entity: e, entities, comics, universes, onChange, onDelete, onBack, onOpenComic, onOpenEntity, onOpenMap }) {
  const isTeam = e.type === 'team'

  const units = useMemo(
    () => comics.flatMap((c) => appearanceUnits(c)).filter((u) => u.characterIds.includes(e.id) || u.teamIds.includes(e.id)),
    [comics, e.id]
  )
  const byComic = useMemo(() => {
    const m = new Map()
    units.forEach((u) => { if (!m.has(u.comic.id)) m.set(u.comic.id, { comic: u.comic, issues: [] }); if (u.issue) m.get(u.comic.id).issues.push(u.issue) })
    return [...m.values()]
  }, [units])

  const characters = entities.filter((x) => x.type !== 'team' && x.id !== e.id)
  const teamsOf = entities.filter((x) => x.type === 'team' && (x.memberIds || []).includes(e.id))

  const onPhoto = async (file) => {
    if (!file) return
    try { onChange({ photo: await resizeImage(file, 400) }) } catch { alert('Não consegui ler essa imagem.') }
  }
  const toggleMember = (id) => onChange({ memberIds: e.memberIds.includes(id) ? e.memberIds.filter((x) => x !== id) : [...e.memberIds, id] })

  return (
    <section>
      <button className="link" onClick={onBack}>← Voltar</button>
      <div className="page-head">
        <div className="title-wrap">
          <span className="eyebrow">{isTeam ? 'Equipe' : 'Personagem'}{e.role ? ` · ${ROLE_LABEL[e.role]}` : ''}</span>
          <input className="title-input" value={e.name} onChange={(ev) => onChange({ name: ev.target.value })} placeholder="Nome" />
        </div>
        <div className="inline">
          <button className="btn" onClick={() => onOpenMap(e.id)}>Ver no mapa</button>
          <button className="btn danger-ghost" onClick={() => window.confirm(`Excluir “${e.name}”? Ele sai de todas as HQs.`) && onDelete()}>Excluir</button>
        </div>
      </div>

      <div className="two-col">
        <div className="card stack">
          <label>Descrição<textarea rows={6} value={e.description} onChange={(ev) => onChange({ description: ev.target.value })} placeholder={isTeam ? 'Quem são, objetivo, base…' : 'Quem é, poderes, história…'} /></label>

          <div>
            <span className="label">Aparições ({units.length} edição(ões))</span>
            {byComic.length === 0 ? (
              <p className="muted small">Ainda não aparece em nenhuma HQ.</p>
            ) : (
              <ul className="appearance-list">
                {byComic.map(({ comic, issues }) => (
                  <li key={comic.id}>
                    <button className="link" onClick={() => onOpenComic(comic.id)}>{comic.title || 'Sem título'}</button>
                    <small className="muted">
                      {' '}· {KIND_LABEL[comic.kind]}{comic.releaseYear != null ? ` · ${comic.releaseYear}` : ''}
                      {issues.length ? ` · edições ${issues.map((i) => `#${i.number ?? '?'}`).join(', ')}` : ''}
                    </small>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {isTeam ? (
            <div>
              <span className="label">Membros ({e.memberIds.length})</span>
              <small className="muted">Só informativo: no mapa, as ligações vêm de quem aparece junto nas HQs.</small>
              <div className="picker-list tall">
                {characters.length ? characters.map((c) => <Check key={c.id} on={e.memberIds.includes(c.id)} label={c.name} onToggle={() => toggleMember(c.id)} />) : <small className="muted">Crie personagens primeiro.</small>}
              </div>
            </div>
          ) : (
            teamsOf.length > 0 && (
              <div>
                <span className="label">Equipes</span>
                <div className="tags">{teamsOf.map((t) => <button key={t.id} className="tag" onClick={() => onOpenEntity(t.id)}>{t.name}</button>)}</div>
              </div>
            )
          )}
        </div>

        <div className="card stack">
          <div className="poster-field">
            <span className="label">Foto</span>
            <label className="poster-upload square">
              {e.photo ? <img src={e.photo} alt={e.name} /> : <span>+ Foto<br /><small>opcional</small></span>}
              <input type="file" accept="image/*" hidden onChange={(ev) => onPhoto(ev.target.files[0])} />
            </label>
            {e.photo && <button className="link small" onClick={() => onChange({ photo: null })}>Remover foto</button>}
          </div>
          <div>
            <span className="label">Tipo</span>
            <div className="kind-switch" role="group">
              <button type="button" className={!isTeam ? 'active' : ''} onClick={() => onChange({ type: 'character' })}>Personagem</button>
              <button type="button" className={isTeam ? 'active' : ''} onClick={() => onChange({ type: 'team' })}>Equipe</button>
            </div>
          </div>
          <label>
            Papel
            <select value={e.role || ''} onChange={(ev) => onChange({ role: ev.target.value })}>
              <option value="">Não definido</option>
              {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
          </label>
          <label>
            Universo
            <select value={e.universeId || ''} onChange={(ev) => onChange({ universeId: ev.target.value || null })}>
              <option value="">Nenhum</option>
              {universes.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </label>
        </div>
      </div>

      <VersionsEditor entity={e} onChange={onChange} />
    </section>
  )
}
