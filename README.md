# Sorrir.com – Odontologia · site, agendamento online e painel

Site da **Sorrir.com | Dra. Márcia & Dr. Rodolfo** (Centro de São Bento – PB): site público com
efeitos 3D, agendamento online e painel da equipe em `/admin`.

**Endereço:** <https://wendell544.github.io/clinica-dois/> (depois de ativar o GitHub Pages — veja abaixo).

> Enquanto o Supabase não for configurado, o site funciona como **versão de demonstração**: tudo
> que for agendado ou lançado fica salvo só no navegador de quem está testando e nada chega à
> clínica. Painel de demonstração: `/admin` → e-mail `equipe@sorrir.demo`, senha `demo1234`.

---

## O que o site tem

**Site público**
- Início, Serviços (9 tratamentos), Sobre, Contato, Agendar, Política de privacidade (LGPD) e página 404.
- 3D feito por código (sem modelos baixados): coroa sobre implante no topo, arcada da reabilitação
  guiada pela rolagem ("Do espaço vazio ao sorriso completo"), jornada do atendimento em órbita e
  coração de partículas no rodapé.
- Abertura animada só na primeira visita da sessão (com botão "Pular").
- Celular primeiro: nada sai da tela de 360 px para cima.
- Sem placa de vídeo, com WebGL desligado ou com "reduzir movimento" ligado no aparelho, o site
  mostra automaticamente a versão desenhada (sem 3D) — completa e sem animações pesadas.
- O 3D só é baixado depois que a página aparece, e um regulador automático baixa a qualidade em
  aparelhos lentos (a cena nunca trava a rolagem).
- SEO: um HTML por página, título e descrição próprios, `sitemap.xml`, `robots.txt`, dados
  estruturados de clínica odontológica, imagem de compartilhamento.

**Agendamento online** (`/agendar`)
- Serviço → data → horário → dados → confirmação.
- Só aparecem horários realmente livres: expediente, intervalo, antecedência mínima, bloqueios e
  agendamentos já feitos. Dois pacientes nunca ficam com o mesmo horário (garantido pelo banco).
- Se alguém pegar o horário no mesmo instante, o site avisa e sugere os próximos livres.
- No fim: resumo pronto para enviar pelo WhatsApp e arquivo para a agenda do celular (.ics).

**Painel da equipe** (`/admin`)
- **Agenda** em lista, dia ou semana, atualizada ao vivo; status (pendente, confirmado, concluído,
  faltou, cancelado), remarcar, encaixes e lembrete pronto no WhatsApp.
- **Pacientes**: cadastro automático pelo telefone e ficha com histórico, faltas e comandas.
- **Comandas**: itens, quantidade, desconto, forma de pagamento e parcelas; impressão em A4 ou na
  térmica 80 mm, ou salvar em PDF.
- **Relatórios** do mês: agendamentos por status, faltas, serviços mais procurados, faturamento por
  forma de pagamento e exportação para o Excel (CSV).
- **Horários**, **Bloqueios** (dia inteiro ou faixa de horário) e **Serviços** — tudo editável, sem programar.
- Busca rápida com **Ctrl+K** (ou ⌘+K no Mac).

**Segurança**
- O site usa só a chave **pública** (`anon`/`publishable`) do Supabase. A chave secreta
  (`service_role`/`secret`) **nunca** entra no código.
- **RLS ligado em todas as tabelas**: visitantes só leem horários livres e serviços e criam o próprio
  agendamento (validado no banco). Pacientes, agendamentos, comandas e bloqueios só a equipe logada vê.
- Login só para quem a clínica cadastrar (o cadastro público fica desligado).

---

## 1. Publicar no GitHub Pages (uma vez só)

1. No GitHub, abra o repositório → **Settings** → **Pages**.
2. Em **Build and deployment** → **Source**, escolha **GitHub Actions**.
3. Vá em **Actions** → **Publicar no GitHub Pages** → **Run workflow** → **Run workflow**.
4. Em 1–2 minutos o site fica em <https://wendell544.github.io/clinica-dois/>.

Depois disso, cada alteração enviada ao GitHub publica o site sozinha.

## 2. Ligar o banco de dados de verdade (Supabase) — passo a passo

1. **Criar o projeto**: em <https://supabase.com> → **New project**. Região **South America (São
   Paulo)**. Guarde a senha do banco num lugar seguro.
2. **Criar as tabelas**: no projeto → **SQL Editor** → **New query** → cole todo o conteúdo de
   [`supabase/migrations/20261205000000_sorrir_com.sql`](supabase/migrations/20261205000000_sorrir_com.sql)
   → **Run**. Isso cria as tabelas, as regras de segurança, as regras da agenda, os serviços e um
   horário provisório.
3. **Criar o usuário do painel**: **Authentication** → **Users** → **Add user** → **Create new user**
   → e-mail e senha → marque **Auto Confirm User**.
4. **Dar acesso ao painel**: no **SQL Editor**, rode (trocando o e-mail):
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'email-da-clinica@exemplo.com';
   ```
   Para outras pessoas da equipe, crie o usuário do mesmo jeito e use `'equipe'` no lugar de `'admin'`.
5. **Desligar o cadastro público**: **Authentication** → **Sign In / Providers** → desative
   **Allow new users to sign up**.
6. **Copiar as chaves públicas**: **Project Settings** → **API** (ou **API Keys**): copie a
   **Project URL** e a chave **anon public** (ou **publishable**). Não use a `service_role`/`secret`.
7. **Informar ao GitHub**: repositório → **Settings** → **Secrets and variables** → **Actions** →
   aba **Variables** → **New repository variable**:
   | Nome | Valor |
   |---|---|
   | `VITE_SUPABASE_URL` | a Project URL (`https://xxxx.supabase.co`) |
   | `VITE_SUPABASE_ANON_KEY` | a chave anon/publishable |
   | `VITE_SITE_URL` (opcional) | o domínio próprio, ex.: `https://www.sorrir.com.br` |
8. **Publicar de novo**: **Actions** → **Publicar no GitHub Pages** → **Run workflow**. A faixa
   "Demonstração" some e os agendamentos passam a chegar ao painel.
9. **Confirmar o horário**: entre em `/admin` com o e-mail e a senha do passo 3 → **Horários** →
   ajuste os dias → **Salvar e publicar**. Até isso, o site mostra `[PREENCHER]` no lugar do horário.

Teste o banco no seu computador (opcional, precisa do PostgreSQL instalado): `npm run db:test`.

## 3. Domínio próprio

**No GitHub Pages**
1. **Settings** → **Pages** → **Custom domain** → `www.seudominio.com.br` → **Save**.
2. No site onde o domínio foi registrado (Registro.br, por exemplo), crie:
   - `CNAME` de `www` apontando para `wendell544.github.io`
   - para o domínio sem `www`, quatro registros `A`: `185.199.108.153`, `185.199.109.153`,
     `185.199.110.153`, `185.199.111.153`
3. Quando o GitHub confirmar, marque **Enforce HTTPS**.
4. Crie (ou ajuste) a variável `VITE_SITE_URL` com `https://www.seudominio.com.br` e rode o
   workflow de novo. O endereço base passa a ser `/` sozinho.

**Na Vercel ou na Netlify** (alternativa): importe o repositório; `vercel.json` e `netlify.toml` já
estão prontos (build `npm run build`, pasta `dist`). Cadastre as mesmas variáveis do passo 2.7.

## 4. Mudar horários, serviços e bloqueios (sem programar)

Tudo pelo painel (`/admin`):
- **Horários**: dias de atendimento, expediente, intervalo, intervalo entre horários, antecedência
  mínima, até quantos dias à frente e quantos horários um mesmo WhatsApp pode reservar.
- **Serviços**: nome, duração (define o tamanho do horário na agenda), valor sugerido nas comandas,
  ligar/desligar no agendamento online e ordem. O site não mostra preços (regra do CFO).
- **Bloqueios**: feriados, férias, cursos — o dia inteiro ou só uma faixa de horário.

## 5. Dados da clínica, textos e fotos

- **Dados da clínica**: [`src/lib/clinic.ts`](src/lib/clinic.ts) — WhatsApp, telefone, e-mail,
  nomes completos, CRO, responsável técnico, CNPJ, encarregado de dados (LGPD). Mudou ali, muda no
  site inteiro (rodapé, contato, comanda impressa, privacidade, SEO).
- **Textos dos serviços**: [`src/data/services.ts`](src/data/services.ts) · **Perguntas frequentes**:
  [`src/data/faq.ts`](src/data/faq.ts).
- **Fotos**: coloque em [`src/assets/photos`](src/assets/photos) com os nomes do
  [LEIA-ME](src/assets/photos/LEIA-ME.md) (`dra-marcia`, `dr-rodolfo`, `clinica-1`…`3`). A seção
  **Antes e depois** só aparece quando existirem pares `caso-N-antes`/`caso-N-depois` — use
  **somente** fotos de pacientes com autorização por escrito (CFO e LGPD).

## 6. O que ainda falta a clínica informar (`[PREENCHER]`)

Nada foi inventado: o que não estava no Instagram aparece no site como `[PREENCHER]`.

| O quê | Onde muda |
|---|---|
| WhatsApp da clínica (e telefone fixo, se houver) | `src/lib/clinic.ts` |
| Horário de atendimento | painel → **Horários** → **Salvar e publicar** |
| Nome completo e CRO-PB da Dra. Márcia e do Dr. Rodolfo | `src/lib/clinic.ts` (`team`) |
| Responsável técnico (nome e CRO-PB) — exigido pelo CFO | `src/lib/clinic.ts` |
| Inscrição da clínica no CRO-PB | `src/lib/clinic.ts` |
| E-mail, CNPJ e razão social | `src/lib/clinic.ts` |
| Encarregado de dados pessoais (LGPD) | `src/lib/clinic.ts` (`dataOfficer`) |
| CEP (opcional) | `src/lib/clinic.ts` |
| Fotos da equipe e da clínica; antes e depois autorizados | `src/assets/photos` |
| Duração real de cada serviço (hoje 30 min provisórios) | painel → **Serviços** |

Também vale a clínica revisar os textos gerais dos serviços, das perguntas frequentes e das etapas
da jornada (agendamento, avaliação, plano, tratamento, acompanhamento).

## 7. Rodar no computador

Precisa do Node.js 20.19 ou mais novo.

```bash
npm ci
```

```bash
npm run dev
```

Abre em <http://localhost:5173>. Sem o arquivo `.env.local`, roda em demonstração; para usar o
Supabase, copie `.env.example` para `.env.local` e preencha.

Outros comandos:

| Comando | O que faz |
|---|---|
| `npm run build` | gera o site em `dist/` |
| `npm run preview` | mostra o `dist/` gerado |
| `npm run typecheck` · `npm run lint` | conferência do código |
| `npm run test:e2e` | testes de ponta a ponta (Playwright): agendamento, painel, abertura, sem 3D |
| `npm run db:test` | testa o banco (regras de segurança, agenda e concorrência) num PostgreSQL local |

Endereços úteis para testar: `?webgl=0` mostra a versão sem 3D.

## Estrutura

```
src/
  pages/          páginas do site (Início, Serviços, Sobre, Contato, Agendar, Privacidade, 404)
  site/           cabeçalho, rodapé, seções da página inicial, animações e cena 3D (site/scene)
  admin/          painel da equipe (/admin)
  lib/            dados da clínica, agenda, API (Supabase) e versão de demonstração
  data/           textos dos serviços e perguntas frequentes
supabase/         banco de dados (migração) e testes
e2e/              testes de ponta a ponta
marca/            estudo da marca (Fase 1)
```
