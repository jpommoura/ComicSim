import { useEffect, useState } from 'react'
import { newIssue } from '../utils.js'
import AppearancePicker from './AppearancePicker.jsx'

// Edições da série (vale pra série, minissérie e saga): número, título, sinopse e quem aparece em cada uma
export default function IssuesEditor({ focusId, comic, entities, entitiesById, onChange, onCreateEntity }) {
  const [openId, setOpenId] = useState(focusId || null)
  useEffect(() => { if (focusId) setOpenId(focusId) }, [focusId])
  const issues = comic.issues

  const patchIssue = (id, patch) => onChange((c) => ({ ...c, issues: c.issues.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))
  const add = () => {
    const next = issues.reduce((m, i) => Math.max(m, Number(i.number) || 0), 0) + 1
    const issue = newIssue({ number: next, title: '' })
    onChange((c) => ({ ...c, issues: [...c.issues, issue] }))
    setOpenId(issue.id)
  }
  const remove = (id) => {
    if (!window.confirm('Excluir esta edição?')) return
    onChange((c) => ({ ...c, issues: c.issues.filter((i) => i.id !== id) }))
  }
  const move = (id, dir) =>
    onChange((c) => {
      const list = [...c.issues]
      const i = list.findIndex((x) => x.id === id)
      const j = i + dir
      if (j < 0 || j >= list.length) return c
      ;[list[i], list[j]] = [list[j], list[i]]
      return { ...c, issues: list }
    })
  const names = (ids) => ids.map((id) => entitiesById.get(id)?.name).filter(Boolean)

  return (
    <div className="stack">
      {issues.length === 0 && (
        <div className="empty"><p>Nenhuma edição ainda.</p><p className="muted">Adicione as edições e marque quem aparece em cada uma.</p></div>
      )}
      {issues.map((i, idx) => {
        const open = openId === i.id
        const people = [...names(i.teamIds || []), ...names(i.characterIds || [])]
        return (
          <div key={i.id} className={`card issue-card ${open ? 'open' : ''}`}>
            <div className="issue-head">
              <button className="issue-toggle" onClick={() => setOpenId(open ? null : i.id)}>
                <span className="issue-num">#{i.number ?? idx + 1}</span>
                <span className="issue-title">{i.title || 'Sem título'}</span>
                <small className="muted clamp">{people.length ? people.join(' · ') : 'ninguém marcado'}</small>
              </button>
              <div className="inline">
                <button className="icon" onClick={() => move(i.id, -1)} disabled={idx === 0} title="Subir">↑</button>
                <button className="icon" onClick={() => move(i.id, 1)} disabled={idx === issues.length - 1} title="Descer">↓</button>
                <button className="icon danger" onClick={() => remove(i.id)} title="Excluir edição">🗑</button>
              </div>
            </div>
            {open && (
              <div className="stack issue-body">
                <div className="field-row">
                  <label>Número<input type="number" value={i.number ?? ''} onChange={(e) => patchIssue(i.id, { number: e.target.value === '' ? null : Number(e.target.value) })} /></label>
                  <label>Título<input value={i.title} onChange={(e) => patchIssue(i.id, { title: e.target.value })} placeholder="Título da edição" /></label>
                </div>
                <label>Sinopse<textarea rows={3} value={i.synopsis} onChange={(e) => patchIssue(i.id, { synopsis: e.target.value })} placeholder="O que acontece nesta edição?" /></label>
                <AppearancePicker
                  entities={entities}
                  universeId={comic.universeId}
                  characterIds={i.characterIds || []}
                  teamIds={i.teamIds || []}
                  onChange={(patch) => patchIssue(i.id, patch)}
                  onCreateEntity={onCreateEntity}
                />
              </div>
            )}
          </div>
        )
      })}
      <button className="btn primary self-start" onClick={add}>+ Nova edição</button>
    </div>
  )
}
