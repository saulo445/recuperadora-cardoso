// Seção 3D "Do amassado ao brilho": carro em cena de rolagem (scrollytelling).
// Só baixa three.js e o modelo quando a seção chega perto da tela; sem WebGL ou com erro, a seção continua como bloco simples.
const sec = document.querySelector('[data-cine]');
if (sec) boot(sec);

function boot(sec) {
  const view = sec.querySelector('.cine-view');
  const canvas = sec.querySelector('canvas');
  const sticky = sec.querySelector('.cine-sticky');
  const steps = [...sec.querySelectorAll('.cine-step')];
  const hint = sec.querySelector('.cine-hint');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const QS = new URLSearchParams(location.search);

  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl || QS.get('q') === 'off' || navigator.connection?.saveData) return; // economia de dados: fica o bloco simples

  sec.classList.add('cine--on');
  const fail = () => { sec.classList.remove('cine--on'); sec.classList.remove('cine--ready'); renderer?.setAnimationLoop(null); };
  let renderer = null;

  // Progresso 0..1 da rolagem dentro da seção (o palco fica fixo sob o cabeçalho enquanto ela passa)
  let hh = 0;
  const scrollP = () => {
    const r = sec.getBoundingClientRect(), span = r.height - sticky.offsetHeight;
    return span > 0 ? Math.min(1, Math.max(0, (hh - r.top) / span)) : 0;
  };
  const syncPanels = p => {
    const i = Math.round(p * 3);
    steps.forEach((el, k) => el.classList.toggle('on', k === i));
    hint?.classList.toggle('off', p > 0.03);
  };
  const onScroll = () => { hh = parseFloat(getComputedStyle(sticky).top) || 0; target = scrollP(); dirty = true; syncPanels(target); };
  let target = 0, dirty = true;
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
  // As etapas inativas ficam só transparentes (continuam para leitor de tela e Tab): ao receber foco, a seção rola até a etapa
  steps.forEach((el, k) => el.addEventListener('focusin', () => {
    if (!sec.classList.contains('cine--on') || el.classList.contains('on')) return;
    const r = sec.getBoundingClientRect(), span = r.height - sticky.offsetHeight;
    scrollTo({ top: scrollY + r.top - hh + span * k / 3, behavior: 'instant' });
  }));

  // Começa depois do carregamento da página (o hero não disputa banda) e só quando a seção chega perto da tela
  const loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise(r => addEventListener('load', r, { once: true }));
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    loaded.then(start).catch(err => { console.warn('3D indisponível, usando o bloco simples:', err); fail(); });
  }, { rootMargin: innerWidth < 700 ? '150px 0px' : '600px 0px' }); // celular: só quando a seção está prestes a entrar
  io.observe(sec);

  async function start() {
    const THREE = await import('three');
    const [{ GLTFLoader }, { DRACOLoader }, { KTX2Loader }] = await Promise.all([
      import('three/addons/loaders/GLTFLoader.js'), import('three/addons/loaders/DRACOLoader.js'), import('three/addons/loaders/KTX2Loader.js')]);

    const mobile = innerWidth < 700;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const px = () => view.clientWidth * view.clientHeight || 1;
    // Orçamento de pixels: telas grandes/HiDPI não renderizam em densidade total (?pr=N força, para teste)
    renderer.setPixelRatio(+QS.get('pr') || Math.max(1, Math.min(devicePixelRatio, 2, Math.sqrt(1.6e6 / px()))));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail(); });

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0f0e);
    const ease = t => t * t * (3 - 2 * t);
    const L = THREE.MathUtils.lerp;
    const sm = (a, b, x) => ease(Math.min(1, Math.max(0, (x - a) / (b - a))));
    let bloomOn = false, composer = null, bloomPass = null, fxaa = null, bloomScale = 1, alOn = true;

    // Túnel de anéis de luz ao longo do eixo do carro (z). O mesmo conjunto entra no ambiente (reflexo na lataria)
    // e na cena (visível; a metade que fica abaixo do chão aparece como reflexo no piso molhado).
    const R_RING = mobile ? 9 : 7.5, SPAN = mobile ? 20 : 28, N = mobile ? 9 : 15, SP = SPAN / N;
    const TINT = [[0.85, 0.95, 1.2], [1.2, 0.85, 0.55], [0.45, 1.2, 0.25], [0.15, 1.1, 0.3]]; // frio, quente, lima, verde
    const tintAt = p => {
      const f = Math.min(p, 0.9999) * 3, i = Math.floor(f), t = ease(f - i);
      return TINT[i].map((v, k) => L(v, TINT[i + 1][k], t));
    };
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(40, 16, 40), new THREE.MeshBasicMaterial({ color: 0x050605, side: THREE.BackSide })).translateY(7));
    [-4, 0, 4].forEach(x => {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 22), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9, 9), side: THREE.DoubleSide }));
      s.position.set(x, 11.5, 0); s.rotation.x = Math.PI / 2; env.add(s);
    });
    const ringGeo = new THREE.TorusGeometry(R_RING, 0.05 * R_RING / 7.5, 8, mobile ? 56 : 120);
    const haloGeo = new THREE.TorusGeometry(R_RING, 0.2 * R_RING / 7.5, 12, mobile ? 20 : 32, Math.PI);
    const archGeo = new THREE.TorusGeometry(R_RING, 0.05 * R_RING / 7.5, 8, mobile ? 28 : 60, Math.PI);
    const tunnel = new THREE.Group();
    scene.add(tunnel);
    const envMats = [], rings = [];
    for (let i = 0; i < N; i++) {
      const em = new THREE.MeshBasicMaterial();
      const e = new THREE.Mesh(ringGeo, em);
      e.position.z = i * SP - SPAN / 2;
      env.add(e); envMats.push(em);
      const core = new THREE.MeshBasicMaterial();
      // Halo sem borda dura: o brilho cai com o ângulo entre a normal do tubo e a câmera (centro claro, borda em zero)
      const glow = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color() } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
        fragmentShader: `uniform vec3 uColor; varying vec3 vN; varying vec3 vV;
void main() {
  float d = abs(dot(normalize(vN), normalize(vV)));
  float a = pow(d, 2.5);
  gl_FragColor = vec4(uColor * a, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
      });
      const mesh = new THREE.Mesh(archGeo, core);
      const halo = new THREE.Mesh(haloGeo, glow); // brilho barato para quando não há bloom (celular / GPU fraca)
      mesh.add(halo); tunnel.add(mesh);
      rings.push({ mesh, core, glow, halo });
    }
    const pmrem = new THREE.PMREMGenerator(renderer);
    let envKey = -1, envRT = null;
    // O ambiente só é refeito quando a cor dos anéis muda um degrau (13 degraus na página toda)
    function updateEnv(tint, key) {
      if (key === envKey) return;
      envKey = key;
      envMats.forEach(m => m.color.setRGB(tint[0] * 5, tint[1] * 5, tint[2] * 5));
      const old = envRT;
      envRT = pmrem.fromScene(env, 0.02, 0.1, 100, { size: mobile ? 128 : 256 });
      scene.environment = envRT.texture;
      old?.dispose();
    }
    function updateRings(p, t, pulse) {
      const tint = tintAt(p), I = bloomOn ? 4.5 : 1.4;
      rings.forEach((r, i) => {
        const z = ((i * SP + p * 12 + t * 0.3) % SPAN + SPAN) % SPAN - SPAN / 2;
        r.mesh.position.z = z;
        const k = I * pulse * Math.min(1, (SPAN / 2 - Math.abs(z)) / 3);
        const w = bloomOn ? 0.3 : 0.6; // sem bloom o núcleo fica bem claro, como o fio branco do bloom
        r.core.color.setRGB(L(tint[0], 1, w) * k, L(tint[1], 1, w) * k, L(tint[2], 1, w) * k);
        r.glow.uniforms.uColor.value.setRGB(tint[0] * k * 0.7, tint[1] * k * 0.7, tint[2] * k * 0.7);
        r.halo.visible = !bloomOn;
      });
      updateEnv(tint, Math.round(p * 12));
      return tint;
    }

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);

    // ?q=low desliga pós-processamento e espelho (teste de desempenho)
    let cinema = null;
    const areaLights = [];
    if (!mobile && QS.get('q') !== 'low') {
      try {
        const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }, { RectAreaLightUniformsLib }, { FXAAShader }] = await Promise.all([
          import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
          import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js'),
          import('three/addons/postprocessing/ShaderPass.js'), import('three/addons/lights/RectAreaLightUniformsLib.js'),
          import('three/addons/shaders/FXAAShader.js')]);
        // Sem MSAA (custava ~24 ms/quadro numa GPU integrada); o FXAA depois do tone mapping dá o antialias
        composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
        composer.addPass(new RenderPass(scene, camera));
        // Limiar alto: só o que passa de 1.4 em HDR (anéis, faróis, brilhos fortes) estoura; a cena não fica leitosa
        bloomPass = new UnrealBloomPass(new THREE.Vector2(view.clientWidth, view.clientHeight), 0.45, 0.55, 1.4);
        composer.addPass(bloomPass);
        composer.addPass(new OutputPass());
        fxaa = new ShaderPass(FXAAShader);
        composer.addPass(fxaa);
        // Câmera de cinema, já em sRGB (depois do tone mapping): aberração cromática leve, vinheta e grão fino
        cinema = new ShaderPass({
          uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
          vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 d = vUv - 0.5; float r2 = dot(d, d);
  vec2 o = d * r2 * 0.0075;
  vec3 c = vec3(texture2D(tDiffuse, vUv + o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - o).b);
  c *= 1. - 0.5 * smoothstep(0.06, 0.5, r2);
  c += (h(vUv * vec2(1920., 1080.) + fract(uTime) * 100.) - 0.5) * 0.022;
  gl_FragColor = vec4(c, 1.);
}`
        });
        composer.addPass(cinema);
        bloomOn = true;
        // Anéis como luz de verdade: barras de área paralelas ao eixo do carro (cada uma custa ~6 ms/quadro numa GPU integrada; ?al=N ajusta)
        RectAreaLightUniformsLib.init();
        [82, 20, 160, 55, 118].slice(0, QS.has('al') ? +QS.get('al') : 3).forEach(deg => {
          const a = THREE.MathUtils.degToRad(deg), l = new THREE.RectAreaLight(0xffffff, 0, 11, 0.8);
          l.position.set(Math.cos(a) * R_RING * 0.85, Math.sin(a) * R_RING * 0.85, 0);
          l.lookAt(0, 0.6, 0);
          scene.add(l); areaLights.push(l);
        });
      } catch (e) { console.warn('Pós-processamento indisponível:', e); composer = null; bloomOn = false; }
    }

    // Pintura: cinza fosco riscado (antes) → verde metálico com verniz (depois). Uma faixa varre a carroceria de trás para frente.
    const paintU = {
      uSweep: { value: 0 }, uScratch: { value: 1 }, uInvS: { value: 1 },
      uDC: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uDS: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uDD: { value: [0, 0, 0, 0] },
      uGray: { value: new THREE.Color(0x6e716e) }, uGreen: { value: new THREE.Color(0x0f7f30) }, uLime: { value: new THREE.Color(0x7ed957) }
    };
    // tone escurece a tinta (o modelo tem painéis em cor secundária escura)
    const makePaint = tone => {
      const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, clearcoat: 1, clearcoatRoughness: 0.03 });
      m.customProgramCacheKey = () => 'cardoso-paint';
      m.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, paintU);
        sh.uniforms.uTone = { value: tone };
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', `#include <common>
varying vec3 vWP;
uniform float uScratch, uInvS;
uniform vec3 uDC[4], uDS[4];
uniform float uDD[4];`)
          // Amassados: empurra o vértice para dentro, ao longo da normal, com perfil gaussiano (em coordenadas do mundo)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec3 w0 = (modelMatrix * vec4(transformed, 1.0)).xyz; w0.y = abs(w0.y);
  float dsum = 0.;
  for (int i = 0; i < 4; i++) { vec3 d = (w0 - uDC[i]) * uDS[i]; dsum += uDD[i] * exp(-2.5 * dot(d, d)); }
  transformed -= normal * dsum * uScratch * uInvS;
}`)
          .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
varying vec3 vWP;
uniform float uSweep, uScratch, uTone;
uniform vec3 uGray, uGreen, uLime;
uniform vec3 uDC[4], uDS[4];
uniform float uDD[4];
float gM, gEdge, gD;
vec3 gG;
float h31(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// Riscos: segmentos finos em 3 direções, projetados no espaço do mundo
float scratches(vec3 p) {
  float s = 0.;
  for (int i = 0; i < 3; i++) {
    float a = float(i) * 2.1 + 0.6;
    vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * (p.zy + vec2(p.x * 0.7, 0.)) * vec2(4.5, 11.);
    vec2 id = floor(q);
    float on = step(0.9, h21(id + float(i) * 17.3));
    float y0 = 0.15 + 0.7 * h21(id + 5.1);
    float w = 0.05 + fwidth(q.y);
    float line = 1. - smoothstep(w * 0.4, w, abs(fract(q.y) - y0));
    float seg = smoothstep(0., 0.25, fract(q.x)) * smoothstep(1., 0.75, fract(q.x));
    s += on * line * seg;
  }
  return clamp(s, 0., 1.);
}`)
          .replace('#include <color_fragment>', `#include <color_fragment>
float bz = mix(3.0, -3.0, uSweep);
gM = smoothstep(bz - 0.12, bz + 0.12, vWP.z);
gEdge = exp(-pow((vWP.z - bz) / 0.09, 2.)) * step(0.001, uSweep) * step(uSweep, 0.999);
float sc = scratches(vWP) * uScratch * (1. - gM);
diffuseColor.rgb = (mix(uGray, uGreen, gM) + sc * 0.16) * uTone;
gD = 0.; gG = vec3(0.);
for (int i = 0; i < 4; i++) {
  vec3 dd = (vec3(vWP.x, abs(vWP.y), vWP.z) - uDC[i]) * uDS[i];
  float b = exp(-2.5 * dot(dd, dd));
  gD += b;
  gG += uDD[i] * b * -5. * dd * uDS[i]; // gradiente da profundidade do amassado (aponta para o centro)
}
gG.y *= sign(vWP.y);`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
// Amassados: inclina a normal pelo gradiente do amassado (ganho alto para os reflexos dos anéis quebrarem)
vec3 gv = (viewMatrix * vec4(gG, 0.)).xyz * uScratch * 24.;
gv -= normal * dot(gv, normal);
normal = normalize(normal + gv);
// Flocos metálicos: normal levemente sorteada por célula de ~6 mm; só onde já é tinta verde. O verniz (clearcoat) fica liso por cima.
vec3 fc = floor(vWP * 420.);
normal = normalize(normal + (vec3(h31(fc), h31(fc + 7.1), h31(fc + 13.7)) - 0.5) * 0.08 * gM);`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.92, 0.3, gM) - sc * 0.2 - min(gD, 1.) * 0.5 * uScratch * (1. - gM); // chapa lixada: a parte amassada brilha mais')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(0.15, 0.9, gM);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uLime * gEdge * 2.5;')
          .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat = gM;
#endif`);
      };
      return m;
    };
    const paintMats = { 'Paint 1 Carmine': makePaint(1), 'Paint 2 Carmine': makePaint(0.3) };
    const glass = new THREE.MeshStandardMaterial({ color: 0x050607, metalness: 0.9, roughness: 0.04, transparent: true, opacity: 0.88 });

    // Piso molhado: o alpha do piso decide o quanto do reflexo do carro aparece. Poças (alpha baixo) refletem forte;
    // o resto é "molhado fosco". O ruído é esticado ao longo do eixo z, como as marcas de pneu.
    const FS = 256, g = document.createElement('canvas'); g.width = g.height = FS;
    const gx = g.getContext('2d'), img = gx.createImageData(FS, FS);
    const hv = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
    const vn = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), u = ease(x - xi), v = ease(y - yi);
      return L(L(hv(xi, yi), hv(xi + 1, yi), u), L(hv(xi, yi + 1), hv(xi + 1, yi + 1), u), v);
    };
    for (let y = 0; y < FS; y++) for (let x = 0; x < FS; x++) {
      const nx = x / FS, ny = y / FS;
      const n = 0.6 * vn(nx * 5, ny * 1.6) + 0.3 * vn(nx * 11, ny * 3.5) + 0.1 * vn(nx * 23, ny * 7);
      const wet = L(0.93, 0.68, sm(0.42, 0.62, n));
      const a = L(wet, 1, sm(0.6, 1, Math.hypot(nx - 0.5, ny - 0.5) * 2));
      img.data.set([18, 20, 19, a * 255], (y * FS + x) * 4);
    }
    gx.putImageData(img, 0, 0);
    const floorTex = new THREE.CanvasTexture(g); floorTex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 48), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    floor.rotation.x = -Math.PI / 2; floor.renderOrder = 1;
    scene.add(floor);

    const draco = new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    const ktx2 = new KTX2Loader().setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/basis/').detectSupport(renderer);
    const gltf = await new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx2).loadAsync('assets/3d/car-concept.glb');
    draco.dispose(); ktx2.dispose();

    // Frente do carro em -z, centrado no eixo e apoiado no piso. O "rig" fica na origem para o espelho refletir no y = 0.
    const car = gltf.scene, rig = new THREE.Group();
    car.rotation.y = Math.PI;
    rig.add(car); scene.add(rig);
    rig.updateMatrixWorld(true);
    const WN = ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'];
    // O piso é o ponto mais baixo dos pneus (centro da roda - raio do pneu), não da caixa do modelo: o para-choque desce
    // abaixo dos pneus, e a caixa de uma roda com cambagem/convergência fica maior que o pneu.
    let tire = null;
    car.getObjectByName('WheelRearL').traverse(o => { if (o.isMesh && o.material.name === 'Tiretread') tire = o.geometry; });
    tire.computeBoundingBox();
    const TR = tire.boundingBox.max.y, TW = tire.boundingBox.max.x; // raio e meia-largura do pneu
    const wheelPos = n => car.getObjectByName(n).getWorldPosition(new THREE.Vector3());
    const tireMin = Math.min(...WN.map(n => wheelPos(n).y - TR));
    const cb = new THREE.Box3().setFromObject(car);
    car.position.set(-(cb.min.x + cb.max.x) / 2, -tireMin, -(cb.min.z + cb.max.z) / 2);
    rig.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(car);
    const paintMeshes = [];
    car.traverse(o => {
      if (!o.isMesh) return;
      const pm = paintMats[o.material.name];
      if (pm) { o.material = pm; paintMeshes.push(o); }
      else if (o.material.name === 'Glass') o.material = glass;
    });
    paintU.uInvS.value = 1 / new THREE.Vector3().setFromMatrixScale(car.matrixWorld).x;
    const bbOf = n => new THREE.Box3().setFromObject(car.getObjectByName(n));

    // Amassados leves: o centro é projetado na lataria por raio (origem, direção, raios x/y/z em m, profundidade em m)
    const rc = new THREE.Raycaster();
    const door = bbOf('BodyDoorLColor1').getCenter(new THREE.Vector3()), hood = bbOf('BodyHood').getCenter(new THREE.Vector3());
    [[[-3, door.y, door.z], [1, 0, 0], [0.2, 0.14, 0.3], 0.004],                                  // porta
     [[-3, 0.75, box.max.z - 0.8], [1, 0, 0], [0.2, 0.12, 0.17], 0.003],                          // para-lama traseiro
     [[-0.45, 0.5, box.min.z - 3], [0, 0, 1], [0.2, 0.1, 0.2], 0.004],                            // para-choque dianteiro
     [[hood.x + 0.35, 3, hood.z], [0, -1, 0], [0.18, 0.2, 0.22], 0.003]                           // capô
    ].forEach(([o, d, r, depth], i) => {
      rc.set(new THREE.Vector3(...o), new THREE.Vector3(...d));
      const hit = rc.intersectObjects(paintMeshes)[0];
      if (hit) { paintU.uDC.value[i].copy(hit.point); paintU.uDS.value[i].set(1 / r[0], 1 / r[1], 1 / r[2]); paintU.uDD.value[i] = depth; }
    });

    // Sombra de contato desenhada para o contorno do carro: corpo mais suave e manchas mais escuras sob cada pneu
    const bw = box.max.x - box.min.x, bl = box.max.z - box.min.z, PW = bw + 1, PL = bl + 1.2, CW = 256, CH = Math.round(256 * PL / PW);
    const sh = document.createElement('canvas'); sh.width = CW; sh.height = CH;
    const sx = sh.getContext('2d');
    sx.fillStyle = '#fff'; sx.fillRect(0, 0, CW, CH);
    const blob = (cx, cz, hw, hl, layers, grow, alpha) => { // retângulo arredondado em camadas, de dentro para fora, que se somam num contorno suave
      for (let k = 0; k < layers; k++) {
        const g = k * grow, w = (hw + g) * 2 * CW / PW, h = (hl + g) * 2 * CH / PL, x = (cx + PW / 2) * CW / PW - w / 2, y = (cz + PL / 2) * CH / PL - h / 2;
        sx.fillStyle = `rgba(0,0,0,${alpha})`; sx.beginPath(); sx.roundRect ? sx.roundRect(x, y, w, h, Math.min(w, h) * 0.3) : sx.rect(x, y, w, h); sx.fill();
      }
    };
    blob(0, 0, bw / 2 - 0.3, bl / 2 - 0.25, 14, 0.04, 0.05);
    WN.forEach(n => { const c = wheelPos(n); blob(c.x, c.z, TW, TR * 0.55, 8, 0.03, 0.12); });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(PW, PL),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), blending: THREE.MultiplyBlending, toneMapped: false, transparent: true }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; shadow.renderOrder = 2;
    scene.add(shadow);

    // Brilho no piso: luz do túnel espalhada ao pé dos anéis, na cor da etapa
    const soft = (w, h, radial) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'), gr = radial ? x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2) : x.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, radial ? '#fff' : '#000'); gr.addColorStop(radial ? 1 : 0.5, radial ? '#000' : '#fff'); if (!radial) gr.addColorStop(1, '#000');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    };
    const addMat = (map, extra = {}) => new THREE.MeshBasicMaterial({ map, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, ...extra });
    const spillMat = addMat(soft(128, 4, false));
    [-1, 1].forEach(sd => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, SPAN), spillMat);
      m.rotation.x = -Math.PI / 2; m.position.set(sd * (R_RING - 1.4), 0.004, 0); m.renderOrder = 2; scene.add(m);
    });
    const glowTex = soft(128, 128, true);

    // Faróis (frente = -z): poça de luz no piso + brilho; lanternas (traseira = +z): só brilho. Aparecem com a etapa 2.
    const poolMat = addMat(glowTex, { color: new THREE.Color(0, 0, 0) });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 7), poolMat);
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.006, box.min.z - 3.3); pool.renderOrder = 2; scene.add(pool);
    const glares = [];
    const glare = (x, y, z, rgb, size, fwd) => [[1, 1], [2.8, 0.12]].forEach(([sx, sy]) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false, transparent: true }));
      sp.position.set(x, y, z); sp.scale.set(size * sx, size * sy, 1); sp.renderOrder = 3;
      scene.add(sp); glares.push({ sp, rgb, fwd, streak: sx > 1 });
    });
    const hl = bbOf('BodyHeadlights'), tl = bbOf('BodyTaillights');
    [-1, 1].forEach(sd => {
      glare(sd * hl.max.x * 0.62, (hl.min.y + hl.max.y) / 2, hl.min.z - 0.05, [1, 0.92, 0.75], 0.5, -1);
      glare(sd * tl.max.x * 0.62, (tl.min.y + tl.max.y) / 2, tl.max.z + 0.05, [1, 0.08, 0.04], 0.32, 1);
    });

    // Reflexo no chão = cópia espelhada (só no desktop; no celular dobraria o custo de desenho)
    let mirrorObj = null;
    const wheels = WN.map(n => car.getObjectByName(n));
    if (!mobile && QS.get('q') !== 'low' && QS.get('m') !== '0') {
      const mirror = rig.clone();
      mirror.scale.y = -1;
      // O reflexo mostra a parte de baixo do carro: assoalho e peças internas ficam quase pretos (vão no escuro, como num carro real)
      const dark = new THREE.MeshBasicMaterial({ color: 0x040505 });
      const KEEP = new Set(['Paint 1 Carmine', 'Paint 2 Carmine', 'Glass', 'Headlight', 'Brakelight', 'Signallight', 'Tireside', 'Tiretread', 'Rim1', 'Rim2']);
      mirror.traverse(o => { if (o.isMesh && !KEEP.has(o.material.name) && o.material !== glass) o.material = dark; });
      scene.add(mirror); mirrorObj = mirror;
      WN.forEach(n => wheels.push(mirror.getObjectByName(n)));
    }

    // Faróis, lanternas e setas: emissivo liga na etapa 2 (materiais compartilhados com o espelho)
    const LAMPS = { Brakelight: [[1, 0.05, 0.03], 1.6], Headlight: [[1, 0.93, 0.8], 5], Signallight: [[1, 0.45, 0.1], 3] };
    const lamps = [];
    car.traverse(o => {
      const m = o.material, cfg = m && LAMPS[m.name];
      if (cfg && !lamps.some(l => l.m === m)) { m.emissive.setRGB(...cfg[0]); lamps.push({ m, k: cfg[1] }); }
    });

    // Enquadramentos: az (graus, 0 = traseira do carro), distância, altura, alvo
    const KF = [
      { az: 215, r: 6.4, h: 1.5, ty: 0.55, tx: 0 },
      { az: 270, r: 5.6, h: 0.8, ty: 0.5,  tx: 0 },
      { az: 385, r: 5.4, h: 1.3, ty: 0.5,  tx: 0 },
      { az: 500, r: 5.0, h: 0.38, ty: 0.6, tx: 0 }
    ];
    // Estados por etapa (todos terminam exatamente no centro da etapa p = 0, 1/3, 2/3, 1; reduced-motion usa só esses)
    function apply(p, t) {
      pose(p);
      paintU.uSweep.value = sm(0.42, 0.66, p);
      paintU.uScratch.value = 1 - sm(0.05, 0.22, p);
      const on = sm(0.2, 0.333, p);
      lamps.forEach(l => { l.m.emissiveIntensity = l.k * on; });
      const pulse = 1 + 0.35 * Math.sin(t * 2.4) * sm(0.8, 0.95, p);
      const tint = updateRings(p, t, pulse);
      spillMat.color.setRGB(tint[0] * 0.3 * pulse, tint[1] * 0.3 * pulse, tint[2] * 0.3 * pulse);
      areaLights.forEach(l => { l.visible = !!composer && alOn; l.color.setRGB(tint[0], tint[1], tint[2]); l.intensity = 2.2 * pulse; });
      poolMat.color.setRGB(0.55 * on, 0.5 * on, 0.4 * on);
      glares.forEach(g => {
        const v = camera.position.clone().sub(g.sp.position).normalize();
        const face = Math.min(1, Math.max(0, v.z * g.fwd * 2.5 - 0.3)); // some quando o farol aponta para longe da câmera
        const k = on * face * (g.streak ? 0.3 : 0.8);
        g.sp.material.color.setRGB(g.rgb[0] * k, g.rgb[1] * k, g.rgb[2] * k);
      });
      if (cinema) cinema.uniforms.uTime.value = t;
    }
    function pose(p) {
      const f = Math.min(p, 0.9999) * 3, i = Math.floor(f), t = ease(f - i);
      const a = KF[i], b = KF[i + 1];
      const az = THREE.MathUtils.degToRad(L(a.az, b.az, t));
      const aspect = camera.aspect;
      // retrato: recua o quanto precisa para caber; telas menos largas que 2:1 também recuam um pouco, para o carro não cortar na lateral
      const r = L(a.r, b.r, t) * (aspect < 1 ? Math.min(3, 1.2 / aspect) * 0.43 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) : Math.max(1, 2 / aspect) ** 0.8);
      camera.position.set(Math.sin(az) * r, L(a.h, b.h, t), Math.cos(az) * r);
      camera.lookAt(L(a.tx, b.tx, t), L(a.ty, b.ty, t), 0);
    }

    function resize() {
      const w = view.clientWidth, h = view.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      composer?.setSize(w, h);
      bloomPass?.setSize(w * bloomScale, h * bloomScale);
      fxaa?.material.uniforms.resolution.value.set(1 / (w * renderer.getPixelRatio()), 1 / (h * renderer.getPixelRatio()));
      camera.aspect = w / h;
      camera.fov = w < h ? 75 : 36; // retrato: lente mais aberta em vez de recuar, para ficar dentro do túnel
      // Desktop: carro um pouco à direita do texto. Celular: carro sobe para liberar o texto embaixo.
      if (w > 900) camera.setViewOffset(w, h, -w * 0.1, 0, w, h);
      else camera.setViewOffset(w, h, 0, h * 0.1, w, h);
      camera.updateProjectionMatrix();
      dirty = true;
    }

    let cur = target, last = performance.now(), frames = 0, slow = 0, bad = 0, avgMs = 0, lvl = 0, running = false, shown = false;
    const t0 = last;
    reduce.addEventListener('change', () => { dirty = true; });
    new ResizeObserver(resize).observe(view);
    resize();

    // Degraus de qualidade, ordenados pelo custo medido (GPU integrada): pixelRatio (custo proporcional aos pixels),
    // luzes de área, espelho do carro, e por fim sem pós-processamento (~18 ms).
    const degradeSteps = [
      () => { // devolve false (sem gastar degrau) se o pixelRatio já era 1: nada a ganhar
        const had = renderer.getPixelRatio() > 1;
        bloomScale = 0.5; renderer.setPixelRatio(1); composer.setPixelRatio(1); resize();
        return had;
      },
      () => { alOn = false; },
      () => { if (mirrorObj) mirrorObj.visible = false; },
      () => { bloomOn = false; composer = null; }
    ];
    function degrade(n) {
      while (n > 0 && composer && lvl < degradeSteps.length) if (degradeSteps[lvl++]() !== false) n--;
      bad = 0; frames = 100; // ~20 quadros de folga para recompilar shaders antes de medir de novo
    }
    if (+QS.get('lv')) degrade(+QS.get('lv')); // ?lv=N aplica N degraus de saída (teste)
    let dbg = null;
    if (QS.has('debug')) {
      dbg = document.createElement('div');
      dbg.style.cssText = 'position:absolute;z-index:3;right:8px;bottom:8px;padding:4px 8px;font:12px/1.4 monospace;background:rgba(0,0,0,.7);color:#7ed957;pointer-events:none';
      view.appendChild(dbg);
    }
    let dbgAt = 0;

    function tick(now) {
      const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
      let t = 0;
      if (reduce.matches) {
        // Sem movimento automático: só o estado final da etapa atual, sem interpolação
        if (!dirty) return;
        cur = Math.round(target * 3) / 3;
      } else {
        t = (now - t0) / 1000;
        cur += (target - cur) * Math.min(1, dt * 5);
        if (Math.abs(target - cur) < 1e-4) cur = target;
        const spin = dt * 0.7 * sm(0.8, 0.95, cur);
        wheels.forEach(w => w.rotateX(spin)); // gira em torno do eixo local, mantendo a cambagem/convergência do modelo
        // GPU fraca: só mede depois de 2 s e 120 quadros (compilação de shader e PMREM não contam), em janelas de 45 quadros.
        // Média > 60 ms = claramente pesado: desce 2 degraus de uma vez; > 34 ms por 2 janelas seguidas: desce 1.
        if (composer && now - t0 > 2000 && ++frames > 120) {
          if (raw < 0.5) slow += raw; // ignora pausas (aba em segundo plano)
          if ((frames - 120) % 45 === 0) {
            avgMs = slow / 45 * 1000; slow = 0;
            bad = avgMs > 34 ? bad + 1 : 0;
            if (avgMs > 60) degrade(2);
            else if (bad >= 2) degrade(1);
          }
        }
      }
      dirty = false;
      apply(cur, t);
      (composer || renderer).render(scene, camera);
      if (!shown) { shown = true; sec.classList.add('cine--ready'); }
      if (dbg && now - dbgAt > 500) {
        dbgAt = now;
        dbg.textContent = `bloom ${bloomOn ? 'ON' : 'OFF'} · pós ${composer ? 'ON' : 'OFF'} · res bloom ${bloomScale} · pr ${renderer.getPixelRatio().toFixed(2)} · nível ${lvl}/${degradeSteps.length} · luzes ${alOn ? 'on' : 'off'} · espelho ${mirrorObj ? (mirrorObj.visible ? 'on' : 'off') : 'n/a'} · q=${QS.get('q') || 'auto'} · ${mobile ? 'mobile' : 'desktop'} · média ${avgMs ? avgMs.toFixed(1) + ' ms' : '--'}`;
      }
    }

    // Só desenha com a seção na tela: o resto da página não paga por ela
    new IntersectionObserver(([e]) => {
      running = e.isIntersecting;
      if (running) { last = performance.now(); dirty = true; }
      renderer.setAnimationLoop(running ? tick : null);
    }).observe(view);
  }
}
