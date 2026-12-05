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
- [~] Typecheck, lint e build sem erros
- [ ] Playwright: agendamento (celular e PC), painel, abertura (toca, pula, não repete), sem WebGL, reduzir movimento
- [ ] Prints 390×844 e 1440×900 de todas as páginas, conferidos
- [ ] Console sem erros; desempenho com CPU 4× (números no relatório)
- [ ] Busca por restos do modelo = zero

## Fase 4 — Publicar e entregar
- [ ] GitHub Actions → GitHub Pages (base `/clinica-dois/`, HTML por página + 404.html)
- [ ] README em português
- [ ] Relatório final (link, prints, [PREENCHER], demonstração, próximos passos)
