import { newVersion, resizeImage, ROLES, ROLE_LABEL } from '../utils.js'

// Versões do mesmo personagem (ex.: Pós-Crise, Rebirth, Terra-2). No mapa ele continua sendo um nó só.
export default function VersionsEditor({ entity, onChange }) {
  const versions = entity.versions || []
  const set = (list) => onChange({ versions: list })
  const patch = (id, p) => set(versions.map((v) => (v.id === id ? { ...v, ...p } : v)))
  const add = () => set([...versions, newVersion({ name: `${entity.name} (nova versão)`, role: entity.role || '' })])
  const remove = (id) => { if (window.confirm('Excluir esta versão?')) set(versions.filter((v) => v.id !== id)) }
  const onPhoto = async (id, file) => {
    if (!file) return
    try { patch(id, { photo: await resizeImage(file, 400) }) } catch { alert('Não consegui ler essa imagem.') }
  }

  return (
    <div className="card stack versions">
      <div className="section-head">
        <h3>Versões ({versions.length})</h3>
        <button className="btn primary small" onClick={add}>+ Nova versão</button>
      </div>
      {versions.length === 0 ? (
        <p className="muted small">Nenhuma versão extra. Use pra variações do personagem (outra era, outro universo, outro uniforme…). No mapa ele continua sendo um só.</p>
      ) : (
        <div className="version-grid">
          {versions.map((v) => (
            <div key={v.id} className="version-card">
              <label className="poster-upload version-photo">
                {v.photo ? <img src={v.photo} alt={v.name} /> : <span>+ Foto</span>}
                <input type="file" accept="image/*" hidden onChange={(ev) => onPhoto(v.id, ev.target.files[0])} />
              </label>
              <div className="stack version-fields">
                <input value={v.name} onChange={(ev) => patch(v.id, { name: ev.target.value })} placeholder="Nome da versão" />
                <select value={v.role || ''} onChange={(ev) => patch(v.id, { role: ev.target.value })} aria-label="Papel">
                  <option value="">Papel: não definido</option>
                  {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                </select>
                <textarea rows={2} value={v.description} onChange={(ev) => patch(v.id, { description: ev.target.value })} placeholder="O que muda nessa versão?" />
                <div className="inline">
                  {v.photo && <button className="link small" onClick={() => patch(v.id, { photo: null })}>Remover foto</button>}
                  <button className="link small danger-link" onClick={() => remove(v.id)}>Excluir versão</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
