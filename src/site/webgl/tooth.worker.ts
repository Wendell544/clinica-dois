/// <reference lib="webworker" />
/**
 * Gera a malha da peça 3D (coroa sobre implante) fora da thread principal: a página
 * continua rolando lisa enquanto os ~30 mil triângulos são calculados.
 */
import { buildToothMesh } from './tooth-geometry'

self.onmessage = (event: MessageEvent<{ cell: number; samples: number }>) => {
  const mesh = buildToothMesh(event.data.cell, event.data.samples)
  ;(self as unknown as DedicatedWorkerGlobalScope).postMessage(mesh, [
    mesh.positions.buffer,
    mesh.normals.buffer,
    mesh.ao.buffer,
    mesh.metal.buffer,
    mesh.indices.buffer,
    mesh.surface.buffer,
  ])
}
