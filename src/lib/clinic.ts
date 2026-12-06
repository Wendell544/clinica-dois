/**
 * Dados da clínica — edite aqui para refletir em todo o site
 * (rodapé, contato, agendamento, comanda impressa, SEO…).
 *
 * Tudo o que veio dos prints do Instagram (@sorrirpontocomsb) está preenchido.
 * O que ainda não foi informado fica vazio e aparece no site como "[PREENCHER]"
 * — nada aqui é inventado. Veja a lista completa no README.
 *
 * Horários de atendimento e duração dos serviços NÃO ficam aqui: são editados
 * pelo painel (/admin → Horários e Serviços).
 */

/** Texto exibido no lugar de qualquer dado que a clínica ainda não informou. */
export const PREENCHER = '[PREENCHER]'

export type TeamMember = {
  /** Como aparece no site (ex.: "Dra. Márcia") */
  name: string
  /** Nome completo com sobrenome — vazio até a clínica informar */
  fullName: string
  role: string
  /** Registro no conselho, ex.: "CRO-PB 0000" — vazio até a clínica informar */
  cro: string
  /** Nome do arquivo da foto em src/assets/photos (sem extensão) */
  photo: string
  initial: string
}

export const CLINIC = {
  name: 'Sorrir.com',
  fullName: 'Sorrir.com – Odontologia',
  /** Razão social (comanda impressa) — vazio até a clínica informar */
  legalName: '',
  tagline: 'Odontologia',
  /** Bio do Instagram: "Odontologia de excelência" */
  slogan: 'Odontologia de excelência.',
  /** Bio do Instagram: "Referência em IMPLANTES e reabilitação oral" */
  focus: 'Implantes e reabilitação oral',
  team: [
    {
      name: 'Dra. Márcia',
      fullName: '',
      role: 'Cirurgiã-dentista',
      cro: '',
      photo: 'dra-marcia',
      initial: 'M',
    },
    {
      name: 'Dr. Rodolfo',
      fullName: '',
      role: 'Cirurgião-dentista',
      cro: '',
      photo: 'dr-rodolfo',
      initial: 'R',
    },
  ] satisfies TeamMember[],
  /** Responsável técnico (exigido pelo CFO em toda publicidade) — vazio até a clínica informar */
  technicalDirector: { name: '', cro: '' },
  /** Inscrição da clínica (pessoa jurídica) no CRO-PB — vazio até a clínica informar */
  clinicRegistration: '',
  /** CNPJ (opcional) — aparece na comanda impressa quando preenchido */
  cnpj: '',
  /** WhatsApp — ex.: whatsappDisplay '(83) 9 0000-0000' e whatsappNumber '5583900000000' */
  whatsappDisplay: '',
  whatsappNumber: '',
  /** Telefone fixo (opcional) — ex.: phoneDisplay '(83) 0000-0000' e phoneNumber '558300000000' */
  phoneDisplay: '',
  phoneNumber: '',
  email: '',
  /** Encarregado pelos dados pessoais (LGPD): nome e contato — vazio até a clínica informar */
  dataOfficer: '',
  instagramHandle: 'sorrirpontocomsb',
  instagramUrl: 'https://www.instagram.com/sorrirpontocomsb/',
  linktreeUrl: 'https://linktr.ee/sorrirpontocoms',
  street: 'Rua Lúcio da Silva, 84',
  neighborhood: 'Centro',
  city: 'São Bento',
  state: 'PB',
  cityState: 'São Bento – PB',
  /** CEP — vazio até a clínica informar */
  postalCode: '',
  address: 'Rua Lúcio da Silva, 84 – Centro',
  /** Texto usado na busca do mapa / rota do Google Maps */
  mapQuery: 'Rua Lúcio da Silva, 84, Centro, São Bento - PB',
  /** Números reais. Bio do Instagram: "+ de 6 mil sorrisos transformados" */
  stats: {
    smiles: 6000,
  },
  timezone: 'America/Fortaleza',
} as const

/** "valor" ou "[PREENCHER]" */
export const orFill = (value: string | null | undefined) => (value && value.trim() ? value : PREENCHER)

/** Linha do responsável técnico, como o CFO pede na publicidade odontológica */
export function technicalDirectorLine() {
  const { name, cro } = CLINIC.technicalDirector
  return `Responsável técnico: ${orFill(name)} — ${cro ? cro : `CRO-PB ${PREENCHER}`}`
}

export const fullAddress = () =>
  `${CLINIC.address}, ${CLINIC.cityState}${CLINIC.postalCode ? ` · CEP ${CLINIC.postalCode}` : ''}`

export const hasWhatsApp = () => CLINIC.whatsappNumber.length >= 12

export const MAP_EMBED_URL = `https://www.google.com/maps?q=${encodeURIComponent(CLINIC.mapQuery)}&z=16&output=embed`

export const MAP_DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(CLINIC.mapQuery)}`
