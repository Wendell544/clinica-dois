/**
 * Metadados de SEO por página. Este arquivo é usado tanto pelo app (document.title,
 * meta description…) quanto pelo build (gera um HTML por página com as tags certas,
 * para que WhatsApp, Instagram, Facebook e Google leiam o título e a descrição de cada
 * página mesmo sem executar JavaScript). Não importe nada do navegador aqui.
 */
export type SeoEntry = {
  title: string
  description: string
  noindex?: boolean
}

export const SITE_NAME = 'Sorrir.com – Odontologia'

export const SEO_KEYWORDS = [
  'dentista em São Bento PB',
  'implante dentário São Bento PB',
  'reabilitação oral São Bento',
  'prótese dentária São Bento PB',
  'clareamento dental São Bento PB',
  'ortodontia São Bento PB',
  'odontologia infantil São Bento PB',
  'clínica odontológica São Bento Paraíba',
  'Sorrir.com Odontologia',
].join(', ')

export const SEO_ROUTES = {
  '/': {
    title: 'Sorrir.com – Odontologia | Implantes e reabilitação oral em São Bento – PB',
    description:
      'Clínica odontológica da Dra. Márcia e do Dr. Rodolfo em São Bento – PB. Implantes, reabilitação oral, próteses, clareamento, ortodontia e odontologia infantil. Agende sua avaliação online.',
  },
  '/servicos': {
    title: 'Serviços | Implantes, próteses, clareamento e mais – Sorrir.com São Bento – PB',
    description:
      'Implantes dentários, reabilitação oral, próteses, clareamento, ortodontia, harmonização orofacial, tratamento de canal, odontologia infantil e prevenção em São Bento – PB.',
  },
  '/sobre': {
    title: 'Sobre | Dra. Márcia e Dr. Rodolfo – Sorrir.com Odontologia',
    description:
      'Conheça a Sorrir.com – Odontologia, da Dra. Márcia e do Dr. Rodolfo, em São Bento – PB: quem cuida do seu sorriso, a estrutura da clínica e o jeito de atender.',
  },
  '/contato': {
    title: 'Contato e endereço | Sorrir.com – Odontologia em São Bento – PB',
    description:
      'Rua Lúcio da Silva, 84 – Centro, São Bento – PB. Fale com a Sorrir.com pelo WhatsApp ou pelo Instagram @sorrirpontocomsb e veja como chegar.',
  },
  '/agendar': {
    title: 'Agendar avaliação | Sorrir.com – Odontologia em São Bento – PB',
    description:
      'Agende online na Sorrir.com em poucos passos: escolha o serviço, o dia e um horário livre. A equipe confirma o seu horário pelo WhatsApp.',
  },
  '/privacidade': {
    title: 'Política de Privacidade | Sorrir.com – Odontologia',
    description:
      'Como a Sorrir.com – Odontologia trata os dados informados no site e no agendamento online, de acordo com a LGPD.',
  },
} satisfies Record<string, SeoEntry>

export type SeoPath = keyof typeof SEO_ROUTES

/** Serviços para o JSON-LD (mesma lista de src/data/services.ts — mantenha as duas iguais) */
export const SERVICE_NAMES = [
  'Implantes dentários',
  'Reabilitação oral',
  'Próteses dentárias',
  'Clareamento dental',
  'Ortodontia',
  'Harmonização orofacial',
  'Tratamento de canal',
  'Odontologia infantil',
  'Prevenção e saúde bucal',
]
