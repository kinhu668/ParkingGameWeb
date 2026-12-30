// 4-3 山壁的材質：一層一層的砂岩、雨水沖出來的直溝、裂縫，與長草的土。凹凸與深淺都在著色器裡算，
// 岩層照著世界的高度走，所以轉角與沖蝕溝兩邊的岩層接得起來。
import { DoubleSide, MeshStandardMaterial } from 'three';
import { glslFloat, replaceOnce } from '../materials/shaderPatch';
import type { VehicleDetail } from '../render/quality';
import { FEET } from './beachSand';
import { rockTexture, sandTexture } from './beachTextures';

/** 頂點顏色是底色；貼圖座標是沿著腳線走了多遠、順著坡面往上多遠（英尺）；bare 是多像岩石（0 是土，1 是裸露的砂岩）與太陽照得到多少。 */
export function createBluffMaterial(detail: VehicleDetail): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.97, vertexColors: true, shadowSide: DoubleSide });
  const declared = 'varying vec3 vBluff;\nvarying vec2 vFace;\nvarying vec2 vBare;\nvoid main() {';
  material.onBeforeCompile = (shader) => {
    shader.uniforms['rockMap'] = { value: rockTexture(detail) };
    shader.uniforms['soilMap'] = { value: sandTexture(detail) };
    shader.vertexShader = replaceOnce(replaceOnce(shader.vertexShader, 'void main() {', `attribute vec2 bare;\n${declared}`), '#include <project_vertex>', VERTEX);
    shader.fragmentShader = replaceOnce(replaceOnce(shader.fragmentShader, 'void main() {', `uniform sampler2D rockMap;\nuniform sampler2D soilMap;\n${declared}`), '#include <normal_fragment_maps>', FRAGMENT);
    shader.fragmentShader = replaceOnce(shader.fragmentShader, '#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= vBare.y;\nreflectedLight.directSpecular *= vBare.y;');
  };
  material.customProgramCacheKey = () => 'beachBluff';
  return material;
}

const VERTEX = /* glsl */ `
#include <project_vertex>
vBluff = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz * ${FEET};
vFace = uv;
vBare = bare;
`;

/** 岩層往東微微傾斜（每英尺），還有起伏。 */
const DIP = glslFloat(0.014);

const FRAGMENT = /* glsl */ `
#include <normal_fragment_maps>
{
	float rock = vBare.x;
	float warp = texture2D( rockMap, vec2( vFace.x / 260.0, vBluff.y / 150.0 ) ).a - 0.5;
	float bed = vBluff.y + 3.4 * warp + ${DIP} * vBluff.x;
	// 岩層：貼圖沿著高度讀，橫的方向拉得很長；厚的一層、薄的一層。
	vec4 thick = texture2D( rockMap, vec2( bed / 37.0, vFace.x / 1500.0 ) );
	vec4 thin = texture2D( rockMap, vec2( bed / 11.0 + 0.37, vFace.x / 420.0 ) );
	// 雨水的直溝：反過來，高度的方向拉長。
	vec4 rill = texture2D( rockMap, vec2( vFace.x / 21.0, vFace.y / 170.0 + 0.2 ) );
	vec4 grain = texture2D( rockMap, vec2( vFace.x + 0.4 * vFace.y, vFace.y ) / 23.0 );
	vec4 soil = texture2D( soilMap, vFace / 26.0 );
	vec4 patches = texture2D( rockMap, vBluff.xz / 83.0 + 0.4 );

	float face = 1.0 + 0.95 * ( thick.b - 0.5 ) + 0.7 * ( thin.b - 0.5 ) + 0.55 * ( rill.b - 0.5 ) + 0.9 * ( grain.b - 0.5 );
	float dirt = 1.0 + 0.8 * ( soil.b - 0.5 ) + 0.5 * ( soil.a - 0.5 ) + 0.5 * ( patches.a - 0.5 );
	diffuseColor.rgb *= mix( dirt, face, rock );
	// 有的岩層偏白、有的偏鏽黃；土的顏色一塊偏綠、一塊偏乾。
	diffuseColor.rgb *= mix( mix( vec3( 1.1, 0.99, 0.86 ), vec3( 0.93, 1.03, 1.0 ), patches.a ), mix( vec3( 1.12, 0.97, 0.8 ), vec3( 0.95, 1.02, 1.12 ), smoothstep( 0.3, 0.7, thick.a ) ), rock );

	// 凹凸：side 沿著山壁往旁邊，rise 沿著山壁往上。
	vec3 up = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz;
	vec3 side = normalize( cross( up, normal ) + 1e-4 );
	vec3 rise = cross( normal, side );
	vec2 carved = 1.0 * ( grain.rg - 0.5 ) + vec2( 0.8 * ( rill.r - 0.5 ), 0.9 * ( thick.r - 0.5 ) + 0.7 * ( thin.r - 0.5 ) );
	vec2 lumps = 0.9 * ( soil.rg - 0.5 );
	normal = normalize( normal - rock * ( carved.x * side + carved.y * rise ) - ( 1.0 - rock ) * ( viewMatrix * vec4( lumps.x, 0.0, lumps.y, 0.0 ) ).xyz );
}
`;
