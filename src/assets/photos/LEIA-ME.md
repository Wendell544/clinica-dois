# Fotos do site

Coloque aqui as fotos reais da clínica. **O nome do arquivo define onde ela aparece**
(a extensão pode ser `.jpg`, `.jpeg`, `.png`, `.webp` ou `.avif`). Enquanto uma foto
não existir, o site mostra uma arte elegante no lugar — nada quebra.

| Arquivo | Onde aparece | Tamanho recomendado |
| --- | --- | --- |
| `dra-marcia` | "Quem cuida de você" (Início e Sobre) | 1000 × 1250 px (vertical) |
| `dr-rodolfo` | "Quem cuida de você" (Início e Sobre) | 1000 × 1250 px (vertical) |
| `clinica-1`, `clinica-2`, `clinica-3` | Estrutura da clínica (página Sobre) | 1200 × 900 px |
| `caso-1-antes` e `caso-1-depois` … até `caso-6-antes` e `caso-6-depois` | Seção "Antes e depois" do Início (só aparece quando existir o par completo) | 1200 × 900 px, mesmo enquadramento no antes e no depois |

## Mais leve e mais nítido (opcional)

- O mesmo nome em formatos diferentes vira uma foto só: `dra-marcia.avif` + `dra-marcia.webp` +
  `dra-marcia.jpg` → o navegador baixa o mais leve que conseguir abrir.
- Tamanhos por largura: `clinica-1@800.webp` e `clinica-1@1600.webp` → o celular baixa a menor e o
  computador a maior.
- Comprima antes de enviar (ex.: <https://squoosh.app>, qualidade ~80%). Ideal: até 300 KB cada.

## Regras importantes

- **Antes e depois só com autorização por escrito do paciente** (Resolução CFO 196/2019 e LGPD).
  Guarde a autorização assinada. Sem as fotos, a seção simplesmente não aparece.
- Nada de fotos de banco de imagens apresentadas como pacientes ou como a clínica.
- Use fotos com fundo escuro/neutro — combinam com a identidade visual do site.
- Depois de adicionar ou trocar fotos, faça commit e push: o GitHub Actions publica o site sozinho.
