import { QRCodeSVG } from 'qrcode.react'
import { Logo } from '@/components/brand/Logo'
import { ImplantLine } from '@/components/brand/ImplantMark'
import { CLINIC, hasWhatsApp, orFill, technicalDirectorLine } from '@/lib/clinic'
import { formatDateShort, formatDateTime } from '@/lib/dates'
import { formatCpf, formatCurrency, formatPhone, padNumber } from '@/lib/format'
import { formatSlot } from '@/lib/schedule'
import { comandaSubtotal, type Appointment, type Comanda } from '@/lib/types'
import { clinicWhatsAppUrl } from '@/lib/whatsapp'
import { cn } from '@/lib/utils'

/** QR do rodapé: WhatsApp da clínica; enquanto o número não for informado, o Instagram (nunca um link quebrado). */
const contactQr = () =>
  hasWhatsApp()
    ? { url: clinicWhatsAppUrl(), a4: 'WhatsApp da clínica', thermal: 'Fale conosco no WhatsApp' }
    : { url: CLINIC.instagramUrl, a4: 'Instagram da clínica', thermal: `Siga @${CLINIC.instagramHandle}` }

/**
 * Layouts da comanda (A4 e térmica 80 mm), usados na impressão e na
 * pré-visualização ao vivo do editor. Comanda nova (number = 0) mostra "—".
 */
export const comandaNumber = (c: Comanda) => (c.number > 0 ? padNumber(c.number) : '—')

/** "Dra. Márcia · Dr. Rodolfo" (com o CRO de cada um, quando informado) */
const teamLine = () => CLINIC.team.map((m) => (m.cro ? `${m.name} (${m.cro})` : m.name)).join(' · ')

export const paymentLine = (c: Comanda) =>
  c.payment_method === 'Cartão de crédito' && c.installments > 1
    ? `${c.payment_method} · ${c.installments}x de ${formatCurrency(c.total / c.installments)}`
    : c.payment_method === 'Cartão de crédito'
      ? `${c.payment_method} · à vista`
      : c.payment_method

/* --------------------------------------------------------------------------
   A4 — layout elegante (champanhe + noite), também ótimo em PDF
--------------------------------------------------------------------------- */
export function A4Sheet({ comanda: c, appointment }: { comanda: Comanda; appointment: Appointment | null }) {
  const subtotal = comandaSubtotal(c.items)
  return (
    <article className="relative w-[210mm] max-w-full bg-white p-[14mm] font-sans text-[10.5pt] leading-normal text-[#120b0e] shadow-[0_30px_80px_-20px_rgb(0_0_0/0.7)] [print-color-adjust:exact] print:w-auto print:max-w-none print:p-0 print:shadow-none sm:min-h-[297mm] print:min-h-0">
      <div aria-hidden className="absolute inset-x-0 top-0 h-[5px] bg-[linear-gradient(90deg,#a8864f,#ead3aa,#d6b582,#ead3aa,#a8864f)] print:hidden" />

      <header className="flex items-start justify-between gap-6 border-b-2 border-[#d6b582] pb-5">
        <div>
          <Logo tone="dark" size="md" />
          <p className="mt-3 text-[9pt] text-[#5b4f54]">{teamLine()}</p>
          <p className="text-[8pt] text-[#5b4f54]">{technicalDirectorLine()}</p>
        </div>
        <div className="text-right text-[8.5pt] leading-relaxed text-[#5b4f54]">
          <p className="text-[9.5pt] font-bold text-[#120b0e]">{CLINIC.fullName}</p>
          {CLINIC.cnpj && <p>CNPJ {CLINIC.cnpj}</p>}
          {CLINIC.address && <p>{CLINIC.address}</p>}
          <p>{CLINIC.cityState}</p>
          <p>WhatsApp {orFill(CLINIC.whatsappDisplay)}</p>
          <p>Instagram @{CLINIC.instagramHandle}</p>
        </div>
      </header>

      <section className="mt-6 flex items-end justify-between gap-6">
        <div>
          <p className="text-[7.5pt] font-bold uppercase tracking-[0.32em] text-[#a8864f]">Comanda de atendimento</p>
          <h1 className="mt-1 font-display text-[30pt] font-semibold leading-none">Nº {comandaNumber(c)}</h1>
        </div>
        <div className="text-right text-[9pt] leading-relaxed text-[#5b4f54]">
          <p>
            Emitida em <strong className="text-[#120b0e]">{formatDateTime(c.created_at)}</strong>
          </p>
          {appointment && (
            <p>
              Atendimento: <strong className="text-[#120b0e]">{formatDateShort(appointment.date)} às {formatSlot(appointment.time)}</strong>
            </p>
          )}
        </div>
      </section>

      <section className="mt-5 grid grid-cols-[2fr_1fr_1fr] gap-4 rounded-lg border border-[#e8dfca] bg-[#fbf8f1] px-5 py-4">
        <Info label="Paciente" value={c.patient_name} strong />
        <Info label="Telefone" value={c.phone ? formatPhone(c.phone) : '—'} />
        <Info label="CPF" value={c.cpf ? formatCpf(c.cpf) : '—'} />
      </section>

      <table className="mt-6 w-full border-collapse text-[10pt]">
        <thead>
          <tr className="border-b-2 border-[#120b0e] text-left text-[7.5pt] font-bold uppercase tracking-[0.18em] text-[#5b4f54]">
            <th className="py-2 pr-3 font-bold">Serviço</th>
            <th className="w-[14mm] py-2 text-center font-bold">Qtd.</th>
            <th className="w-[32mm] py-2 text-right font-bold">Valor unit.</th>
            <th className="w-[32mm] py-2 text-right font-bold">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {c.items.map((item, i) => (
            <tr key={i} className={cn('border-b border-[#ece6d8]', i % 2 === 1 && 'bg-[#fcfaf6]')}>
              <td className="py-2.5 pr-3 font-semibold">{item.name}</td>
              <td className="py-2.5 text-center">{item.qty}</td>
              <td className="py-2.5 text-right">{formatCurrency(item.unit_price)}</td>
              <td className="py-2.5 text-right font-semibold">{formatCurrency(item.qty * item.unit_price)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="mt-6 grid grid-cols-[1fr_72mm] items-start gap-6 [break-inside:avoid]">
        <div className="grid gap-3">
          <div className="rounded-lg border border-[#e8dfca] px-4 py-3">
            <p className="text-[7.5pt] font-bold uppercase tracking-[0.2em] text-[#a8864f]">Forma de pagamento</p>
            <p className="mt-1 text-[10.5pt] font-semibold">{paymentLine(c)}</p>
          </div>
          {c.notes && (
            <div className="rounded-lg border border-[#e8dfca] px-4 py-3">
              <p className="text-[7.5pt] font-bold uppercase tracking-[0.2em] text-[#a8864f]">Observações</p>
              <p className="mt-1 whitespace-pre-line text-[9.5pt] leading-relaxed text-[#3a3034]">{c.notes}</p>
            </div>
          )}
        </div>
        <dl className="overflow-hidden rounded-lg border border-[#e8dfca] text-[10pt]">
          <div className="flex justify-between px-4 py-2">
            <dt className="text-[#5b4f54]">Subtotal</dt>
            <dd>{formatCurrency(subtotal)}</dd>
          </div>
          <div className="flex justify-between border-t border-[#ece6d8] px-4 py-2">
            <dt className="text-[#5b4f54]">Desconto</dt>
            <dd>{c.discount > 0 ? `− ${formatCurrency(c.discount)}` : formatCurrency(0)}</dd>
          </div>
          <div className="flex items-center justify-between bg-[#120b0e] px-4 py-3.5 text-white">
            <dt className="text-[8pt] font-bold uppercase tracking-[0.28em] text-[#ead3aa]">Total</dt>
            <dd className="font-display text-[22pt] font-semibold leading-none text-[#ead3aa]">{formatCurrency(c.total)}</dd>
          </div>
        </dl>
      </section>

      <section className="mt-14 grid grid-cols-[1fr_auto] items-end gap-10 [break-inside:avoid]">
        <div className="grid grid-cols-2 gap-10">
          <Signature label="Assinatura do paciente" sub={c.patient_name} />
          <Signature label="Profissional responsável" sub={CLINIC.fullName} />
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <QRCodeSVG value={contactQr().url} size={92} level="M" fgColor="#120b0e" bgColor="#FFFFFF" />
          <p className="text-[7pt] font-semibold uppercase tracking-[0.14em] text-[#5b4f54]">{contactQr().a4}</p>
        </div>
      </section>

      <footer className="mt-10 border-t border-[#e8dfca] pt-4 text-center [break-inside:avoid]">
        <p className="font-display text-[15pt] italic text-[#84122a]">Obrigado pela confiança. Aqui, um novo ciclo se inicia.</p>
        <p className="mt-1 text-[7.5pt] text-[#8f8287]">
          Documento sem valor fiscal · {CLINIC.fullName} · {CLINIC.cityState}
        </p>
      </footer>
    </article>
  )
}

function Info({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[7.5pt] font-bold uppercase tracking-[0.2em] text-[#a8864f]">{label}</p>
      <p className={cn('mt-0.5 truncate', strong ? 'text-[12pt] font-bold' : 'text-[10.5pt] font-semibold')}>{value}</p>
    </div>
  )
}

function Signature({ label, sub }: { label: string; sub: string }) {
  return (
    <div className="text-center">
      <div className="h-10 border-b border-[#120b0e]" />
      <p className="mt-1.5 text-[9pt] font-semibold">{label}</p>
      <p className="text-[7.5pt] text-[#74686c]">{sub}</p>
    </div>
  )
}

/* --------------------------------------------------------------------------
   Térmica 80 mm — preto puro, compacto e legível
--------------------------------------------------------------------------- */
export function ThermalSheet({
  comanda: c,
  appointment,
  contentRef,
}: {
  comanda: Comanda
  appointment: Appointment | null
  contentRef?: React.Ref<HTMLDivElement>
}) {
  const subtotal = comandaSubtotal(c.items)
  return (
    <article className="w-[80mm] bg-white px-[2mm] py-[5mm] font-sans text-[9pt] leading-snug text-black shadow-[0_20px_60px_-20px_rgb(0_0_0/0.8)] print:w-[76mm] print:p-0 print:shadow-none">
      <div ref={contentRef}>
      <header className="flex flex-col items-center text-center">
        <ImplantLine className="h-9 w-8 text-black" strokeWidth={2.4} />
        <p className="mt-1 text-[16pt] font-extrabold tracking-[0.02em]">{CLINIC.name}</p>
        <p className="text-[7.5pt] font-bold uppercase tracking-[0.3em]">{CLINIC.tagline}</p>
        <p className="mt-1.5 text-[8pt]">{teamLine()}</p>
        {CLINIC.cnpj && <p className="text-[8pt]">CNPJ {CLINIC.cnpj}</p>}
        {CLINIC.address && <p className="text-[8pt]">{CLINIC.address}</p>}
        <p className="text-[8pt]">{CLINIC.cityState}</p>
        <p className="text-[8pt]">WhatsApp {orFill(CLINIC.whatsappDisplay)}</p>
        <p className="text-[8pt]">@{CLINIC.instagramHandle}</p>
      </header>

      <Dash />
      <div className="text-center">
        <p className="text-[12pt] font-extrabold">COMANDA Nº {comandaNumber(c)}</p>
        <p className="text-[8pt]">{formatDateTime(c.created_at)}</p>
        {appointment && (
          <p className="text-[8pt]">
            Atendimento {formatDateShort(appointment.date)} às {formatSlot(appointment.time)}
          </p>
        )}
      </div>
      <Dash />

      <div className="grid gap-0.5 text-[8.5pt]">
        <p>
          <strong>Paciente:</strong> {c.patient_name}
        </p>
        {c.phone && (
          <p>
            <strong>Telefone:</strong> {formatPhone(c.phone)}
          </p>
        )}
        {c.cpf && (
          <p>
            <strong>CPF:</strong> {formatCpf(c.cpf)}
          </p>
        )}
      </div>
      <Dash />

      <ul className="grid gap-1.5">
        {c.items.map((item, i) => (
          <li key={i}>
            <p className="font-bold">{item.name}</p>
            <p className="flex justify-between text-[8.5pt]">
              <span>
                {item.qty} x {formatCurrency(item.unit_price)}
              </span>
              <span className="font-semibold">{formatCurrency(item.qty * item.unit_price)}</span>
            </p>
          </li>
        ))}
      </ul>
      <Dash />

      <dl className="grid gap-0.5 text-[9pt]">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{formatCurrency(subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Desconto</dt>
          <dd>{c.discount > 0 ? `- ${formatCurrency(c.discount)}` : formatCurrency(0)}</dd>
        </div>
        <div className="mt-1 flex items-center justify-between border-y-2 border-black py-1.5">
          <dt className="text-[11pt] font-extrabold">TOTAL</dt>
          <dd className="text-[14pt] font-extrabold">{formatCurrency(c.total)}</dd>
        </div>
      </dl>
      <p className="mt-1.5 text-[8.5pt]">
        <strong>Pagamento:</strong> {paymentLine(c)}
      </p>
      {c.notes && (
        <p className="mt-1 whitespace-pre-line text-[8pt]">
          <strong>Obs.:</strong> {c.notes}
        </p>
      )}
      <Dash />

      <div className="flex flex-col items-center gap-1 text-center">
        <QRCodeSVG value={contactQr().url} size={104} level="M" fgColor="#000000" bgColor="#FFFFFF" />
        <p className="text-[7.5pt] font-bold uppercase">{contactQr().thermal}</p>
      </div>

      <div className="mt-7 text-center">
        <div className="mx-auto w-[85%] border-b border-black" />
        <p className="mt-1 text-[8pt]">Assinatura do paciente</p>
      </div>

      <Dash />
      <p className="text-center text-[9pt] font-bold">Obrigado pela confiança!</p>
      <p className="mt-0.5 text-center text-[7pt]">Documento sem valor fiscal</p>
      </div>
    </article>
  )
}

function Dash() {
  return <div aria-hidden className="my-2.5 border-t border-dashed border-black" />
}

