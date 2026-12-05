import { useEffect, useState } from 'react'
import { DEFAULT_SCHEDULE, type ScheduleSettings } from '@/lib/schedule'

let cache: Promise<ScheduleSettings> | null = null

/**
 * Horário de funcionamento (editado no painel). A camada de dados é baixada sob demanda,
 * depois da primeira tela — o rodapé e o contato não pesam no carregamento inicial.
 */
export function loadSchedule(): Promise<ScheduleSettings> {
  if (!cache) {
    cache = import('@/lib/api')
      .then((m) => m.api.getSchedule())
      .catch(() => {
        cache = null
        return DEFAULT_SCHEDULE
      })
  }
  return cache
}

/** Esquece o horário em cache (o painel chama depois de salvar). */
export function invalidateSchedule() {
  cache = null
}

export function useSchedule(): ScheduleSettings | null {
  const [schedule, setSchedule] = useState<ScheduleSettings | null>(null)
  useEffect(() => {
    let active = true
    void loadSchedule().then((s) => active && setSchedule(s))
    return () => {
      active = false
    }
  }, [])
  return schedule
}
