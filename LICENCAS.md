# Licenças e créditos de terceiros

## Modelo 3D do carro (seção "Do amassado ao brilho")
- **Obra:** "Car Concept" (carro conceito genérico, sem marca de montadora)
- **Autoria:** Eric Chadwick (modelo e texturas), © 2024 Darmstadt Graphics Group GmbH. Partiu de um modelo de domínio público de "Unity Fan" (Sketchfab, CC0).
- **Licença:** Creative Commons Attribution 4.0 (CC BY 4.0): https://creativecommons.org/licenses/by/4.0/
- **Fonte:** https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept (arquivo `LICENSE.md` do modelo: CC-BY-4.0; a licença exclui os logos/marcas da Khronos).
- **Crédito no site:** rodapé da página (obrigatório pela CC BY).
- **Alterações feitas (a CC BY exige informar):** partiu da variante `glTF-KTX-BasisU-Draco`, reempacotada num único `assets/3d/car-concept.glb` (≈1,8 MB). Removidos: logos e textos da Khronos (placa, emblema do volante, texto do flanco do pneu, emissivos), motor, pedais, volante, limpadores, eixos, texturas de oclusão/mecânica/espessura e as variantes de cor. Os materiais de pintura e vidro são substituídos em tempo de execução por `assets/js/carro3d.js`.

## Bibliotecas carregadas por CDN (versões fixas)
- three.js 0.170.0 e addons (GLTFLoader, DRACOLoader, KTX2Loader, EffectComposer, UnrealBloomPass, FXAA...): MIT. https://github.com/mrdoob/three.js
- Decoder Draco 1.5.7 (gstatic.com/draco): Apache-2.0.
- Transcodificador Basis Universal (vem com o three.js): Apache-2.0.

## Fontes
Hospedadas em `assets/fonts/`; licenças em `assets/fonts/` (Roboto Slab: Apache-2.0; Work Sans e Barlow Condensed: SIL OFL 1.1).
