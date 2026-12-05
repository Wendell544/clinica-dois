import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { todayISO } from '@/lib/dates'
import { toApiError } from '@/lib/errors'
import { formatCpf, formatPhone, isValidCpf, isValidPhone, onlyDigits } from '@/lib/format'
import type { Patient } from '@/lib/types'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Quando informado, edita o cadastro */
  patient?: Patient | null
  onSaved: (patient: Patient) => void
}

/** Cadastro do paciente (nome, WhatsApp, CPF, nascimento, observações). */
export function PatientFormDialog({ open, onOpenChange, patient, onSaved }: Props) {
  const editing = Boolean(patient)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [cpf, setCpf] = useState('')
  const [birth, setBirth] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  // Preenche ao abrir (ajuste de estado durante a renderização, sem efeito)
  const [lastKey, setLastKey] = useState<string | null>(null)
  const key = open ? (patient?.id ?? 'novo') : null
  if (key !== lastKey) {
    setLastKey(key)
    if (key) {
      setName(patient?.name ?? '')
      setPhone(patient ? formatPhone(patient.phone) : '')
      setCpf(patient?.cpf ? formatCpf(patient.cpf) : '')
      setBirth(patient?.birth_date ?? '')
      setNotes(patient?.notes ?? '')
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) return toast.error('Informe o nome do paciente.')
    if (!isValidPhone(phone)) return toast.error('Informe um WhatsApp válido com DDD.')
    if (cpf && !isValidCpf(cpf)) return toast.error('CPF inválido — confira os números ou deixe em branco.')
    if (birth && birth > todayISO()) return toast.error('A data de nascimento não pode ser no futuro.')
    setSaving(true)
    try {
      const saved = await api.savePatient({
        id: patient?.id,
        name: name.trim(),
        phone: onlyDigits(phone),
        cpf: cpf ? onlyDigits(cpf) : null,
        birth_date: birth || null,
        notes: notes.trim() || null,
      })
      toast.success(editing ? 'Cadastro atualizado.' : 'Paciente cadastrado.')
      onSaved(saved)
      onOpenChange(false)
    } catch (err) {
      toast.error(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? 'Editar cadastro' : 'Novo paciente'}</DialogTitle>
          <DialogDescription>
            Quem agenda pelo site ou pela agenda já entra aqui automaticamente, pelo número de WhatsApp.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="pt-name">Nome completo</Label>
            <Input id="pt-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="off" required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="pt-phone">WhatsApp</Label>
              <Input
                id="pt-phone"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                placeholder="(83) 9 0000-0000"
                inputMode="tel"
                autoComplete="off"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="pt-cpf">CPF (opcional)</Label>
              <Input
                id="pt-cpf"
                value={cpf}
                onChange={(e) => setCpf(formatCpf(e.target.value))}
                placeholder="000.000.000-00"
                inputMode="numeric"
                autoComplete="off"
              />
            </div>
          </div>
          <div className="grid gap-2 sm:w-1/2 sm:pr-2">
            <Label htmlFor="pt-birth">Data de nascimento (opcional)</Label>
            <Input id="pt-birth" type="date" max={todayISO()} value={birth} onChange={(e) => setBirth(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="pt-notes">Observações</Label>
            <Textarea
              id="pt-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Ex.: prefere horários pela manhã"
            />
          </div>
          <DialogFooter className="mt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <LoaderCircle className="animate-spin" />}
              {editing ? 'Salvar' : 'Cadastrar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
