# Fase 1 — Entender a marca (Sorrir.com · São Bento – PB)

Fonte: 9 prints do Instagram **@sorrirpontocomsb** enviados na conversa (o 5 e o 6 são iguais).
Os prints **não** foram salvos neste repositório: ele é público e os prints mostram pacientes e um bebê.

Prancha visual: [`identidade-fase-1.jpg`](identidade-fase-1.jpg)

## 1. Paleta

Extraída com k-means (Python + numpy) em recortes dos prints. As capas dos destaques são arte
digital da própria clínica (cor confiável); letreiro e interior são fotos (cor estimada, com
correção de exposição). Quando chegar o arquivo do logo, o vinho é conferido nele.

| Papel | Nome | Hex | De onde veio | Onde entra |
| --- | --- | --- | --- | --- |
| Principal | Vinho Sorrir | `#84122A` | capas dos destaques `#890303` + coração do letreiro `#7D1F38` | botões de agendar, ponto do nome, ícones, chamada final em fundo vinho, cortina das transições |
| Principal escura | Vinho profundo | `#5C0D20` | variação do vinho | hover, cortina, degradês |
| Secundária | Carvão | `#252429` | letras "Sorrir.Com" do letreiro | texto das seções claras, painel |
| Destaque | Champanhe | `#D6B582` | molduras do consultório `#C0A77A`, luz da recepção `#B57732`, forro `#F5D4A7` | linhas, números, itálicos dos títulos, faíscas do "check", implante 3D, cursor |
| Destaque no escuro | Rubi | `#E8798A` | vinho clareado | ponto do nome e pequenos realces sobre o fundo escuro |
| Neutro escuro | Noite | `#120B0E` (superfície `#1D1317`) | preto com um fio de vinho | fundo do site e da cena 3D |
| Neutro claro | Porcelana | `#F8F3ED` | paredes e fachada brancas | seções claras |
| Neutro claro 2 | Areia | `#ECE2D6` | bege da recepção `#DEDAC7` | cartões e faixas alternadas |
| Apoio | Bronze | `#7D5D2E` | champanhe escurecido | rótulos "dourados" sobre fundo claro |

Contraste (WCAG): porcelana/noite 17,6:1 · champanhe/noite 10:1 · rubi/noite 7:1 · cinza `#B5A6A4`/noite 8,3:1 ·
carvão/porcelana 14:1 · vinho/porcelana 9,1:1 · cinza `#6A5D60`/porcelana 5,7:1 · bronze/porcelana 5,5:1 ·
porcelana/vinho 9,1:1 · champanhe/vinho 5,1:1.
**Proibido:** vinho como texto no escuro (1,9:1) e champanhe como texto no claro (1,8:1).

## 2. Tipografia

- Posts: serifa de alto contraste ("Relato de hoje", "até quando vai viver com essa realidade?") +
  sem serifa geométrica nas legendas ("COM MEU NOVO SORRISO…"); letreiro em sem serifa geométrica arredondada.
- Par escolhido (gratuito, auto-hospedado com `@fontsource-variable`):
  **Playfair Display** (títulos, com itálico para a palavra que emociona) +
  **Montserrat** (texto, botões, painel). Pré-carregar só os 2 arquivos latinos da primeira tela.

## 3. Logo

Não há arquivo utilizável: só a fachada (de longe e em perspectiva), a porta de vidro (à noite) e a capa
"Nossa Marca" (minúscula). **Não vou redesenhar o coração-dente.** Até o arquivo original chegar
(SVG, PDF/AI ou PNG transparente ≥ 1000 px): nome em tipografia — "Sorrir.com" em Playfair, com o ponto
em vinho (rubi no escuro) — no cabeçalho, rodapé gigante, favicon ("S."), comanda e imagem de compartilhamento.

## 4. Tom de voz

"Você"; próximo, acolhedor e emotivo, mas elegante; perguntas diretas e frases curtas. Frases da própria
clínica que podem guiar o texto: "Odontologia de excelência", "Um tratamento melhor começa por uma decisão
melhor", "Aqui, um novo ciclo se inicia", "Prevenir é bem melhor que remediar", "Agende | Se informe".
Sem emoji no site, sem promessa de resultado, sem superlativos. O lado religioso do perfil (bênção na
inauguração, Nossa Senhora) fica fora do site, a não ser que a clínica peça.

## 5. Peça 3D central

**Coroa de cristal sobre implante**: coroa de cristal perolado (refração, reflexo de estúdio procedural,
leve brilho rubi por dentro) sobre um implante de titânio champanhe com roscas, tudo gerado por código.
Motivo: a bio diz "Referência em IMPLANTES e reabilitação oral" e o primeiro destaque é "Implantes",
com o ícone de uma coroa sobre parafuso.

- Seção-assinatura "Reabilitação": arcada 3D com espaços vazios; com a rolagem, os implantes descem e
  rosqueiam, as coroas se encaixam e a arcada se completa (aviso: ilustração, cada caso é avaliado).
- Jornada em órbita: a coroa muda de acabamento a cada etapa.
- Rodapé: as partículas formam um coração e remontam a coroa.

## 6. Mapa do site

`/` Início · `/servicos` · `/sobre` · `/contato` · `/agendar` · `/privacidade` · 404 · `/admin`.
`/resultados` fica desligada até existirem fotos autorizadas.

Início: abertura → hero ("Um novo ciclo para o seu sorriso") → letreiro dos serviços → número da bio
(+6 mil) → manifesto que acende → serviços no trilho 3D → Reabilitação (arcada 3D) → jornada em órbita →
Dra. Márcia & Dr. Rodolfo → perguntas frequentes → chamada final → rodapé com o nome gigante e o RT.
Antes/depois: não existe até haver fotos autorizadas.

## 7. Informações encontradas

| Dado | Valor | Origem |
| --- | --- | --- |
| Nome | Sorrir.com ("Sorrir.Com" na fachada) | nome do perfil + letreiro |
| Profissionais | Dra. Márcia & Dr. Rodolfo | nome do perfil |
| Especialidade | Odontologia; foco em implantes e reabilitação oral | bio |
| Endereço | Rua Lúcio da Silva, 84 – Centro, São Bento – PB | bio (localização) |
| Instagram | @sorrirpontocomsb | perfil |
| Links | linktr.ee/sorrirpontocoms | bio |
| Número | "+ de 6 mil sorrisos transformados" | bio |
| Serviços | Implantes, Reabilitação oral, Próteses, Clareamento, Ortodontia, Harmonização (orofacial), Canal, Kids, Prevenção (Saudável/Escovação/Câncer bucal) | destaques + bio |

**Falta ([PREENCHER]):** WhatsApp, telefone fixo, e-mail, horário de funcionamento, sobrenomes e
CRO-PB dos dois, quem é o responsável técnico, inscrição da clínica no CRO-PB, especialidades registradas,
CEP, CNPJ (opcional, comanda), duração da avaliação/serviços, preços (padrão: não mostrar), fotos originais,
arquivo do logo, etapas reais do atendimento, outros números reais, equipe, formas de pagamento/convênios,
se há escâner intraoral (aparece um escaneamento 3D num post).

## 8. Fotos

Nenhum print serve como foto do site (baixa resolução, ícones do Instagram por cima). Pedir originais:

| Arquivo | Post de referência | Vai para |
| --- | --- | --- |
| `profissionais.jpg` | fixado 2 (os dois juntos) | Início (Profissionais) e Sobre |
| `dra-marcia.jpg`, `dr-rodolfo.jpg` | retratos individuais | Sobre |
| `fachada.jpg` | fixado 3 / print 2 | Contato (como chegar) e Sobre (estrutura) |
| `recepcao.jpg` | fixado 1 (logo no vidro) | Sobre (estrutura) |
| `consultorio.jpg` | fundo das selfies da Dra. Márcia | Sobre (estrutura) |
| `equipe.jpg` | só com o OK de cada pessoa | Sobre |

**Não podem ser usadas:** todos os pacientes (vídeos de relato, "Maria", "Glória a Deus", espelho,
"meu novo sorriso", fotos de dentes e o escaneamento 3D), procedimentos com paciente na cadeira, a bênção
da inauguração (bebê e convidados), a foto da equipe no restaurante (terceiros) e posts de terceiros/datas.
