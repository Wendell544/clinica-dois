# Lista de tarefas — site da Sorrir.com

> Para retomar ("continue"): leia este arquivo e [`marca/FASE-1.md`](marca/FASE-1.md).
> Base técnica: `https://github.com/Wendell544/sitefghj`, branch `claude/optimistic-gates-lc10pm`
> (clonar fora deste repositório, ex.: `/home/user/wendell544/sitefghj`).
> Branch de trabalho: `claude/busy-ptolemy-c91q1k`.

Legenda: `[x]` feito · `[~]` em andamento · `[ ]` a fazer

## Fase 1 — Entender a marca
- [x] Analisar os prints, extrair a paleta (k-means), propor fontes, logo, tom, peça 3D, mapa e fotos
- [x] Prancha visual (`marca/identidade-fase-1.jpg`) e relatório (`marca/FASE-1.md`)
- [~] **Aguardando o OK ("pode seguir") ou correções**

## Fase 2 — Construir
- [ ] Copiar a base técnica do modelo (sem `docs/`, `orbita/`, imagens, textos, seed e README da outra clínica)
- [ ] Identidade: cores, fontes (Playfair Display + Montserrat), nome em tipografia, favicon, manifest, og-image
- [ ] Dados da clínica (`clinic.ts`) com [PREENCHER] no que falta
- [ ] Conteúdo: serviços, perguntas frequentes, sobre, privacidade (LGPD), 404
- [ ] 3D: coroa de cristal sobre implante (geometria por código), núcleo rubi, partículas, coração no rodapé
- [ ] Seção-assinatura "Reabilitação": arcada com implantes e coroas guiada pela rolagem
- [ ] Jornada em órbita com as etapas do atendimento e acabamentos por etapa
- [ ] Agendamento: serviço → data → horário → dados → confirmação (check, WhatsApp, .ics, conflito com próximos horários)
- [ ] Painel: agenda dia/semana em tempo real, status, remarcar, WhatsApp pronto, horário editável, pacientes,
      comandas (itens, quantidade, desconto, pagamento, 80 mm e A4), relatórios + CSV, bloqueios, procedimentos,
      paleta de comandos, desfazer
- [ ] Supabase: SQL completo (tabelas, índices, RLS em tudo, funções security definer com search_path fixo,
      validação do agendamento, conflito garantido pelo banco, seed desta clínica) testado em Postgres local
- [ ] Modo demonstração (faixa, noindex, aviso na confirmação, login de demonstração)
- [ ] SEO: HTML por página, canonical, sitemap, robots, JSON-LD Dentist, `lang="pt-BR"`

## Fase 3 — Verificar
- [ ] Typecheck, lint e build sem erros
- [ ] Playwright: agendamento (celular e PC), painel, abertura (toca, pula, não repete), sem WebGL, reduzir movimento
- [ ] Prints 390×844 e 1440×900 de todas as páginas, conferidos
- [ ] Console sem erros; desempenho com CPU 4× (números no relatório)
- [ ] Busca por restos do modelo = zero

## Fase 4 — Publicar e entregar
- [ ] GitHub Actions → GitHub Pages (base `/clinica-dois/`, HTML por página + 404.html)
- [ ] README em português
- [ ] Relatório final (link, prints, [PREENCHER], demonstração, próximos passos)
