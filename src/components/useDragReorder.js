import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// Arrastar pra reordenar numa grade (estilo apps no celular):
// o item segue o mouse, os outros abrem espaço ao vivo e onDrop(id, novaOrdem) é chamado ao soltar.
export function useDragReorder(ids, onDrop) {
  const [drag, setDrag] = useState(null) // { id, order, x, y, offX, offY, w }
  const dragRef = useRef(null)
  dragRef.current = drag
  const onDropRef = useRef(onDrop)
  onDropRef.current = onDrop
  const gridRef = useRef(null)
  const els = useRef({})
  const lastPos = useRef({})
  const pointer = useRef({ x: 0, y: 0 })

  const cardRef = (id) => (el) => { if (el) els.current[id] = el; else delete els.current[id] }

  const startDrag = (e, id) => {
    if (e.button !== 0) return
    e.preventDefault()
    const el = els.current[id]
    if (!el) return
    const r = el.getBoundingClientRect()
    Object.entries(els.current).forEach(([k, x]) => { lastPos.current[k] = { x: x.offsetLeft, y: x.offsetTop } })
    pointer.current = { x: e.clientX, y: e.clientY }
    setDrag({ id, order: [...ids], x: e.clientX, y: e.clientY, offX: e.clientX - r.left, offY: e.clientY - r.top, w: r.width })
  }

  // Usa offsetLeft/Top (posição final, sem a animação) pra decidir onde o item entra
  const nextOrder = (cur) => {
    const grid = gridRef.current
    if (!grid) return cur.order
    const g = grid.getBoundingClientRect()
    const px = pointer.current.x - g.left
    const py = pointer.current.y - g.top
    const target = cur.order.find((id) => {
      const el = els.current[id]
      return el && px >= el.offsetLeft && px <= el.offsetLeft + el.offsetWidth && py >= el.offsetTop && py <= el.offsetTop + el.offsetHeight
    })
    if (!target || target === cur.id) return cur.order
    const order = cur.order.filter((id) => id !== cur.id)
    order.splice(cur.order.indexOf(target), 0, cur.id)
    return order
  }
  const withOrder = (cur, extra = {}) => {
    if (!cur) return cur
    const order = nextOrder(cur)
    return order === cur.order && !Object.keys(extra).length ? cur : { ...cur, ...extra, order }
  }

  useEffect(() => {
    if (!drag?.id) return
    const onMove = (e) => {
      pointer.current = { x: e.clientX, y: e.clientY }
      setDrag((cur) => withOrder(cur, { x: e.clientX, y: e.clientY }))
    }
    const onUp = () => {
      const d = dragRef.current
      setDrag(null)
      if (d) onDropRef.current(d.id, d.order)
    }
    const onKey = (e) => { if (e.key === 'Escape') setDrag(null) }
    const timer = setInterval(() => {
      const { y } = pointer.current
      const edge = 70
      const dy = y < edge ? -12 : y > window.innerHeight - edge ? 12 : 0
      if (dy) { window.scrollBy(0, dy); setDrag((cur) => withOrder(cur)) }
    }, 16)
    document.body.classList.add('char-drag-active')
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('keydown', onKey)
    return () => {
      clearInterval(timer)
      document.body.classList.remove('char-drag-active')
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('keydown', onKey)
    }
  }, [drag?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Animação FLIP: quem mudou de lugar desliza da posição antiga pra nova
  const orderKey = drag ? drag.order.join() : ''
  useLayoutEffect(() => {
    Object.entries(els.current).forEach(([id, el]) => {
      const now = { x: el.offsetLeft, y: el.offsetTop }
      const prev = lastPos.current[id]
      lastPos.current[id] = now
      if (!drag || !prev || (prev.x === now.x && prev.y === now.y)) return
      el.style.transition = 'none'
      el.style.transform = `translate(${prev.x - now.x}px, ${prev.y - now.y}px)`
      el.getBoundingClientRect()
      el.style.transition = 'transform 220ms cubic-bezier(.2,.8,.2,1)'
      el.style.transform = ''
    })
  }, [orderKey]) // eslint-disable-line react-hooks/exhaustive-deps

  return { drag, order: drag ? drag.order : ids, startDrag, cardRef, gridRef }
}
