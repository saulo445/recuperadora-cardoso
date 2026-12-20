# Recuperadora Cardoso — site

Página única estática (HTML + CSS; JavaScript só na seção 3D) da Recuperadora Cardoso, Limeira-SP. Direção visual "Letreiro de Bairro". Publica direto no GitHub Pages (todos os caminhos são relativos).

## Ver localmente
Sirva a pasta por HTTP (o JavaScript em módulo e o import map da seção 3D não funcionam abrindo o arquivo direto; em `file://` a seção cai no bloco simples):

```
python -m http.server 8000
```

Depois abra http://localhost:8000/.

## Como trocar as fotos
As fotos estão em `assets/img/`: fachada (topo) e 3 pares de antes e depois (`par1-antes`, `par1-depois`... ). Cada uma tem versão WebP e JPG, usadas por um `<picture>` em `index.html`:

```html
<picture>
  <source srcset="assets/img/NOME.webp" type="image/webp">
  <img class="photo" src="assets/img/NOME.jpg" width="900" height="900" loading="lazy" decoding="async" alt="Descrição curta da foto">
</picture>
```

- Para trocar uma foto, substitua os dois arquivos mantendo os nomes (ou ajuste os caminhos). Use até ~1600 px de largura e abaixo de 300 KB cada.
- Foto da fachada (topo): formato 4:3, sem `loading="lazy"` e com `fetchpriority="high"`. Molduras de "Antes e depois": quadradas (1:1); o recorte é automático (`object-fit: cover`).
- A fachada também aparece, em WebP, no fundo da seção 3D e no bloco simples dela; trocar `fachada.webp` atualiza os três lugares.
- Ajuste a legenda (`<figcaption>`) e o `alt` de cada foto.

## Como trocar os depoimentos
Na seção `#avaliacoes`, cada depoimento é um `<figure class="tc">` com estrelas, `<blockquote>` e a legenda "Nome · Avaliação no Google". Os textos atuais são avaliações reais do Google; para incluir outro, copie um `<figure class="tc">`, troque texto e nome (só com autorização de quem escreveu, de preferência com o nome abreviado) e confira o total e o link em "Ver todas as avaliações".

## Seção 3D ("Do amassado ao brilho")
Logo abaixo do hero, `#etapas`: carro 3D em cena de rolagem com as 4 etapas (`assets/js/carro3d.js`, modelo em `assets/3d/car-concept.glb`, estilos no fim de `style.css`). three.js vem de CDN por import map com versão fixa (no `<head>`) e só é baixado depois do carregamento da página, quando a seção chega perto da tela. Sem WebGL ou com erro, a seção vira um bloco simples com a foto da fachada e os 4 textos. Para testes: `?debug` mostra o indicador de desempenho, `?q=low` desliga pós-processamento e reflexo, `?q=off` força o bloco simples, `?lv=N` aplica N degraus de degradação, `?pr=N` fixa a densidade de pixels. Licença e crédito do modelo (CC BY 4.0): `LICENCAS.md` e rodapé.

## Logo
`assets/img/logo.png` (240 px, círculo com cantos transparentes) foi recortado do print de celular do logo. Não mostrar acima de 240 px de largura (a fonte tem ~486 px). `favicon.png` e `apple-touch-icon.png` saem do mesmo recorte. Se houver o arquivo original do logo, vale refazer estes três.

## Fontes (hospedadas localmente)
Em `assets/fonts/`, somente o subconjunto latino (cobre o português):
- Roboto Slab (títulos), Apache License 2.0: `LICENSE-robotoslab.txt`
- Work Sans (texto), SIL OFL 1.1: `OFL-worksans.txt`
- Barlow Condensed 700 (placa do telefone), SIL OFL 1.1: `OFL-barlowcondensed.txt`

## Dados e links
Telefone, endereço, horário e links (WhatsApp, `tel:`, Google Maps) estão no `index.html`; o número aparece em vários pontos, então faça a troca com "localizar e substituir" (`5519981468721` e `98146-8721`). As tags Open Graph (`og:url`, `og:image`) assumem o endereço `https://saulo445.github.io/recuperadora-cardoso/`; ajuste se o endereço do site for outro.
