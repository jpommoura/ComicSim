import { useEffect, useRef } from 'react'

// Único atalho: Alt+N = novo (o App avisa a tela aberta por um evento e ela decide o que criar).
// (Ctrl+N não dá: o navegador reserva pra abrir janela nova e o site nem recebe a tecla.)
export const emit = (name) => window.dispatchEvent(new Event(`comicsim:${name}`))

export function useShortcut(name, handler) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    const fn = () => ref.current()
    window.addEventListener(`comicsim:${name}`, fn)
    return () => window.removeEventListener(`comicsim:${name}`, fn)
  }, [name])
}
