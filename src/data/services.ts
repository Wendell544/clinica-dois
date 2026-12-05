import type { LucideIcon } from 'lucide-react'
import { Activity, Baby, Crown, Flower2, Layers, Screw, Smile, Sun, Toothbrush } from 'lucide-react'

/**
 * Serviços da Sorrir.com — os destaques e a bio do Instagram (@sorrirpontocomsb).
 * Os textos explicam cada tratamento de forma geral, sem promessa de resultado (CFO):
 * a indicação sempre depende da avaliação. Preços não aparecem no site.
 */
export type Service = {
  slug: string
  name: string
  icon: LucideIcon
  /** Frase curta para os cartões */
  short: string
  description: string
  benefits: string[]
  indication: string
  /** Trecho (sem acento, minúsculo) para achar o serviço correspondente no agendamento */
  procedureMatch: RegExp
}

export const SERVICES: Service[] = [
  {
    slug: 'implantes-dentarios',
    name: 'Implantes dentários',
    icon: Screw,
    short: 'Reposição de dentes perdidos com uma raiz artificial de titânio e uma coroa feita sob medida.',
    description:
      'O implante é uma peça de titânio instalada no osso, no lugar da raiz do dente perdido. Depois do período de cicatrização, ele recebe uma coroa ou prótese feita sob medida. O planejamento considera o osso, a gengiva e a mordida de cada pessoa — por isso tudo começa com uma avaliação cuidadosa.',
    benefits: [
      'Devolve a função de mastigar e sorrir',
      'Não depende do apoio dos dentes vizinhos',
      'Ajuda a preservar o osso da região',
      'Coroa com cor e formato planejados para o seu sorriso',
    ],
    indication:
      'Para quem perdeu um ou mais dentes ou usa uma prótese que incomoda. A indicação depende de avaliação clínica e de exames de imagem.',
    procedureMatch: /implante/,
  },
  {
    slug: 'reabilitacao-oral',
    name: 'Reabilitação oral',
    icon: Crown,
    short: 'Um plano completo para devolver função, conforto e estética quando vários dentes precisam de cuidado.',
    description:
      'A reabilitação oral reúne num só plano os tratamentos que a boca precisa — implantes, próteses, coroas e restaurações — para recuperar a mastigação, a fala e a harmonia do sorriso. As etapas são organizadas em ordem e explicadas a você antes de começar.',
    benefits: [
      'Um plano único, do diagnóstico às revisões',
      'Mastigação e conforto como prioridade',
      'Estética pensada para o seu rosto',
      'Cada etapa explicada antes de começar',
    ],
    indication: 'Para quem tem perdas dentárias, desgastes, próteses antigas ou vários problemas ao mesmo tempo.',
    procedureMatch: /reabilita/,
  },
  {
    slug: 'proteses-dentarias',
    name: 'Próteses dentárias',
    icon: Layers,
    short: 'Coroas, pontes e próteses — fixas ou removíveis — para repor dentes com conforto.',
    description:
      'As próteses repõem dentes perdidos ou muito danificados. Podem ser fixas, como coroas e pontes (inclusive sobre implantes), ou removíveis, parciais ou totais. Na avaliação você conhece as opções possíveis para o seu caso e as diferenças entre elas.',
    benefits: [
      'Opções fixas e removíveis',
      'Podem ser apoiadas em implantes',
      'Formato e cor planejados com você',
      'Ajustes para conforto na fala e na mastigação',
    ],
    indication: 'Para quem perdeu dentes, tem dentes muito desgastados ou quer trocar uma prótese antiga.',
    procedureMatch: /protes/,
  },
  {
    slug: 'clareamento-dental',
    name: 'Clareamento dental',
    icon: Sun,
    short: 'Dentes mais claros, com acompanhamento profissional do começo ao fim.',
    description:
      'O clareamento usa géis próprios para remover pigmentos acumulados no esmalte ao longo dos anos. A técnica e o tempo de uso são definidos na avaliação, de acordo com os seus dentes — e o dentista acompanha cada etapa.',
    benefits: [
      'Sorriso mais claro e luminoso',
      'Técnica escolhida para o seu caso',
      'Orientações para reduzir a sensibilidade',
      'Acompanhamento durante todo o tratamento',
    ],
    indication: 'Para dentes amarelados ou escurecidos por alimentação, café, cigarro ou pelo passar do tempo.',
    procedureMatch: /clarea/,
  },
  {
    slug: 'ortodontia',
    name: 'Ortodontia',
    icon: Smile,
    short: 'Alinhamento dos dentes e correção da mordida para um sorriso equilibrado.',
    description:
      'A ortodontia corrige dentes tortos, apinhados ou separados e problemas de mordida. Além da estética, ajuda na mastigação e facilita a higiene. O tipo de aparelho e a duração do tratamento são definidos depois da avaliação.',
    benefits: [
      'Dentes alinhados e mordida equilibrada',
      'Higiene mais fácil no dia a dia',
      'Mastigação mais eficiente',
      'Acompanhamento em consultas periódicas',
    ],
    indication: 'Para crianças, adolescentes e adultos com dentes desalinhados ou mordida incorreta.',
    procedureMatch: /ortod|aparelho/,
  },
  {
    slug: 'harmonizacao-orofacial',
    name: 'Harmonização orofacial',
    icon: Flower2,
    short: 'Cuidado com o equilíbrio entre o sorriso e o rosto, sempre com indicação criteriosa.',
    description:
      'A harmonização orofacial é uma área da odontologia que cuida do equilíbrio entre o sorriso e a face. Cada procedimento só é indicado depois de uma avaliação detalhada, respeitando as características de cada pessoa.',
    benefits: [
      'Avaliação facial antes de qualquer indicação',
      'Planejamento individual',
      'Respeito às suas características',
      'Integração com o tratamento do sorriso',
    ],
    indication: 'Para quem quer cuidar da harmonia do sorriso e da face — sempre após avaliação.',
    procedureMatch: /harmoniz/,
  },
  {
    slug: 'tratamento-de-canal',
    name: 'Tratamento de canal',
    icon: Activity,
    short: 'Trata a parte interna do dente e permite, em muitos casos, manter o dente natural.',
    description:
      'O tratamento de canal (endodontia) remove a polpa inflamada ou infectada, limpa e sela o interior do dente. É feito com anestesia local e, em muitos casos, permite conservar o dente natural. Depois, o dente costuma precisar de uma restauração ou coroa para ficar protegido.',
    benefits: [
      'Trata a inflamação ou a infecção dentro do dente',
      'Permite conservar o dente natural em muitos casos',
      'Feito com anestesia local',
      'Orientação sobre a restauração depois do canal',
    ],
    indication: 'Para dentes com cárie profunda, fratura, dor espontânea ou infecção.',
    procedureMatch: /canal|endod/,
  },
  {
    slug: 'odontologia-infantil',
    name: 'Odontologia infantil',
    icon: Baby,
    short: 'Cuidado com paciência e carinho desde os primeiros dentes.',
    description:
      'O atendimento infantil acompanha o crescimento da boca da criança, com prevenção, orientação aos pais e tratamento quando necessário. As consultas são feitas com calma, para que a criança crie uma relação tranquila com o dentista.',
    benefits: [
      'Prevenção desde os primeiros dentes',
      'Orientação de higiene para os pais',
      'Acompanhamento do crescimento',
      'Consultas com tempo e paciência',
    ],
    indication: 'Para bebês, crianças e adolescentes — a primeira consulta pode acontecer quando nascem os primeiros dentes.',
    procedureMatch: /infantil|kids|odontoped/,
  },
  {
    slug: 'prevencao-e-saude-bucal',
    name: 'Prevenção e saúde bucal',
    icon: Toothbrush,
    short: 'Limpeza, orientação de escovação e check-up para manter a saúde da boca.',
    description:
      'A prevenção inclui limpeza profissional, orientação de escovação e uso do fio dental e o exame de toda a boca — que também ajuda a identificar cedo alterações como o câncer bucal. Como a clínica gosta de lembrar: prevenir é bem melhor que remediar.',
    benefits: [
      'Limpeza profissional',
      'Orientação de escovação e fio dental',
      'Exame da boca para identificar alterações cedo',
      'Revisões periódicas',
    ],
    indication: 'Para todas as idades. A frequência das revisões é definida pelo dentista.',
    procedureMatch: /prevenc|limpeza|saude bucal|profilax/,
  },
]

export const findService = (slug?: string | null) => SERVICES.find((s) => s.slug === slug)
