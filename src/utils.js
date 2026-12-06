import { useEffect, useState } from 'react'

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now())

export const MAX_TAGS = 5

// Reduz a imagem pra não estourar o localStorage
export const resizeImage = (file, max = 320) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = () => {
      const img = new Image()
      img.onerror = reject
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })

export function useLocalStorage(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? JSON.parse(raw) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      alert('Sem espaço no navegador. Tente usar imagens menores ou exporte um backup.')
    }
  }, [key, value])
  return [value, setValue]
}

/* ---------- Tipos ---------- */
// Toda obra tem a mesma estrutura: uma série com edições dentro.
// `kind` é só a CLASSIFICAÇÃO (série regular, minissérie ou saga).
export const KINDS = ['series', 'miniseries', 'saga']
export const KIND_LABEL = { series: 'Série', miniseries: 'Minissérie', saga: 'Saga' }
export const KIND_PLURAL = { series: 'Séries', miniseries: 'Minisséries', saga: 'Sagas' }

/* ---------- Papéis ---------- */
// Papel do personagem (e de cada versão dele). Vazio = não definido.
export const ROLES = ['hero', 'villain', 'antihero', 'main', 'supporting', 'ally', 'neutral']
export const ROLE_LABEL = {
  hero: 'Herói',
  villain: 'Vilão',
  antihero: 'Anti-herói',
  main: 'Principal',
  supporting: 'Coadjuvante',
  ally: 'Aliado',
  neutral: 'Neutro',
}

/* ---------- Criação / normalização ---------- */
export const newIssue = (o = {}) => ({ id: uid(), number: null, title: '', synopsis: '', characterIds: [], teamIds: [], ...o })

export const newComic = ({ title, universeId, kind = 'series' }) => ({
  id: uid(),
  kind,
  title,
  synopsis: '',
  description: '',
  cover: null,
  releaseYear: null,
  storyOrder: null, // cronologia (aceita decimal)
  manualOrder: null, // posição manual dentro do ano (arrasto)
  universeId: universeId || null,
  tags: [],
  issues: [], // edições (cada uma com quem aparece)
  createdAt: Date.now(),
})

// Também converte dados antigos: a antiga "HQ avulsa" vira uma série com 1 edição
export const normalizeComic = (c) => {
  const issues = (c.issues || []).map((i) => newIssue({ ...i, id: i.id || uid() }))
  const oldSingle = !KINDS.includes(c.kind) || c.kind === 'issue'
  if (oldSingle && !issues.length && ((c.characterIds || []).length || (c.teamIds || []).length || c.number != null)) {
    issues.push(newIssue({ number: c.number ?? 1, title: '', characterIds: c.characterIds || [], teamIds: c.teamIds || [] }))
  }
  const { number, characterIds, teamIds, ...rest } = c // eslint-disable-line no-unused-vars
  return {
  synopsis: '',
  description: '',
  cover: null,
  releaseYear: null,
  storyOrder: null,
  manualOrder: null,
  universeId: null,
  tags: [],
  createdAt: Date.now(),
  ...rest,
  kind: KINDS.includes(c.kind) ? c.kind : 'series',
  issues,
  }
}

// Personagem ou equipe
export const newVersion = (o = {}) => ({ id: uid(), name: '', photo: null, description: '', role: '', ...o })

export const newEntity = ({ name, type = 'character', universeId = null }) => ({
  id: uid(),
  type, // 'character' | 'team'
  name,
  photo: null,
  description: '',
  universeId,
  role: '', // papel (ROLES)
  versions: [], // outras versões do mesmo personagem: { id, name, photo, description, role }
  memberIds: [], // só equipes
  createdAt: Date.now(),
})

export const normalizeEntity = (e) => ({
  type: 'character',
  photo: null,
  description: '',
  universeId: null,
  role: '',
  versions: [],
  memberIds: [],
  createdAt: Date.now(),
  ...e,
  symbol: undefined, // opção antiga, não existe mais
})

// Cada edição é uma "unidade" de aparição
export const appearanceUnits = (comic) =>
  (comic.issues || []).map((i) => ({ comic, issue: i, characterIds: i.characterIds || [], teamIds: i.teamIds || [] }))

// Todos os personagens/equipes que aparecem na obra (somando as edições)
export const comicCast = (comic) => {
  const chars = new Set()
  const teams = new Set()
  appearanceUnits(comic).forEach((u) => {
    u.characterIds.forEach((id) => chars.add(id))
    u.teamIds.forEach((id) => teams.add(id))
  })
  return { characterIds: [...chars], teamIds: [...teams] }
}

/* ---------- Mapa (teia) ---------- */
// Regras:
// - Se a edição tem "centros" (equipes ou personagens-símbolo), os demais ligam aos centros
//   e os centros ligam entre si. Senão, os personagens ligam entre si.
// - Peso da ligação = nº de edições em que os dois estiveram juntos.
export const buildGraph = (comics, entities) => {
  const byId = new Map(entities.map((e) => [e.id, e]))
  const count = new Map()
  const links = new Map()
  const shared = new Map() // chave da ligação -> [{ comic, issue }]
  const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`)
  const add = (a, b, unit) => {
    if (a === b) return
    const k = key(a, b)
    links.set(k, (links.get(k) || 0) + 1)
    if (!shared.has(k)) shared.set(k, [])
    shared.get(k).push(unit)
  }

  comics.forEach((comic) =>
    appearanceUnits(comic).forEach((unit) => {
      const ids = [...new Set([...unit.characterIds, ...unit.teamIds])].filter((id) => byId.has(id))
      ids.forEach((id) => count.set(id, (count.get(id) || 0) + 1))
      const isHub = (id) => byId.get(id).type === 'team'
      const hubs = ids.filter(isHub)
      const others = ids.filter((id) => !isHub(id))
      const pairs = (list) => { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) add(list[i], list[j], unit) }
      if (hubs.length) {
        others.forEach((o) => hubs.forEach((h) => add(o, h, unit)))
        pairs(hubs)
      } else pairs(others)
    })
  )

  const nodes = [...count.entries()].map(([id, n]) => {
    const e = byId.get(id)
    return { id, name: e.name, photo: e.photo, description: e.description, universeId: e.universeId, role: e.role || '', versions: e.versions || [], hub: e.type === 'team', type: e.type, appearances: n, degree: 0 }
  })
  const edges = [...links.entries()].map(([k, weight]) => {
    const [source, target] = k.split('|')
    return { id: k, source, target, weight, units: shared.get(k) }
  })
  const deg = new Map()
  edges.forEach((e) => { deg.set(e.source, (deg.get(e.source) || 0) + 1); deg.set(e.target, (deg.get(e.target) || 0) + 1) })
  nodes.forEach((n) => { n.degree = deg.get(n.id) || 0 })
  return { nodes, edges }
}

/* ---------- Lista: busca, tipos e ordenação ---------- */
export const searchTerms = (text) => text.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)
export const matchesTerms = (c, terms) =>
  terms.every((q) => c.title.toLowerCase().includes(q) || c.tags.some((tag) => tag.toLowerCase().includes(q)))

const byNum = (key) => (a, b) => {
  const x = a[key], y = b[key]
  if (x == null && y == null) return a.createdAt - b.createdAt
  if (x == null) return 1
  if (y == null) return -1
  return x - y || a.createdAt - b.createdAt
}

export const SORTS = ['created', 'title', 'release', 'story']
export const SORT_LABEL = { created: 'Mais recentes', title: 'Título', release: 'Ordem de lançamento', story: 'Cronologia da história' }

// Lançamento: ano (sem ano no fim) → ordem manual no ano → cronologia → criação
export const compareRelease = (a, b) => {
  const ya = a.releaseYear ?? null
  const yb = b.releaseYear ?? null
  if (ya !== yb) {
    if (ya === null) return 1
    if (yb === null) return -1
    return ya - yb
  }
  const ma = a.manualOrder ?? null
  const mb = b.manualOrder ?? null
  if (ma !== null && mb !== null && ma !== mb) return ma - mb
  if (ma !== null && mb === null) return -1
  if (mb !== null && ma === null) return 1
  return byNum('storyOrder')(a, b)
}

export const sortComics = (list, mode) => {
  const arr = [...list]
  if (mode === 'title') return arr.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  if (mode === 'release') return arr.sort(compareRelease)
  if (mode === 'story') return arr.sort(byNum('storyOrder'))
  return arr.sort((a, b) => b.createdAt - a.createdAt)
}

export const sameYear = (a, b) => (a ?? null) === (b ?? null)

// Coloca `item` no ano `year`, depois de prevId (ou antes de nextId), e renumera o ano todo.
// Retorna [{ id, patch }].
export const placeInYear = (all, item, year, prevId, nextId) => {
  const group = all.filter((c) => c.id !== item.id && sameYear(c.releaseYear, year)).sort(compareRelease)
  const p = group.findIndex((c) => c.id === prevId)
  const n = group.findIndex((c) => c.id === nextId)
  const idx = p >= 0 ? p + 1 : n >= 0 ? n : group.length
  group.splice(idx, 0, item)
  return group.map((c, i) => {
    const patch = { manualOrder: i }
    if (c.id === item.id && !sameYear(item.releaseYear, year)) patch.releaseYear = year ?? null
    return { id: c.id, patch }
  })
}

/* ---------- Backup ---------- */
export const buildBackup = (data) => ({ app: 'comicsim', version: 1, exportedAt: new Date().toISOString(), ...data })

export const downloadJSON = (data, filename) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export const parseBackup = (text) => {
  let data
  try { data = JSON.parse(text) } catch { return null }
  if (!data || data.app !== 'comicsim') return null
  const arr = (x) => (Array.isArray(x) ? x : [])
  return {
    comics: arr(data.comics).filter((c) => c && c.id && typeof c.title === 'string').map(normalizeComic),
    entities: arr(data.entities).filter((e) => e && e.id && typeof e.name === 'string').map(normalizeEntity),
    universes: arr(data.universes).filter((u) => u && u.id && typeof u.name === 'string').map((u) => ({ description: '', ...u })),
  }
}

export const mergeById = (current, incoming) => {
  const map = new Map(current.map((x) => [x.id, x]))
  incoming.forEach((x) => map.set(x.id, x))
  return [...map.values()]
}
