import type { ReactNode } from 'react'
import { Reveal } from '@/site/motion/reveal'
import { PageIntro } from '@/site/ui/PageIntro'
import { useSeo } from '@/hooks/useSeo'
import { CLINIC, PREENCHER, fullAddress, orFill } from '@/lib/clinic'

/** Data desta versão da política — atualize sempre que o texto mudar */
const UPDATED_AT = 'dezembro de 2026'

/**
 * Política de Privacidade (LGPD — Lei 13.709/2018). Explica, em linguagem simples, o que o site
 * coleta, para quê, com quem compartilha e como a pessoa exerce os seus direitos.
 * Dados que a clínica ainda não informou aparecem como [PREENCHER].
 */
export default function Privacy() {
  useSeo('/privacidade')
  const contactChannel = [
    CLINIC.whatsappDisplay ? `WhatsApp ${CLINIC.whatsappDisplay}` : `WhatsApp ${PREENCHER}`,
    CLINIC.email ? `e-mail ${CLINIC.email}` : `e-mail ${PREENCHER}`,
    `ou pessoalmente na clínica (${fullAddress()})`,
  ].join(', ')

  return (
    <div data-page="/privacidade">
      <PageIntro
        compact
        label="Privacidade"
        title={
          <>
            Política de <em className="text-champ">privacidade.</em>
          </>
        }
        description={`Como a ${CLINIC.name} cuida dos dados que você informa no site. Última atualização: ${UPDATED_AT}.`}
      />

      <section data-scene-cover className="bg-porcelana py-20 text-carvao sm:py-28" aria-label="Texto da política de privacidade">
        <Reveal y={24} className="site-container">
          <div className="legal mx-auto max-w-3xl">
            <Block title="1. Quem cuida dos seus dados">
              <p>
                O site e o agendamento online são da <strong>{CLINIC.fullName}</strong>, {fullAddress()}, CNPJ {orFill(CLINIC.cnpj)}, que é a
                controladora dos dados pessoais tratados aqui, nos termos da Lei Geral de Proteção de Dados (Lei 13.709/2018 — LGPD).
              </p>
            </Block>

            <Block title="2. Quais dados o site coleta">
              <ul>
                <li>
                  <strong>Agendamento online:</strong> nome, WhatsApp, serviço escolhido, data e horário e, se você quiser, uma observação.
                  Também registramos a data e a hora em que você concordou com esta política.
                </li>
                <li>
                  <strong>Mensagem rápida (página Contato):</strong> nada fica salvo no site. O texto apenas abre pronto no seu WhatsApp, e você
                  decide se envia.
                </li>
                <li>
                  <strong>Navegação:</strong> o site não usa cookies de publicidade nem ferramentas de rastreamento. Guardamos no seu navegador
                  apenas o necessário para o funcionamento — por exemplo, a informação de que a abertura animada já foi exibida.
                </li>
              </ul>
              <p>
                Na observação do agendamento, escreva só o que ajuda a organizar o atendimento. Informações de saúde são dados sensíveis e são
                tratadas com cuidado redobrado.
              </p>
            </Block>

            <Block title="3. Para que usamos">
              <ul>
                <li>reservar o horário escolhido e organizar a agenda da clínica;</li>
                <li>falar com você pelo WhatsApp sobre o agendamento: confirmação, lembrete, remarcação ou cancelamento;</li>
                <li>registrar o atendimento, quando você comparecer à consulta.</li>
              </ul>
              <p>Não usamos os seus dados para propaganda e não vendemos dados a ninguém.</p>
            </Block>

            <Block title="4. Base legal">
              <p>
                O tratamento se apoia no seu consentimento (LGPD, art. 7º, I), dado ao marcar a caixa de concordância no agendamento, e na
                realização de procedimentos preliminares a pedido seu (art. 7º, V). Informações de saúde que você escrever são tratadas para a
                tutela da saúde, por profissionais de saúde (art. 11, II, “f”).
              </p>
            </Block>

            <Block title="5. Com quem compartilhamos">
              <ul>
                <li>
                  <strong>Armazenamento:</strong> os agendamentos ficam em um banco de dados na nuvem contratado pela clínica (Supabase), com
                  acesso restrito à equipe.
                </li>
                <li>
                  <strong>WhatsApp:</strong> quando você escolhe enviar uma mensagem, ela segue pelo aplicativo, sob as regras de privacidade
                  dele.
                </li>
                <li>
                  <strong>Mapa:</strong> o mapa do Google só é carregado quando você toca em “Ver mapa”.
                </li>
              </ul>
            </Block>

            <Block title="6. Por quanto tempo guardamos">
              <p>
                Pelo tempo necessário para o atendimento e para cumprir obrigações legais e éticas da odontologia (como a guarda do prontuário,
                quando houver atendimento). Pedidos de agendamento que não viraram consulta podem ser apagados a qualquer momento, a seu pedido.
              </p>
            </Block>

            <Block title="7. Como protegemos">
              <p>
                O site usa conexão segura (HTTPS). Só a equipe autorizada, com login e senha, acessa a agenda; regras de segurança no próprio
                banco de dados impedem que visitantes vejam os agendamentos de outras pessoas — no site, aparecem apenas os horários livres.
              </p>
            </Block>

            <Block title="8. Seus direitos">
              <p>Você pode, a qualquer momento e sem custo (LGPD, art. 18):</p>
              <ul>
                <li>confirmar se tratamos dados seus e ter acesso a eles;</li>
                <li>corrigir dados incompletos, inexatos ou desatualizados;</li>
                <li>pedir anonimização, bloqueio ou eliminação de dados desnecessários;</li>
                <li>pedir a portabilidade e saber com quem os dados foram compartilhados;</li>
                <li>revogar o consentimento e pedir a eliminação dos dados tratados com base nele.</li>
              </ul>
              <p>
                Para exercer esses direitos, fale com a clínica: {contactChannel}. Você também pode recorrer à Autoridade Nacional de Proteção de
                Dados (ANPD).
              </p>
            </Block>

            <Block title="9. Canal sobre dados pessoais">
              <p>Responsável pelo atendimento sobre dados pessoais (encarregado): {orFill(CLINIC.dataOfficer)}.</p>
            </Block>

            <Block title="10. Mudanças nesta política">
              <p>
                Esta política pode ser atualizada para refletir mudanças no site ou na lei. A data da última atualização fica sempre no topo
                desta página.
              </p>
            </Block>
          </div>
        </Reveal>
      </section>
    </div>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-carvao/10 py-9 first:border-t-0 first:pt-0">
      <h2 className="font-display text-[clamp(1.5rem,2.6vw,2rem)] leading-tight text-carvao">{title}</h2>
      <div className="mt-4 grid gap-4 leading-relaxed text-carvao/80">{children}</div>
    </section>
  )
}
