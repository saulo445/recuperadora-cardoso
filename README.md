# Recuperadora Cardoso — site

Página única estática (HTML + CSS; JavaScript só na seção 3D) da Recuperadora Cardoso, Limeira-SP. Direção visual "Letreiro de Bairro". Publica direto no GitHub Pages (todos os caminhos são relativos).

## Ver localmente
Abrir `index.html` no navegador.

## Como trocar as fotos
Em `index.html`, cada espaço reservado é um `<div class="ph">…</div>` (4 no total: foto da oficina no topo e 3 em "Antes e depois"). Troque o `div` inteiro por:

```html
<img class="photo" src="assets/img/NOME-DA-FOTO.jpg" width="1200" height="900" alt="Descrição curta da foto" loading="lazy">
```

- Salve as fotos em `assets/img/`. Use JPG/WebP com até ~1600 px de largura e abaixo de 300 KB.
- Foto da oficina (topo): formato 4:3. Molduras de "Antes e depois": quadradas (1:1); o recorte é automático (`object-fit: cover`). Na foto do topo, não use `loading="lazy"`.
- Ajuste a legenda (`<figcaption>`) e apague a frase "Espaços reservados…" quando todas as fotos estiverem no lugar.

## Como trocar os depoimentos
Na seção `#avaliacoes`, cada `<div class="tc">` marcado "Placeholder" vira um depoimento real (só com autorização de quem escreveu). Estrutura sugerida: texto do depoimento e, se autorizado, o nome. O estilo tracejado serve só para placeholder; troque a classe `tc` por uma nova quando houver o depoimento final.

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
