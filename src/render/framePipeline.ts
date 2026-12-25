// 畫一幀的唯一入口：一般遊戲、?cam、?show、?bench 都呼叫 FramePipeline.render()，畫面才會一致。
// 依畫質級別走兩條路之一：
//
// A. 沒有高動態範圍的效果（low、medium）：場景直接畫到畫面上，色調映射與色域轉換由 renderer
//    在材質著色器裡做，抗鋸齒用畫布本身的多重取樣。有暈影（medium）就再疊一張乘法混合的全螢幕四邊形。
//    不用半浮點緩衝區、也不回讀畫面：內顯與 CPU 軟體算圖畫半浮點＋多重取樣非常慢
//    （SwiftShader 實測只剩三分之一幀率），而回讀畫面在無頭 Chromium 會偶發整張畫布空白。
//
// B. 有環境光遮蔽／泛光／SMAA（high、ultra）：後製鏈（EffectComposer），順序是
//    1. RenderPass        場景 → 半浮點緩衝區（場景線性亮度，還沒做色調映射；多重取樣只開在這一張）
//    2. GTAOPass          環境光遮蔽（它畫的場景深度，後面的景深也拿來用）
//    2a. DepthOfFieldPass 景深（render/depthOfField.ts）；這一幀沒有對焦（俯視、展示台）就跳過
//    2b. MotionBlurPass   動態模糊（render/motionBlur.ts）；只有一般遊戲的畫面才做，定格一律跳過
//    3. UnrealBloomPass   泛光；門檻是線性亮度，所以要在色調映射之前。門檻與強度跟著場景的天氣
//                         （weatherPresets.ts 的 PostPreset），進泛光的亮度有上限（BLOOM_HIGH_PASS_FRAGMENT_SHADER）
//    3a. LensFlarePass    鏡頭光暈（render/lensFlare.ts）：太陽與路燈的條紋、鬼影畫進自己的一小張，最後一步才加上去
//    4. SMAAPass          ultra
//    5. 輸出 ShaderPass    色差 → 加上鏡頭光暈 → 暈影 → 色調映射 + 轉成輸出色域（sRGB）→ 抖色
//
// 兩條路在畫場景之前，都先畫濕地的倒影（有積水的天氣、畫質級別有開才有；render/groundReflection.ts）：
// 鏡像鏡頭把場景畫進一張縮小的貼圖，地面著色器再取樣。它的 draw calls 也算進這一幀。
//
// 兩條路的色調映射都只做一次，用的是同一個函式（AgX + 黃昏的色調分級，見 renderer.ts）：three 只有
// 「畫到畫面上」才會幫材質做色調映射與色域轉換，畫到離屏緩衝區時不做。B 的最後一步用的是 three 內建的
// <tonemapping_fragment>／<colorspace_fragment>，與 OutputPass 等價；自己寫是為了把鏡頭效果併進同一個
// 全螢幕濾鏡，而且抖色要在「顯示空間」做，必須排在色調映射之後。
import {
  Camera,
  CustomBlending,
  DataTexture,
  HalfFloatType,
  Material,
  Mesh,
  PerspectiveCamera,
  RGBAFormat,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SrcColorFactor,
  Texture,
  UnsignedByteType,
  Vector2,
  WebGLRenderTarget,
  ZeroFactor,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { DEFAULT_SEED } from '../core/gameConfig';
import { createRng } from '../core/rng';
import { AMBIENT_OCCLUSION_MATERIAL, SKIP_AMBIENT_OCCLUSION } from './ambientOcclusionFlag';
import { DepthOfFieldPass, type LensFocus } from './depthOfField';
import { groundReflectionOf } from './groundReflection';
import { compileTogether } from './compileTogether';
import { LensFlarePass } from './lensFlare';
import { beginShaftDepth, endShaftDepth } from './lightShaft';
import { MotionBlurPass, type MotionSubject } from './motionBlur';
import {
  effectivePixelRatio,
  usesHdrChain,
  type LensSettings,
  type QualitySettings,
} from './quality';
import { POST_CONFIG } from './renderConfig';
import { scenePostOf, weatherBloom } from './weatherPresets';

/** 這一幀的鏡頭狀態：只有開了景深或動態模糊的畫質級別才用得到。 */
export interface FrameLens {
  /** 景深的對焦；null = 這一幀不做景深。 */
  readonly focus: LensFocus | null;
  /**
   * 動態模糊：鏡頭跟著的主體（玩家車，它不拖影）。連續畫面（一般遊戲）才給；
   * 定格（`?cam`）不給，否則截圖無法重現。不給 = 這一幀沒有動態模糊。
   */
  readonly motion?: MotionSubject;
}

export interface FramePipeline {
  /**
   * 讓繪圖緩衝區（含後製鏈的每一張）跟上畫布的顯示大小與像素比，並更新鏡頭長寬比。
   * render() 自己會呼叫；要在畫之前先用到 camera.aspect 的地方（展示模式算鏡頭距離）才需要另外呼叫。
   */
  fit(camera: PerspectiveCamera): void;
  /**
   * 畫一幀。scene 與 camera 每次都可以不同（遊戲鏡頭切換、不同的 ?cam 預設）。
   * @param lens 這一幀的對焦與動態模糊的主體；不給 = 兩樣都不做（定格、展示台、關卡選擇的背景、效能測試）
   */
  render(scene: Scene, camera: PerspectiveCamera, lens?: FrameLens): void;
  /** 像素比再乘上這個倍率（預設 1）；下一次 render() 生效。 */
  setResolutionScale(scale: number): void;
  /**
   * 上一次 render() 的 draw calls：場景、陰影貼圖，加上每個全螢幕濾鏡各一次
   * （環境光遮蔽還會把場景多畫一遍法線）。比「場景裡的物件數」多，這是後製真實的成本。
   */
  drawCalls(): number;
  /**
   * 後製鏈的非同步資源都載入後解決（目前只有 SMAA 的查表貼圖；沒有就立刻解決）。
   * 定格截圖要等它，再畫一幀，畫面才是完整後製過的。
   */
  readonly ready: Promise<void>;
}

const NOISE_SIZE_PX = 64;
const BYTE_MAX = 255;

const FULLSCREEN_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  }
`;

/**
 * 暈影的亮度倍率，兩條路共用同一段 GLSL：以畫面半高為 1 的座標算離中心的距離，
 * 從 vignetteInner 開始變暗，到 vignetteOuter 壓到 1 − vignette。
 */
const VIGNETTE_GLSL = /* glsl */ `
  uniform float aspect;
  uniform float vignette;
  uniform float vignetteInner;
  uniform float vignetteOuter;

  // 以畫面半高為 1 的座標：中心 (0, 0)，上下邊 ±1，左右邊 ±aspect。
  vec2 lensCoord( vec2 uv ) {
    return ( uv - 0.5 ) * 2.0 * vec2( aspect, 1.0 );
  }

  float vignetteFactor( vec2 uv ) {
    return 1.0 - vignette * smoothstep( vignetteInner, vignetteOuter, length( lensCoord( uv ) ) );
  }
`;

/** A 路的暈影：只輸出亮度倍率，靠乘法混合壓暗已經畫好的畫面。 */
const VIGNETTE_OVERLAY_FRAGMENT_SHADER = /* glsl */ `
  ${VIGNETTE_GLSL}
  varying vec2 vUv;
  void main() {
    gl_FragColor = vec4( vec3( vignetteFactor( vUv ) ), 1.0 );
  }
`;

/** B 路的最後一步：輸入是場景線性亮度。 */
const OUTPUT_FRAGMENT_SHADER = /* glsl */ `
  ${VIGNETTE_GLSL}
  uniform sampler2D tDiffuse;
  uniform sampler2D tFlare;
  uniform float chromaticAberration;
  varying vec2 vUv;

  // 只跟像素座標有關的雜湊：同一個像素每幀都一樣，截圖可以重現。
  float hash( vec2 p ) {
    vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
    p3 += dot( p3, p3.yzx + 33.33 );
    return fract( ( p3.x + p3.y ) * p3.z );
  }

  void main() {
    gl_FragColor = vec4( texture2D( tDiffuse, vUv ).rgb, 1.0 );

    #ifdef CHROMATIC_ABERRATION
      // 色差：紅、藍兩個色版沿半徑方向往相反的方向錯開，越靠角落越多。
      vec2 lens = lensCoord( vUv );
      vec2 shift = ( vUv - 0.5 ) * dot( lens, lens ) * chromaticAberration;
      gl_FragColor.r = texture2D( tDiffuse, vUv - shift ).r;
      gl_FragColor.b = texture2D( tDiffuse, vUv + shift ).b;
    #endif

    #ifdef LENS_FLARE
      gl_FragColor.rgb += texture2D( tFlare, vUv ).rgb;
    #endif

    // 暈影乘在色調映射之前：等於角落少一點曝光，太陽與車燈這些很亮的地方不會被壓成灰色。
    gl_FragColor.rgb *= vignetteFactor( vUv );

    // 色調映射與輸出色域：畫到畫面上時 three 會注入 renderer.toneMapping 對應的函式。整條鏈只有這裡做。
    #include <tonemapping_fragment>
    #include <colorspace_fragment>

    // 抖色（顯示空間）：加上不到一階的雜訊再量化成 8 位元，天空的漸層才不會出現色帶。
    vec3 color = gl_FragColor.rgb;
    color += ( hash( gl_FragCoord.xy ) - 0.5 ) / 255.0;
    gl_FragColor = vec4( clamp( color, 0.0, 1.0 ), 1.0 );
  }
`;

/**
 * 泛光的高通：亮度過門檻的像素才留下（同 three 的 LuminosityHighPassShader），再把亮度壓到 maxLuma 以下。
 * 太陽在車漆、積水上的反光可以是門檻的幾十倍，不設上限的話一小塊反光會把整台車連同旁邊的地面糊成一片白。
 */
const BLOOM_HIGH_PASS_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float luminosityThreshold;
  uniform float smoothWidth;
  uniform float maxLuma;
  varying vec2 vUv;

  void main() {
    vec3 color = texture2D( tDiffuse, vUv ).rgb;
    float luma = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
    color *= min( 1.0, maxLuma / max( luma, 1e-4 ) );
    float pass = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, luma );
    gl_FragColor = vec4( color * pass, pass );
  }
`;

function vignetteUniforms(lens: LensSettings | null): ShaderMaterial['uniforms'] {
  return {
    aspect: { value: 1 },
    vignette: { value: lens?.vignette ?? 0 },
    vignetteInner: { value: POST_CONFIG.vignetteInner },
    vignetteOuter: { value: POST_CONFIG.vignetteOuter },
  };
}

/** A 路的暈影材質：乘法混合（結果 = 畫面上原本的顏色 × 這裡輸出的倍率），不必回讀畫面。 */
function createVignetteOverlayMaterial(lens: LensSettings): ShaderMaterial {
  return new ShaderMaterial({
    name: 'VignetteOverlayShader',
    uniforms: vignetteUniforms(lens),
    vertexShader: FULLSCREEN_VERTEX_SHADER,
    fragmentShader: VIGNETTE_OVERLAY_FRAGMENT_SHADER,
    transparent: true,
    blending: CustomBlending,
    blendSrc: ZeroFactor,
    blendDst: SrcColorFactor,
    // 輸出的是倍率不是顏色，不可以被色調映射。
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
  });
}

/**
 * B 路最後一步的材質：色調映射 + 輸出色域，加上鏡頭效果（lens 為 null 時只剩抖色）。
 * @param flare 鏡頭光暈的畫面（LensFlarePass 畫的）；null = 沒有光暈
 */
function createOutputMaterial(lens: LensSettings | null, flare: Texture | null): ShaderMaterial {
  const defines: Record<string, string> = {};
  if (lens !== null && lens.chromaticAberration > 0) {
    defines['CHROMATIC_ABERRATION'] = '';
  }
  if (flare !== null) {
    defines['LENS_FLARE'] = '';
  }
  return new ShaderMaterial({
    name: 'OutputShader',
    defines,
    uniforms: {
      ...vignetteUniforms(lens),
      tDiffuse: { value: null },
      tFlare: { value: flare },
      chromaticAberration: { value: lens?.chromaticAberration ?? 0 },
    },
    vertexShader: FULLSCREEN_VERTEX_SHADER,
    fragmentShader: OUTPUT_FRAGMENT_SHADER,
    depthTest: false,
    depthWrite: false,
  });
}

/**
 * GTAO 降噪用的雜訊貼圖。three 內建的版本用沒有種子的亂數，每次開頁面都不一樣；
 * 換成固定種子的，同一個網址的截圖才能逐位元重現。內容的算法與 GTAOPass 內建的相同。
 */
function createDenoiseNoiseTexture(): DataTexture {
  const simplex = new SimplexNoise({ random: createRng(DEFAULT_SEED) });
  const size = NOISE_SIZE_PX;
  const data = new Uint8Array(size * size * 4);
  const toByte = (noise: number): number => Math.round((noise * 0.5 + 0.5) * BYTE_MAX);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const offset = (row * size + column) * 4;
      data[offset] = toByte(simplex.noise(row, column));
      data[offset + 1] = toByte(simplex.noise(row + size, column));
      data[offset + 2] = toByte(simplex.noise(row, column + size));
      data[offset + 3] = toByte(simplex.noise(row + size, column + size));
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

/** 遮蔽乘到畫面上的最後一步：法線貼圖的 A 是那一塊表面吃多少遮蔽。 */
const OCCLUSION_BLEND_FRAGMENT_SHADER = /* glsl */ `
uniform float intensity;
uniform sampler2D tDiffuse;
uniform sampler2D tNormal;
varying vec2 vUv;

void main() {
  vec3 light = texture2D( tDiffuse, vUv ).rgb;
  gl_FragColor = vec4( mix( vec3( 1.0 ), light, intensity * texture2D( tNormal, vUv ).a ), 1.0 );
}
`;

/**
 * 環境光遮蔽：GTAOPass 會用法線材質把場景再畫一遍。天空穹頂、半透明的光束沒有實體表面，
 * 畫進去會在它後面的東西上留下假的遮蔽，所以這一遍先把標了 SKIP_AMBIENT_OCCLUSION 的物件藏起來；
 * 有 AMBIENT_OCCLUSION_MATERIAL 的（鏤空的葉片）換上那個材質。
 */
class SceneAmbientOcclusionPass extends GTAOPass {
  private readonly hidden: Object3D[] = [];
  private readonly swapped: { readonly mesh: Mesh; readonly material: Material | Material[] }[] = [];

  constructor(scene: Scene, camera: Camera, width: number, height: number) {
    super(scene, camera, width, height);
    this.blendMaterial.fragmentShader = OCCLUSION_BLEND_FRAGMENT_SHADER;
    this.blendMaterial.uniforms['tNormal'] = { value: this.normalTexture };
  }

  override render(
    renderer: WebGLRenderer,
    writeBuffer: WebGLRenderTarget,
    readBuffer: WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean,
  ): void {
    this.scene.traverseVisible((object) => {
      if (object.userData[SKIP_AMBIENT_OCCLUSION] === true) {
        object.visible = false;
        this.hidden.push(object);
      }
      const own: unknown = object.userData[AMBIENT_OCCLUSION_MATERIAL];
      if (object instanceof Mesh && own instanceof Material) {
        this.swapped.push({ mesh: object, material: object.material });
        object.material = own;
      }
    });
    super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
    for (const object of this.hidden) {
      object.visible = true;
    }
    this.hidden.length = 0;
    for (const { mesh, material } of this.swapped) {
      mesh.material = material;
    }
    this.swapped.length = 0;
  }
}

/**
 * SMAA 的兩張查表貼圖是從 data URL 非同步解碼的：圖片的 load 事件觸發後，SMAAPass 才把貼圖標成
 * 「需要上傳」（version 從 0 變成 1）。在那之前畫出來的幀沒有 SMAA 的效果。等兩張都標記好（或逾時）。
 */
function whenSmaaTexturesLoad(pass: SMAAPass): Promise<void> {
  const pending: Promise<void>[] = [];
  // 型別宣告沒有公開這兩個欄位（three 0.187 的內部名稱）；拿不到就當作不必等。
  for (const key of ['_areaTexture', '_searchTexture']) {
    const texture: unknown = Reflect.get(pass, key);
    if (!(texture instanceof Texture) || texture.version > 0) {
      continue;
    }
    const image: unknown = texture.image;
    if (image instanceof HTMLImageElement) {
      // 不看 image.complete：它可能已經是 true 而 load 事件還在排隊。SMAAPass 自己的 onload 比這裡先登記，
      // 所以這個回呼執行時貼圖已經標記好了。
      pending.push(
        new Promise((resolve) => {
          image.addEventListener('load', () => resolve(), { once: true });
          image.addEventListener('error', () => resolve(), { once: true });
        }),
      );
    }
  }
  if (pending.length === 0) {
    return Promise.resolve();
  }
  const timeout = new Promise<void>((resolve) => {
    window.setTimeout(resolve, POST_CONFIG.readyTimeoutMs);
  });
  return Promise.race([Promise.all(pending).then(() => undefined), timeout]);
}

/** 設定著色器材質的 uniform；名稱打錯就丟例外，不會默默沒效果。 */
function setUniform(material: ShaderMaterial, name: string, value: number | Texture): void {
  const uniform = material.uniforms[name];
  if (uniform === undefined) {
    throw new Error(`著色器「${material.name}」沒有 uniform「${name}」`);
  }
  uniform.value = value;
}

/**
 * 建立畫一幀的管線。renderer 要用同一個 quality 建立（createRenderer）。
 */
export function createFramePipeline(
  renderer: WebGLRenderer,
  quality: QualitySettings,
): FramePipeline {
  let drawCalls = 0;
  let resolutionScale = 1;
  const setResolutionScale = (scale: number): void => {
    resolutionScale = scale;
  };

  /** 畫布大小或像素比變了就重設 renderer；回傳有沒有變。鏡頭長寬比一併更新。 */
  const fitRenderer = (camera: PerspectiveCamera): boolean => {
    const canvas = renderer.domElement;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) {
      return false;
    }

    const pixelRatio = effectivePixelRatio(quality, window.devicePixelRatio) * resolutionScale;
    // 瀏覽器縮放可能只改像素比、像素數不變：renderer 的像素比也要跟上，小畫面的視口才算得對。
    const resized =
      renderer.getPixelRatio() !== pixelRatio ||
      canvas.width !== Math.floor(width * pixelRatio) ||
      canvas.height !== Math.floor(height * pixelRatio);
    if (resized) {
      renderer.setPixelRatio(pixelRatio);
      // 第三個引數 false：不改畫布的 CSS 大小，版面由 index.html 的樣式決定。
      renderer.setSize(width, height, false);
    }

    const aspect = width / height;
    if (camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    return resized;
  };

  // 每幀開頭手動歸零統計：一幀裡 renderer.render() 不只呼叫一次（場景、每個全螢幕濾鏡），
  // 自動歸零的話 renderer.info 只會留下最後那一次。
  renderer.info.autoReset = false;

  /** 上一幀畫的場景；換了場景，第一次畫之前先把它的著色器一起送去編譯。 */
  let shownScene: Scene | undefined;
  const prepare = (scene: Scene, camera: PerspectiveCamera, target: WebGLRenderTarget | null): void => {
    if (scene !== shownScene) {
      shownScene = scene;
      compileTogether(renderer, scene, camera, target);
    }
  };

  if (!usesHdrChain(quality)) {
    // A：直接畫到畫面上；有暈影就再疊一張乘法混合的全螢幕四邊形。
    const lens = quality.lens;
    const overlayMaterial =
      lens !== null && lens.vignette > 0 ? createVignetteOverlayMaterial(lens) : undefined;
    const overlay = overlayMaterial === undefined ? undefined : new FullScreenQuad(overlayMaterial);
    return {
      fit(camera) {
        fitRenderer(camera);
      },
      render(scene, camera) {
        fitRenderer(camera);
        prepare(scene, camera, null);
        renderer.info.reset();
        // 濕地的倒影（有的話）：先用鏡像鏡頭把場景畫進倒影貼圖，主畫面的地面才取樣得到。
        groundReflectionOf(scene)?.render(renderer, scene, camera);
        renderer.render(scene, camera);
        if (overlay !== undefined && overlayMaterial !== undefined) {
          setUniform(overlayMaterial, 'aspect', camera.aspect);
          // 疊在剛畫好的畫面上：這一次不可以先清掉畫面。
          renderer.autoClear = false;
          overlay.render(renderer);
          renderer.autoClear = true;
        }
        drawCalls = renderer.info.render.calls;
      },
      setResolutionScale,
      drawCalls: () => drawCalls,
      ready: Promise.resolve(),
    };
  }

  // B：後製鏈。
  // 後製鏈的兩張緩衝區都是半浮點（保留高動態範圍）。多重取樣只開在場景畫進去的那一張：
  // 其餘的全螢幕濾鏡不需要抗鋸齒，寫進多重取樣的緩衝區只是白白多一次解析。
  const size = renderer.getDrawingBufferSize(new Vector2());
  const width = Math.max(size.x, 1);
  const height = Math.max(size.y, 1);
  const filterBuffer = new WebGLRenderTarget(width, height, { type: HalfFloatType });
  const sceneBuffer = new WebGLRenderTarget(width, height, {
    type: HalfFloatType,
    samples: quality.msaaSamples,
  });
  const composer = new EffectComposer(renderer, filterBuffer);
  composer.renderTarget2.dispose();
  composer.renderTarget2 = sceneBuffer;
  // 緩衝區的大小一律直接給「繪圖緩衝區的像素數」（整數），不讓 composer 自己乘像素比（會乘出小數）。
  composer.setPixelRatio(1);

  // 場景與鏡頭每次 render() 都會換成呼叫端給的；這裡先放空的佔位。
  const renderPass = new RenderPass(new Scene(), new PerspectiveCamera());
  composer.addPass(renderPass);

  let aoPass: SceneAmbientOcclusionPass | undefined;
  if (quality.ambientOcclusion !== null) {
    const ao = quality.ambientOcclusion;
    aoPass = new SceneAmbientOcclusionPass(renderPass.scene, renderPass.camera, size.x, size.y);
    aoPass.blendIntensity = ao.intensity;
    aoPass.updateGtaoMaterial({ radius: ao.radiusM, samples: ao.samples });
    aoPass.updatePdMaterial({ samples: ao.denoiseSamples, radius: POST_CONFIG.aoDenoiseRadiusPx });
    aoPass.pdNoiseTexture.dispose();
    aoPass.pdNoiseTexture = createDenoiseNoiseTexture();
    setUniform(aoPass.pdMaterial, 'tNoise', aoPass.pdNoiseTexture);
    composer.addPass(aoPass);
  }

  // 景深與動態模糊要場景的深度：沿用環境光遮蔽那一遍畫的，沒開環境光遮蔽的級別就沒有這兩項。
  let dofPass: DepthOfFieldPass | undefined;
  if (quality.depthOfField !== null && aoPass !== undefined) {
    dofPass = new DepthOfFieldPass(quality.depthOfField, aoPass.depthTexture);
    composer.addPass(dofPass);
  }

  let motionPass: MotionBlurPass | undefined;
  if (quality.motionBlur !== null && aoPass !== undefined) {
    motionPass = new MotionBlurPass(quality.motionBlur, aoPass.depthTexture);
    composer.addPass(motionPass);
  }

  let bloomPass: UnrealBloomPass | undefined;
  if (quality.bloom !== null) {
    const bloom = quality.bloom;
    bloomPass = new UnrealBloomPass(
      new Vector2(size.x, size.y),
      bloom.strength,
      bloom.radius,
      bloom.threshold,
    );
    bloomPass.materialHighPassFilter.uniforms['maxLuma'] = { value: POST_CONFIG.bloomMaxLuma };
    bloomPass.materialHighPassFilter.fragmentShader = BLOOM_HIGH_PASS_FRAGMENT_SHADER;
    composer.addPass(bloomPass);
  }

  // 鏡頭光暈：太陽與燈頭有沒有被擋住，看環境光遮蔽那一遍的深度。
  let flarePass: LensFlarePass | undefined;
  if (quality.lensFlare !== null && aoPass !== undefined) {
    flarePass = new LensFlarePass(quality.lensFlare, aoPass.depthTexture);
    composer.addPass(flarePass);
  }

  let ready: Promise<void> = Promise.resolve();
  if (quality.smaa) {
    const smaaPass = new SMAAPass();
    composer.addPass(smaaPass);
    ready = whenSmaaTexturesLoad(smaaPass);
  }

  const outputMaterial = createOutputMaterial(quality.lens, flarePass?.texture ?? null);
  composer.addPass(new ShaderPass(outputMaterial));

  /** 環境光遮蔽那一遍的深度現在是哪個場景的（上一幀畫的）；光柱只在同一個場景的下一幀拿來用。 */
  let depthScene: Scene | undefined;

  /** 後製鏈的緩衝區有沒有照畫布的大小設過；第一次一定要設。 */
  let composerSized = false;
  const fit = (camera: PerspectiveCamera): void => {
    const resized = fitRenderer(camera);
    if (resized || !composerSized) {
      // 深度貼圖換了大小，內容作廢。
      depthScene = undefined;
      // 後製鏈的每一張緩衝區（含環境光遮蔽、泛光自己的）都跟上繪圖緩衝區的大小。
      renderer.getDrawingBufferSize(size);
      composer.setSize(size.x, size.y);
      composerSized = true;
    }
    setUniform(outputMaterial, 'aspect', camera.aspect);
  };

  return {
    fit,
    render(scene, camera, lens) {
      fit(camera);
      // 鏡頭每幀都可能換：場景與鏡頭的引用每次重設。
      renderPass.scene = scene;
      renderPass.camera = camera;
      if (aoPass !== undefined) {
        aoPass.scene = scene;
        aoPass.camera = camera;
      }
      dofPass?.setFocus(camera, lens?.focus ?? null);
      const post = scenePostOf(scene);
      if (motionPass !== undefined || flarePass !== undefined) {
        // 鏡頭的世界矩陣要是這一幀的（composer 畫場景時才會更新，這裡先更新一次）。
        camera.updateMatrixWorld();
        motionPass?.setCamera(camera, lens?.motion ?? null);
        // 沒登記天氣的場景（展示台）沒有太陽也沒有路燈：沒有光暈。
        flarePass?.setScene(scene, camera, post?.sunFlare ?? 0, post?.lampFlare ?? 0);
      }
      if (bloomPass !== undefined && quality.bloom !== null) {
        // 泛光的門檻與強度跟著這個場景的天氣：白天受太陽光的白車漆不進泛光，夜裡的燈照常發光。
        const bloom = post === undefined ? quality.bloom : weatherBloom(quality.bloom, post);
        bloomPass.threshold = bloom.threshold;
        bloomPass.strength = bloom.strength;
      }
      // composer 每畫完一個濾鏡就交換兩張緩衝區，交換的次數跟著濾鏡數走；
      // 每幀開頭重設，場景才永遠畫進有多重取樣的那一張。
      composer.readBuffer = sceneBuffer;
      composer.writeBuffer = filterBuffer;
      prepare(scene, camera, sceneBuffer);
      renderer.info.reset();
      // 濕地的倒影（有的話）：先用鏡像鏡頭把場景畫進倒影貼圖，主畫面的地面才取樣得到。
      groundReflectionOf(scene)?.render(renderer, scene, camera);
      // 光柱讀上一幀的場景深度（慢一幀）。只在這一遍讀：上面的倒影與別處的小畫面用的是別的鏡頭。
      const shaftsReadDepth =
        aoPass !== undefined &&
        beginShaftDepth(scene, depthScene === scene ? aoPass.depthTexture : null, size, camera);
      composer.render();
      // 下面補畫的那一遍不算進 draw calls：只有第一幀與剛換大小時才有，不是每幀的成本。
      drawCalls = renderer.info.render.calls;
      if (aoPass !== undefined && shaftsReadDepth && depthScene !== scene) {
        // 還沒有這個場景的深度（第一幀、剛換大小或換場景）：剛畫完的這一遍留下了，馬上用它重畫一遍。
        // 定格與視窗大小改變後的重畫才會跟連續畫面一致，進關的第一幀光柱也不會跳一下。
        beginShaftDepth(scene, aoPass.depthTexture, size, camera);
        composer.readBuffer = sceneBuffer;
        composer.writeBuffer = filterBuffer;
        composer.render();
      }
      endShaftDepth(scene);
      depthScene = aoPass === undefined ? undefined : scene;
    },
    setResolutionScale,
    drawCalls: () => drawCalls,
    ready,
  };
}
