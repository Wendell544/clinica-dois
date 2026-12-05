import { useSeo } from '@/hooks/useSeo'
import { Hero } from '@/site/home/Hero'
import { Marquee } from '@/site/home/Marquee'
import { Manifesto } from '@/site/home/Manifesto'
import { TreatmentStack } from '@/site/home/TreatmentStack'
import { Rehab } from '@/site/home/Rehab'
import { Results } from '@/site/home/Results'
import { Orbit } from '@/site/home/Orbit'
import { Team } from '@/site/home/Team'
import { Faq } from '@/site/home/Faq'

/**
 * Página inicial — sequência pensada como uma apresentação: cada seção revela a próxima.
 * Não há seção de "antes e depois": ela só existe com fotos de pacientes autorizadas por escrito.
 */
export default function Home() {
  useSeo('/')
  return (
    <div data-page="/">
      <Hero />
      <Marquee />
      <Manifesto />
      <TreatmentStack />
      <Rehab />
      <Results />
      <Orbit />
      <Team />
      <Faq />
    </div>
  )
}
