import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { haptic } from '@/site/motion/gsap'
import { copyText } from '@/lib/clipboard'
import { cn } from '@/lib/utils'

/** Copia um texto (ex.: o número do WhatsApp) com confirmação visual e tátil. */
export function CopyButton({ value, label, className }: { value: string; label: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <button
      type="button"
      onClick={async () => {
        const ok = await copyText(value)
        if (!ok) return toast.error('Não foi possível copiar. Selecione e copie manualmente.')
        haptic(10)
        setCopied(true)
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setCopied(false), 1800)
      }}
      className={cn(
        'inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-[background-color,color,scale] duration-300 active:scale-95',
        copied ? 'bg-champ text-noite-900' : 'bg-porcelana/[0.06] text-porcelana hover:bg-porcelana/10',
        className,
      )}
      aria-live="polite"
    >
      {copied ? <Check className="size-4" strokeWidth={2.6} /> : <Copy className="size-4" />}
      {copied ? 'Copiado!' : label}
    </button>
  )
}
