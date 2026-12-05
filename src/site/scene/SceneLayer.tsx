import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { hasFinePointer, isLowEndDevice, prefersReducedMotion, ScrollTrigger } from '@/site/motion/gsap'
import { usePageEntered } from '@/site/motion/PageTransition'
import { useSmoothScroll } from '@/site/motion/SmoothScroll'
import { loadToothMesh } from '@/site/webgl/load-mesh'
import { allowSoftwareWebGL, sceneStore, webglDisabled } from './store'
import type { SceneEngine } from './engine'
import './scene.css'

function hasWebGL2() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}

/**
 * A cena 3D única do site, fixa atrás de todo o conteúdo (nunca na frente de botões ou textos).
 * Só é baixada depois que a página apareceu e o navegador ficou ocioso — o texto nunca espera o 3D.
 */
export function SceneLayer({ eager = false }: { eager?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<SceneEngine | null>(null)
  const entered = usePageEntered()
  const { pathname } = useLocation()
  const scroll = useSmoothScroll()
  const [boot, setBoot] = useState(false)

  // 1) Espera a página entrar e o navegador ficar livre — ou, com a apresentação de abertura (que é
  //    feita pela própria cena), começa já: o texto da apresentação aparece enquanto o 3D carrega
  useEffect(() => {
    if ((!entered && !eager) || boot) return
    if (webglDisabled() || !hasWebGL2()) {
      sceneStore.set('fallback')
      return
    }
    const run = () => setBoot(true)
    if (eager) {
      const id = requestAnimationFrame(run)
      return () => cancelAnimationFrame(id)
    }
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(run, { timeout: 1500 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(run, 500)
    return () => clearTimeout(id)
  }, [entered, boot, eager])

  // 2) Baixa o Three.js + a malha do dente (já gerada num Worker) e liga a cena — uma vez só
  useEffect(() => {
    if (!boot) return
    let disposed = false
    const off = () => {
      if (disposed) return
      sceneStore.set('fallback')
      sceneStore.setControls(null)
      // seções voltam a ter fundo próprio e o rodapé encolhe: recalcula as animações
      requestAnimationFrame(() => ScrollTrigger.refresh())
      const engine = engineRef.current
      engineRef.current = null
      setTimeout(() => engine?.destroy(), 0)
    }
    Promise.all([loadToothMesh(), import('./engine')])
      .then(([mesh, { createSceneEngine }]) => {
        if (disposed || !canvasRef.current) return
        const engine = createSceneEngine(canvasRef.current, mesh, {
          reducedMotion: prefersReducedMotion(),
          touch: !hasFinePointer(),
          lowEnd: isLowEndDevice(),
          allowSoftware: allowSoftwareWebGL(),
          governor: !allowSoftwareWebGL() || new URLSearchParams(window.location.search).has('governor'),
          getScrollY: scroll.getY,
          onFail: off,
        })
        if (!engine) return off()
        engineRef.current = engine
        return engine.ready.then(() => {
          if (disposed || engineRef.current !== engine) return
          sceneStore.setControls(engine)
          sceneStore.set('ready')
          engine.appear()
          // o palco do rodapé ganhou altura: recalcula posições das animações de rolagem
          requestAnimationFrame(() => {
            ScrollTrigger.refresh()
            engine.refresh()
          })
        })
      })
      .catch((error) => {
        console.info('[cena 3D] desligada:', error)
        off()
      })
    return () => {
      disposed = true
      sceneStore.setControls(null)
      engineRef.current?.destroy()
      engineRef.current = null
    }
  }, [boot, scroll])

  // 3) Página nova: remede as seções (capítulos) da cena
  useEffect(() => {
    if (pathname) engineRef.current?.refresh()
  }, [pathname])

  return (
    <div className="scene-layer" aria-hidden="true">
      <canvas ref={canvasRef} className="scene-layer__canvas" />
    </div>
  )
}
