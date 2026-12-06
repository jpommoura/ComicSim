import { useState } from 'react'
import { MAX_TAGS } from '../utils.js'

export default function TagInput({ tags, onChange }) {
  const [value, setValue] = useState('')
  const full = tags.length >= MAX_TAGS
  const add = () => {
    const v = value.trim()
    if (!v || full) return
    if (tags.some((x) => x.toLowerCase() === v.toLowerCase())) { setValue(''); return }
    onChange([...tags, v])
    setValue('')
  }
  return (
    <div>
      <div className="tags editable">
        {tags.map((tag) => (
          <span key={tag} className="tag">
            {tag}
            <button type="button" onClick={() => onChange(tags.filter((x) => x !== tag))} aria-label={`Remover ${tag}`}>×</button>
          </span>
        ))}
      </div>
      <div className="inline">
        <input value={value} disabled={full} maxLength={24} placeholder={full ? 'Limite de tags' : 'Nova tag'}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add() } }} />
        <button type="button" className="btn" onClick={add} disabled={full || !value.trim()}>Adicionar</button>
      </div>
      <small className="muted">{tags.length}/{MAX_TAGS} tags</small>
    </div>
  )
}
