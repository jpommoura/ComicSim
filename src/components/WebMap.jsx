import { useEffect, useMemo, useRef, useState } from 'react'
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'
import { select } from 'd3-selection'
import { zoom, zoomIdentity } from 'd3-zoom'
import { drag } from 'd3-drag'
import { buildGraph, ROLE_LABEL, useLocalStorage } from '../utils.js'
import { Check } from './ListControls.jsx'

const H = 620

// Mapa em teia: personagens (círculos) e equipes (losangos) ligados por aparições nas mesmas edições.
// Quanto mais ligações, maior, mais chamativo e mais perto do centro. Passar o mouse mostra um card com detalhes.
export default function WebMap({ comics, entities, universes, fixedUniverseId, focusId, onOpenEntity, onOpenComic }) {
  const [universeId, setUniverseId] = useState(fixedUniverseId || 'all')
  const [minApp, setMinApp] = useState(1)
  const [showLabels, setShowLabels] = useLocalStorage('comicsim:map:labels', true)
  const [selected, setSelected] = useState(focusId || null)
  const [pair, setPair] = useState(null) // vizinho escolhido no painel (mostra as HQs em comum)
  const [hover, setHover] = useState(null) // { id, x, y } do card que aparece ao passar o mouse

  const wrapRef = useRef(null)
  const svgRef = useRef(null)
  const sel = useRef({}) // seleções do d3 pra atualizar o destaque sem refazer tudo
  const zoomRef = useRef(null)
  const nodesRef = useRef([])

  const uid = fixedUniverseId || universeId
  const graph = useMemo(() => {
    const cs = uid === 'all' ? comics : uid === 'none' ? comics.filter((c) => !c.universeId) : comics.filter((c) => c.universeId === uid)
    const g = buildGraph(cs, entities)
    const keep = new Set(g.nodes.filter((n) => n.appearances >= minApp).map((n) => n.id))
    return {
      nodes: g.nodes.filter((n) => keep.has(n.id)),
      edges: g.edges.filter((e) => keep.has(e.source) && keep.has(e.target)),
    }
  }, [comics, entities, uid, minApp])

  const maxApp = useMemo(() => Math.max(1, ...buildGraph(comics, entities).nodes.map((n) => n.appearances)), [comics, entities])
  const graphKey = graph.nodes.map((n) => n.id).join() + '|' + graph.edges.map((e) => `${e.id}:${e.weight}`).join()

  // Monta / remonta a simulação quando os dados ou o modo mudam
  useEffect(() => {
    const svg = select(svgRef.current)
    svg.selectAll('*').remove()
    const W = wrapRef.current?.clientWidth || 800
    svg.attr('viewBox', `0 0 ${W} ${H}`)

    const prev = new Map(nodesRef.current.map((n) => [n.id, n]))
    const nodes = graph.nodes.map((n) => {
      const p = prev.get(n.id)
      return { ...n, x: p?.x ?? W / 2 + (Math.random() - 0.5) * 200, y: p?.y ?? H / 2 + (Math.random() - 0.5) * 200 }
    })
    nodesRef.current = nodes
    const edges = graph.edges.map((e) => ({ ...e }))

    // Destaque = nº de ligações (conexões diferentes). t vai de 0 (menos ligado) a 1 (mais ligado)
    const metric = (n) => n.degree
    const maxM = Math.max(1, ...nodes.map(metric))
    const t = (n) => metric(n) / maxM
    const r = (n) => 6 + Math.sqrt(metric(n)) * 5
    const maxW = Math.max(1, ...edges.map((e) => e.weight))

    const root = svg.append('g')
    const z = zoom().scaleExtent([0.25, 4]).on('zoom', (ev) => root.attr('transform', ev.transform))
    svg.call(z).on('dblclick.zoom', null)
    zoomRef.current = { z, svg }
    svg.on('click', (ev) => { if (ev.target === svgRef.current) { setSelected(null); setPair(null) } })

    const link = root.append('g').attr('class', 'map-links').selectAll('line').data(edges).join('line')
      .attr('stroke-width', (d) => 0.8 + (d.weight / maxW) * 4)

    const node = root.append('g').selectAll('g').data(nodes).join('g')
      .attr('class', (d) => `map-node ${d.hub ? 'hub' : ''} ${t(d) >= 0.6 ? 'top' : ''}`)
      .style('cursor', 'pointer')
      .on('mouseenter', (ev, d) => showCard(ev, d.id))
      .on('mousemove', (ev, d) => showCard(ev, d.id))
      .on('mouseleave', () => setHover(null))
      .on('click', (ev, d) => { ev.stopPropagation(); setSelected(d.id); setPair(null) })
      .on('dblclick', (ev, d) => { ev.stopPropagation(); onOpenEntity(d.id) })

    const defs = svg.append('defs')
    node.each(function (d) {
      const g = select(this)
      const rad = r(d)
      // auréola: quanto mais ligações, mais forte
      g.append('circle').attr('class', 'halo').attr('r', rad + 4 + t(d) * 10).style('opacity', 0.05 + t(d) * 0.4)
      if (d.hub) {
        g.append('rect').attr('class', 'shape').attr('width', rad * 1.6).attr('height', rad * 1.6)
          .attr('x', -rad * 0.8).attr('y', -rad * 0.8).attr('rx', 3).attr('transform', 'rotate(45)')
      } else {
        g.append('circle').attr('class', 'shape').attr('r', rad).style('stroke-width', 1 + t(d) * 2.5)
      }
      if (d.photo && !d.hub) {
        const cid = `clip-${d.id.replace(/[^a-zA-Z0-9-]/g, '')}`
        defs.append('clipPath').attr('id', cid).append('circle').attr('r', rad - 2)
        g.append('image').attr('href', d.photo).attr('x', -rad + 2).attr('y', -rad + 2)
          .attr('width', (rad - 2) * 2).attr('height', (rad - 2) * 2)
          .attr('preserveAspectRatio', 'xMidYMid slice').attr('clip-path', `url(#${cid})`)
      } else {
        g.append('text').attr('class', 'initial').attr('text-anchor', 'middle').attr('dy', '0.35em')
          .style('font-size', `${Math.max(10, rad * 0.8)}px`).text(d.name.slice(0, 1).toUpperCase())
      }
      g.append('text').attr('class', 'label').attr('text-anchor', 'middle').attr('y', rad + 15 + t(d) * 3)
        .style('font-size', `${11 + t(d) * 4}px`).text(d.name)
    })

    node.call(
      drag()
        .on('start', (ev, d) => { setHover(null); if (!ev.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y })
        .on('drag', (ev, d) => { d.fx = ev.x; d.fy = ev.y })
        .on('end', (ev, d) => { if (!ev.active) sim.alphaTarget(0); d.fx = null; d.fy = null })
    )

    // Centro: quem tem mais aparições/conexões é puxado com mais força pro meio
    const pull = (n) => 0.015 + 0.09 * (metric(n) / maxM)
    const sim = forceSimulation(nodes)
      .force('link', forceLink(edges).id((d) => d.id).distance((d) => 90 + 40 / d.weight).strength(0.35))
      .force('charge', forceManyBody().strength(-320))
      .force('collide', forceCollide((d) => r(d) + 16))
      .force('x', forceX(W / 2).strength(pull))
      .force('y', forceY(H / 2).strength(pull))
      .on('tick', () => {
        link.attr('x1', (d) => d.source.x).attr('y1', (d) => d.source.y).attr('x2', (d) => d.target.x).attr('y2', (d) => d.target.y)
        node.attr('transform', (d) => `translate(${d.x},${d.y})`)
      })

    sel.current = { node, link, edges }
    applyHighlight()
    return () => sim.stop()
  }, [graphKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Destaque do nó selecionado e dos vizinhos
  const applyHighlight = () => {
    const { node, link } = sel.current
    if (!node) return
    const s = selectedRef.current
    const neigh = new Set()
    if (s) graph.edges.forEach((e) => { if (e.source === s) neigh.add(e.target); if (e.target === s) neigh.add(e.source) })
    const id = (x) => (typeof x === 'object' ? x.id : x)
    node.classed('dim', (d) => !!s && d.id !== s && !neigh.has(d.id)).classed('selected', (d) => d.id === s)
    link.classed('dim', (d) => !!s && id(d.source) !== s && id(d.target) !== s).classed('hot', (d) => !!s && (id(d.source) === s || id(d.target) === s))
  }
  const selectedRef = useRef(selected)
  selectedRef.current = selected
  useEffect(applyHighlight, [selected]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    select(svgRef.current).classed('no-labels', !showLabels)
  }, [showLabels])

  // Card de detalhes: posição relativa à área do mapa
  function showCard(ev, id) {
    const box = wrapRef.current?.getBoundingClientRect()
    if (!box) return
    setHover({ id, x: ev.clientX - box.left, y: ev.clientY - box.top, w: box.width })
  }

  const resetZoom = () => {
    const { z, svg } = zoomRef.current || {}
    if (z) svg.call(z.transform, zoomIdentity)
  }

  const node = graph.nodes.find((n) => n.id === selected)
  const neighbors = node
    ? graph.edges
        .filter((e) => e.source === node.id || e.target === node.id)
        .map((e) => ({ edge: e, other: graph.nodes.find((n) => n.id === (e.source === node.id ? e.target : e.source)) }))
        .filter((x) => x.other)
        .sort((a, b) => b.edge.weight - a.edge.weight)
    : []
  const pairInfo = neighbors.find((x) => x.other.id === pair)

  const hoverNode = hover && graph.nodes.find((n) => n.id === hover.id)
  const hoverTop = hoverNode
    ? graph.edges
        .filter((e) => e.source === hoverNode.id || e.target === hoverNode.id)
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 3)
        .map((e) => graph.nodes.find((n) => n.id === (e.source === hoverNode.id ? e.target : e.source))?.name)
        .filter(Boolean)
    : []

  return (
    <section>
      <div className="filters">
        {!fixedUniverseId && (
          <select value={universeId} onChange={(e) => { setUniverseId(e.target.value); setSelected(null) }}>
            <option value="all">Todos os universos</option>
            <option value="none">Sem universo</option>
            {universes.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        )}
        <label className="inline min-app">
          <span className="muted small">Mín. aparições: {minApp}</span>
          <input type="range" min="1" max={maxApp} value={Math.min(minApp, maxApp)} onChange={(e) => setMinApp(Number(e.target.value))} />
        </label>
      </div>
      <div className="kind-checks">
        <Check on={showLabels} label="Mostrar nomes" onToggle={() => setShowLabels(!showLabels)} />
        <button className="link small" onClick={resetZoom}>Centralizar visão</button>
        <span className="muted small">Passe o mouse = detalhes · arraste os nós · roda do mouse = zoom · clique = destacar · duplo clique = abrir</span>
      </div>

      {graph.nodes.length === 0 ? (
        <div className="empty">
          <p>Nada pra mostrar ainda.</p>
          <p className="muted">Marque personagens e equipes nas edições das séries (aba Edições) pra a teia aparecer.</p>
        </div>
      ) : (
        <div className="map-layout">
          <div className="card map-canvas" ref={wrapRef}>
            <svg ref={svgRef} width="100%" height={H} />
            {hoverNode && (
              <div className="map-hover card" style={{ left: Math.min(hover.x + 16, hover.w - 280), top: Math.min(hover.y + 16, H - 190) }}>
                <div className="map-hover-head">
                  {hoverNode.photo ? <img className="avatar" src={hoverNode.photo} alt="" /> : <span className={`avatar avatar-empty ${hoverNode.hub ? 'hub' : ''}`}>{hoverNode.name.slice(0, 1).toUpperCase()}</span>}
                  <div>
                    <strong>{hoverNode.name}</strong>
                    <small className="muted">
                      {hoverNode.type === 'team' ? 'Equipe' : 'Personagem'}
                      {hoverNode.role ? ` · ${ROLE_LABEL[hoverNode.role]}` : ''}
                      {universes.find((u) => u.id === hoverNode.universeId) ? ` · ${universes.find((u) => u.id === hoverNode.universeId).name}` : ''}
                    </small>
                  </div>
                </div>
                <div className="map-hover-stats">
                  <span><strong>{hoverNode.degree}</strong> ligações</span>
                  <span><strong>{hoverNode.appearances}</strong> aparições</span>
                </div>
                {hoverNode.description && <p className="small muted map-hover-desc">{hoverNode.description}</p>}
                {hoverTop.length > 0 && <small className="muted">Mais junto de: {hoverTop.join(', ')}</small>}
                {hoverNode.versions.length > 0 && <small className="muted">{hoverNode.versions.length} versão(ões) · clique pra ver</small>}
              </div>
            )}
            <div className="map-legend small muted">
              <span><i className="lg-dot" /> personagem</span>
              <span><i className="lg-diamond" /> equipe</span>
              <span>maior e mais brilhante = mais ligações · linha grossa = mais vezes juntos</span>
            </div>
          </div>

          <aside className="card map-panel stack">
            {!node ? (
              <>
                <h3>Teia</h3>
                <p className="muted small">{graph.nodes.length} nós · {graph.edges.length} ligações</p>
                <span className="label">Mais conectados</span>
                <ol className="timeline">
                  {[...graph.nodes].sort((a, b) => b.degree - a.degree || b.appearances - a.appearances).slice(0, 8).map((n) => (
                    <li key={n.id}>
                      <button className="link" onClick={() => setSelected(n.id)}>{n.name}</button>
                      <small className="muted"> · {n.degree} ligações</small>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <>
                <div>
                  <span className="eyebrow">{node.type === 'team' ? 'Equipe' : 'Personagem'}{node.role ? ` · ${ROLE_LABEL[node.role]}` : ''}</span>
                  <h3 className="map-title">{node.name}</h3>
                  <p className="muted small">{node.degree} ligação(ões) · {node.appearances} aparição(ões)</p>
                  <button className="btn small" onClick={() => onOpenEntity(node.id)}>Abrir ficha</button>
                </div>
                {node.versions.length > 0 && (
                  <>
                    <span className="label">Versões ({node.versions.length})</span>
                    <div className="neighbor-list">
                      {node.versions.map((v) => (
                        <div key={v.id} className="version-row">
                          {v.photo ? <img className="avatar small" src={v.photo} alt="" /> : <span className="avatar small avatar-empty">{(v.name || '?').slice(0, 1).toUpperCase()}</span>}
                          <span className="version-row-text">
                            <span>{v.name || 'Sem nome'}</span>
                            {v.role && <small className="muted">{ROLE_LABEL[v.role]}</small>}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
                <span className="label">Ligações</span>
                <div className="neighbor-list">
                  {neighbors.map(({ edge, other }) => (
                    <button key={other.id} className={`neighbor ${pair === other.id ? 'active' : ''}`} onClick={() => setPair(pair === other.id ? null : other.id)}>
                      <span>{other.name}</span>
                      <small className="muted">{edge.weight}×</small>
                    </button>
                  ))}
                </div>
                {pairInfo && (
                  <div className="stack">
                    <span className="label">Juntos em</span>
                    <ul className="appearance-list">
                      {pairInfo.edge.units.map((u, i) => (
                        <li key={i}>
                          <button className="link" onClick={() => onOpenComic(u.comic.id)}>{u.comic.title || 'Sem título'}</button>
                          <small className="muted"> · {`#${u.issue.number ?? '?'}${u.issue.title ? ` ${u.issue.title}` : ''}`}</small>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </aside>
        </div>
      )}
    </section>
  )
}
