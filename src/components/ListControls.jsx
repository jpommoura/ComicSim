import { KINDS, KIND_PLURAL } from '../utils.js'

// Check amarelo (o mesmo do CineSim)
export function Check({ on, label, onToggle, disabled, children }) {
  const toggle = () => { if (!disabled) onToggle() }
  return (
    <div
      className={`check-row ${disabled ? 'disabled' : ''}`}
      role="checkbox"
      aria-checked={!!on}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onClick={toggle}
      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle() } }}
    >
      <span className={`check-box ${on ? 'on' : ''} ${disabled ? 'disabled' : ''}`} aria-hidden>{on ? '✓' : ''}</span>
      {label != null ? <span>{label}</span> : children}
    </div>
  )
}

// Busca com X pra limpar (Esc também limpa). Vírgula separa termos.
export function SearchBox({ value, onChange, placeholder = 'Buscar por título ou tag (vírgula = os dois)' }) {
  return (
    <div className="search-box">
      <input placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') onChange('') }} />
      {value && <button type="button" className="search-clear" onClick={() => onChange('')} title="Limpar busca" aria-label="Limpar busca">✕</button>}
    </div>
  )
}

// Séries / Minisséries / Sagas
export function KindChecks({ kinds, onToggle }) {
  return (
    <div className="kind-checks" role="group" aria-label="Classificação">
      {KINDS.map((k) => <Check key={k} on={kinds.includes(k)} label={KIND_PLURAL[k]} onToggle={() => onToggle(k)} />)}
    </div>
  )
}
