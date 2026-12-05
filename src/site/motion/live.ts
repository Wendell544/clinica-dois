import { useEffect, type RefObject } from 'react'

/**
 * Marca o elemento com `data-live` só enquanto ele está perto da tela (até meia tela antes/depois).
 * O CSS usa isso para dar camada própria na placa de vídeo (`will-change`) apenas a quem está à
 * vista: camadas permanentes ocupam memória e pesam em cada quadro, principalmente no celular.
 * Um único IntersectionObserver para o site inteiro (calculado fora da thread principal).
 */
let io: IntersectionObserver | null = null

function observer() {
  if (io || typeof IntersectionObserver === 'undefined') return io
  io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement
        if (e.isIntersecting) el.dataset.live = ''
        else delete el.dataset.live
      }
    },
    { rootMargin: '50% 0px 50% 0px' },
  )
  return io
}

/** Começa a marcar `el`; devolve a função que para (e tira a marca) */
export function watchLive(el: HTMLElement) {
  const o = observer()
  if (!o) {
    el.dataset.live = ''
    return () => undefined
  }
  o.observe(el)
  return () => {
    o.unobserve(el)
    delete el.dataset.live
  }
}

export function useLive(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    return el ? watchLive(el) : undefined
  }, [ref])
}
