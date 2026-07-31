/**
 * TRAE 官网首页背景特效 - 精确复刻版
 * 基于爬取的 trae.cn 源码（trae_90718.js）实现
 * 采用单通道 Shader 模拟官网的 FluidScene + PixelationEffect 双通道效果：
 * 1. 用 FBM 噪声生成流体颜色场
 * 2. 固定网格方块，按流体流动向量偏移采样位置，实现方块内颜色流动
 */
import * as THREE from 'three';

(function () {
  const canvas = document.getElementById('bg-dots');
  if (!canvas) return;

  let renderer, scene, camera, material;
  let animId = null;
  let lastTime = 0;

  const mouse = { x: 0.5, y: 0.5 };
  const smoothedMouse = { x: 0.5, y: 0.5 };

  // 与 trae.cn 官网控制面板默认值保持一致
  const params = {
    // FluidScene
    speed: 0.24,
    density: 0.64,
    frequency: 5.0,
    color1: new THREE.Color('#32F08C'), // 品牌绿
    color2: new THREE.Color('#FFFFFF'), // 白色
    mouseRadius: 0.35,
    mouseStrength: 1.4,
    mouseEase: 0.08,

    // PixelationEffect
    pixelSize: 6.0,
    pixelGap: 1.4,
    threshold: 0.88,
    greenRatio: 0.5,
    strength: 1.05, // 模拟官网流体亮度增益，使方块更可见
    bgColor: new THREE.Color('#000000'),
    brightness: 0.82, // 模拟 postprocessing brightness -0.2
    flowScale: 54.0,
    flowDensity: 1.85,
    flowFrequency: 3.2,
    flowSpeed: 0.24
  };

  const vertexShader = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const fragmentShader = `
    precision highp float;

    uniform float uTime;
    uniform vec2 uResolution;

    // FluidScene
    uniform float uSpeed;
    uniform float uDensity;
    uniform float uFrequency;
    uniform vec3 uColor1;
    uniform vec3 uColor2;

    // PixelationEffect
    uniform float uPixelSize;
    uniform float uPixelGap;
    uniform float uThreshold;
    uniform float uGreenRatio;
    uniform float uStrength;
    uniform vec3 uBgColor;
    uniform float uBrightness;
    uniform float uFlowScale;
    uniform float uFlowDensity;
    uniform float uFlowFrequency;
    uniform float uFlowSpeed;

    // Mouse
    uniform vec2 uMouse;
    uniform float uMouseRadius;
    uniform float uMouseStrength;

    varying vec2 vUv;

    // 官网同款 Perlin 2D 噪声
    vec2 hash(vec2 p) {
      p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
      return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
    }

    float noise(vec2 p) {
      const float K1 = 0.366025404;
      const float K2 = 0.211324865;

      vec2 i = floor(p + (p.x + p.y) * K1);
      vec2 a = p - i + (i.x + i.y) * K2;
      vec2 o = (a.x > a.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
      vec2 b = a - o + K2;
      vec2 c = a - 1.0 + 2.0 * K2;

      vec3 h = max(0.5 - vec3(dot(a,a), dot(b,b), dot(c,c)), 0.0);
      vec3 n = h * h * h * h * vec3(
        dot(a, hash(i + 0.0)),
        dot(b, hash(i + o)),
        dot(c, hash(i + 1.0))
      );

      return dot(n, vec3(70.0));
    }

    // 官网同款 FBM（3 层）
    float fbm(vec2 p) {
      float value = 0.0;
      float amplitude = 0.5;
      float frequency = 1.0;

      for (int i = 0; i < 3; i++) {
        value += amplitude * noise(p * frequency);
        frequency *= 2.0;
        amplitude *= 0.5;
      }

      return value * 0.5 + 0.5;
    }

    // FluidScene：计算流体颜色
    vec3 fluidColor(vec2 uv, float t) {
      vec2 q = vec2(
        fbm(uv * uDensity + vec2(0.0, 0.2 * t)),
        fbm(uv * uDensity + vec2(1.2, -0.3 * t))
      );
      float n = fbm(uv * uDensity + q * uFrequency);
      return mix(uColor1, uColor2, n);
    }

    // PixelationEffect：计算方块采样点的流动偏移（像素单位）
    vec2 computeFluidFlow(vec2 uv, float time) {
      vec2 q = vec2(
        fbm(uv * uFlowDensity + vec2(0.0, 0.2 * time * uFlowSpeed)),
        fbm(uv * uFlowDensity + vec2(1.2, -0.3 * time * uFlowSpeed))
      );
      // 流动方向更均匀，减少单侧堆积
      vec2 flowVector = vec2(q.x * 0.5, q.y * 0.5) * 2.0;
      flowVector.x *= 0.8;
      flowVector.y *= 0.9;
      return flowVector * uFlowScale;
    }

    // 方块随机种子
    float random(vec2 st) {
      return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
    }

    void main() {
      vec2 st = vUv;
      float t = uTime * uSpeed;

      float totalSize = uPixelSize + uPixelGap;
      vec2 pixelCoord = st * uResolution;

      // 固定网格坐标
      vec2 blockId = floor(pixelCoord / totalSize);
      vec2 blockPos = blockId * totalSize;
      vec2 blockCenterUV = (blockPos + vec2(uPixelSize * 0.5)) / uResolution;

      // 按流体流动偏移采样位置（官网 PixelationEffect 核心：颜色从偏移处流过固定方块）
      vec2 flow = computeFluidFlow(blockCenterUV, uTime);
      vec2 sampleUV = blockCenterUV - flow / uResolution;
      // 用 uStrength 提升流体亮度，与官网控制面板的 strength 作用一致，使可见方块更多
      vec3 color = fluidColor(sampleUV, t) * uStrength;

      // 当前像素是否落在固定方块的可见区域内
      vec2 posInBlock = pixelCoord - blockPos;
      if (posInBlock.x > uPixelSize || posInBlock.y > uPixelSize) {
        gl_FragColor = vec4(uBgColor, 1.0);
        return;
      }

      // 亮度阈值 + 随机波动 + 时间噪声，避免长时间固定空洞
      float brightness = (color.r + color.g + color.b) / 3.0;
      float rand = random(blockId);
      float timeNoise = noise(blockCenterUV * 12.0 + vec2(uTime * 0.4));
      float dynamicThreshold = uThreshold - 0.08 * rand - timeNoise * 0.04;

      // 鼠标交互：越靠近鼠标，影响越强
      float dist = distance(blockCenterUV, uMouse);
      float mouseFactor = 1.0 - smoothstep(0.0, uMouseRadius, dist);
      mouseFactor *= uMouseStrength;

      if (brightness > dynamicThreshold) {
        vec3 finalColor;
        if (rand < uGreenRatio) {
          // 绿色方块，鼠标靠近时变白
          finalColor = mix(uColor1, uColor2, mouseFactor);
        } else {
          // 白色方块，鼠标靠近时变绿
          finalColor = mix(uColor2, uColor1, mouseFactor);
        }
        // 模拟 postprocessing brightness -0.2
        gl_FragColor = vec4(finalColor * uBrightness, 1.0);
      } else {
        gl_FragColor = vec4(uBgColor, 1.0);
      }
    }
  `;

  function init() {
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: false,
        antialias: false,
        powerPreference: 'high-performance',
        depth: false,
        stencil: false
      });
    } catch (e) {
      console.warn('WebGL 不可用，背景将保持黑色');
      return;
    }

    // 官网 dpr 范围 [0.8, 1.2]
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 0.8), 1.2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 1);

    scene = new THREE.Scene();
    camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 10);
    camera.position.z = 1;

    const geometry = new THREE.PlaneGeometry(1, 1);

    material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
        uSpeed: { value: params.speed },
        uDensity: { value: params.density },
        uFrequency: { value: params.frequency },
        uColor1: { value: params.color1 },
        uColor2: { value: params.color2 },
        uPixelSize: { value: params.pixelSize },
        uPixelGap: { value: params.pixelGap },
        uThreshold: { value: params.threshold },
        uGreenRatio: { value: params.greenRatio },
        uStrength: { value: params.strength },
        uBgColor: { value: params.bgColor },
        uBrightness: { value: params.brightness },
        uFlowScale: { value: params.flowScale },
        uFlowDensity: { value: params.flowDensity },
        uFlowFrequency: { value: params.flowFrequency },
        uFlowSpeed: { value: params.flowSpeed },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uMouseRadius: { value: params.mouseRadius },
        uMouseStrength: { value: params.mouseStrength }
      }
    });

    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    lastTime = performance.now();
    animate();
  }

  function onMouseMove(e) {
    mouse.x = e.clientX / window.innerWidth;
    mouse.y = 1.0 - e.clientY / window.innerHeight;
  }

  function onResize() {
    if (!renderer || !material) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);
    material.uniforms.uResolution.value.set(w, h);
  }

  function animate() {
    animId = requestAnimationFrame(animate);

    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    smoothedMouse.x += (mouse.x - smoothedMouse.x) * params.mouseEase;
    smoothedMouse.y += (mouse.y - smoothedMouse.y) * params.mouseEase;

    material.uniforms.uTime.value += dt;
    material.uniforms.uMouse.value.set(smoothedMouse.x, smoothedMouse.y);

    renderer.render(scene, camera);
  }

  const prm = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (prm.matches) {
    init();
    if (material) {
      material.uniforms.uTime.value = 0;
      renderer.render(scene, camera);
      if (animId) cancelAnimationFrame(animId);
    }
  } else {
    init();
  }
})();
