import { Input } from '@/components/ui/input'
import { formatCurrency, onlyDigits } from '@/lib/format'

/** Campo de valor em reais com máscara (digite só números: 120000 → R$ 1.200,00). */
export function MoneyInput({
  value,
  onChange,
  id,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange' | 'type'> & {
  value: number
  onChange: (value: number) => void
}) {
  return (
    <Input
      id={id}
      inputMode="numeric"
      value={formatCurrency(value)}
      onChange={(e) => {
        const cents = Number(onlyDigits(e.target.value).slice(-11) || '0')
        onChange(cents / 100)
      }}
      onFocus={(e) => {
        const el = e.currentTarget
        requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length))
      }}
      className={className}
      {...props}
    />
  )
}
