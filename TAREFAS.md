# Lista de tarefas — site da Sorrir.com

> Para retomar ("continue"): leia este arquivo e [`marca/FASE-1.md`](marca/FASE-1.md).
> Branch de trabalho: `claude/busy-ptolemy-c91q1k`.

Legenda: `[x]` feito · `[~]` em andamento · `[ ]` a fazer

## Fase 1 — Entender a marca
- [x] Analisar os prints, extrair a paleta (k-means), propor fontes, logo, tom, peça 3D, mapa e fotos
- [x] Prancha visual (`marca/identidade-fase-1.jpg`) e relatório (`marca/FASE-1.md`)
- [x] OK recebido ("Pode ir e já faz tudo") — sem dados novos: o que falta segue como [PREENCHER]

## Fase 2 — Construir
- [x] Copiar a base técnica do modelo (sem `docs/`, imagens, textos, dados e README da outra clínica)
- [x] Identidade: cores, fontes (Playfair Display + Montserrat), nome em tipografia, favicon, manifest, imagem de compartilhamento
- [x] Dados da clínica (`src/lib/clinic.ts`) com [PREENCHER] no que falta
- [x] Conteúdo: serviços, perguntas frequentes, sobre, contato, privacidade (LGPD), 404
- [x] 3D: coroa de cristal sobre implante (geometria por código), núcleo rubi, partículas, coração no rodapé
- [x] Seção-assinatura "Reabilitação": arcada com implantes e coroas guiada pela rolagem
- [x] Jornada em órbita com as etapas do atendimento (estações e caminho desenhados nas partículas: ≤ 3 chamadas de desenho)
- [x] Antes e depois: aparece só quando existirem fotos autorizadas (`src/assets/photos/caso-N-antes/depois`)
- [x] Agendamento: serviço → data → horário → dados → confirmação (check, WhatsApp, .ics, conflito com próximos horários)
- [x] Painel: agenda lista/dia/semana em tempo real, status (pendente, confirmado, concluído, faltou, cancelado),
      remarcar, WhatsApp pronto, horários editáveis, pacientes + ficha com histórico, comandas (itens, quantidade,
      desconto, pagamento, 80 mm e A4), relatórios + CSV, bloqueios (dia ou faixa), serviços, paleta Ctrl/⌘+K, desfazer
- [x] Supabase: SQL completo (tabelas, índices, RLS em tudo, funções security definer com search_path fixo,
      validação do agendamento, conflito garantido pelo banco, dados iniciais desta clínica) testado em Postgres local
      (`npm run db:test` → A1–A11, B1–B4, C1–C7, D1 concorrência: tudo aprovado)
- [x] Camada de dados: `src/lib/api.ts` (Supabase) e `src/lib/demo-api.ts` (demonstração com as mesmas regras)
- [x] Modo demonstração (faixa, noindex, aviso na confirmação, login de demonstração)
- [x] SEO: HTML por página, canonical, sitemap, robots, JSON-LD Dentist, `lang="pt-BR"`

## Fase 3 — Verificar
- [x] Typecheck, lint e build sem erros
- [x] Playwright: agendamento (celular e PC), painel, abertura (toca, pula, não repete), sem WebGL, reduzir movimento
      (`npm run test:e2e` → 41 aprovados, 11 pulados de propósito por tamanho de tela, 0 falhas, console sem erros)
- [x] Prints 390×844 e 1440×900 de todas as páginas (site e painel), conferidos um a um; checagem extra a 360 px
      → corrigidos: desfoque do vidro no Chrome/Android, semana da agenda no celular, comanda A4 no celular,
      rótulos cortados, "R$ 0,00", arcada 3D (efeito de manchas → anéis de contorno), coração e dente do rodapé,
      ordem da seção da equipe, poeira sobre o texto das páginas internas, lista de pacientes a 360 px, fundo do cabeçalho e das
      barras do celular mais sólido (texto de trás não aparece), cartão "Próximo" da agenda com o período
- [x] Console sem erros; desempenho com CPU 4× (sem 3D: 60 qps na rolagem, LCP ~1 s no celular, CLS 0;
      3D em teste forçado sem placa de vídeo, pior caso: 46 qps no modo aparelho fraco e 36 qps no modo
      aparelho comum, no celular com o regulador)
- [x] 3D: o iPhone era tratado como aparelho fraco (o Safari informa só 2 núcleos) → corrigido; bordas da
      coroa suavizadas (MSAA) nos aparelhos que não são fracos
- [x] Busca por restos do modelo = zero · RLS em todas as 8 tabelas · nenhuma chave secreta no código
- [x] `npm run db:test` → A1–A11, B1–B4, C1–C7 e D1 (concorrência): tudo aprovado

## Fase 4 — Publicar e entregar
- [x] GitHub Actions → GitHub Pages (base `/clinica-dois/`, HTML por página + 404.html)
- [ ] **Ativar o Pages (só o dono do repositório pode):** Settings → Pages → Source: "GitHub Actions";
      depois Actions → "Publicar no GitHub Pages" → Run workflow
- [x] README em português (recursos, Supabase passo a passo, variáveis no GitHub, domínio, painel, [PREENCHER])
- [x] Relatório final (link, prints, [PREENCHER], demonstração, próximos passos)
