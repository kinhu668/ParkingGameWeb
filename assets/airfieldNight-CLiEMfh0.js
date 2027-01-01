import{An as e,Ot as t,br as n,d as r,nr as i,tr as a,u as o}from"./drawOrder-CpFZ-ONu.js";import{Ci as s,Ti as c,i as l}from"./lotProps-DW9AOL2e.js";var u=(e,t,n)=>new a(e,t,n),d=.2,f=-102.6,p=-538,m={z:-84,half:25},h=-110,g={front:-352,back:-452,west:-88,east:296,floor:15,valley:41,ridge:50},_={west:146,east:194,south:-196,valley:31,ridge:37},v={x:108,z:-478,floor:126,top:149},y=[{x:122,z:-226,headingDeg:90,size:`narrow`,tail:2060158},{x:-8,z:-322,headingDeg:18,size:`narrow`,tail:11818282},{x:218,z:-256,headingDeg:270,size:`wide`,tail:8005440},{x:372,z:-196,headingDeg:245,size:`narrow`,tail:12618276},{x:372,z:-404,headingDeg:290,size:`narrow`,tail:4158288}],b=[{x:-88,z:-150,high:64},{x:134,z:-182,high:80},{x:206,z:-182,high:80},{x:28,z:-344,high:84},{x:318,z:-344,high:84},{x:344,z:-128,high:80}],x=()=>({solid:[],haze:[],glints:[]}),S={paint:0,light:1,ground:2,fuselage:3,windows:4};function C(e,t){let n=e.getAttribute(`position`),r=new Float32Array(n.count*4),i=new a;for(let e=0;e<n.count;e+=1)r.set(t(i.fromBufferAttribute(n,e)),e*4);return e.setAttribute(`surface`,new o(r,4)),e.deleteAttribute(`uv`),e}var w=(e,t=.15,n=0)=>C(e,()=>[S.paint,t,n,0]);function T(e,[t,n,r]){let i=e.getAttribute(`position`).count;return e.setAttribute(`color`,new o(new Float32Array(Array.from({length:i},()=>[t,n,r]).flat()),3)),C(e,()=>[S.light,0,0,0])}var E=e=>C(e,()=>[S.light,0,0,0]);function D([e,n,r,i],a,o,s,c,u){return C(l(new t(n-e,i-r).translate((e+n)/2,(r+i)/2,a),o),({x:t,y:a})=>[S.windows,(t-e)/(n-e)*s,(a-r)/(i-r)*c,u])}var O={glint:0,pane:1,glow:2};function k(e,t,[n,i,s],c){let l=new r,u=new a(...e[1]??[0,0,0]).sub(new a(...e[0]??[0,0,0])).cross(new a(...e[3]??[0,0,0]).sub(new a(...e[0]??[0,0,0]))).normalize();return l.setAttribute(`position`,new o(new Float32Array(e.flat()),3)),l.setAttribute(`normal`,new o(new Float32Array(e.flatMap(()=>u.toArray())),3)),l.setAttribute(`color`,new o(new Float32Array(e.flatMap(()=>[n,i,s])),3)),l.setAttribute(`glint`,new o(new Float32Array(t.flatMap(([e,t])=>[e,t,0,c])),4)),l.setIndex([0,1,2,0,2,3]),l}function A([e,t,n],i,[a,s,c]){let l=[[-1,-1],[1,-1],[1,1],[-1,1]],u=new r;return u.setAttribute(`position`,new o(new Float32Array(l.flatMap(()=>[e,t,n])),3)),u.setAttribute(`normal`,new o(new Float32Array(l.flatMap(()=>[0,0,1])),3)),u.setAttribute(`color`,new o(new Float32Array(l.flatMap(()=>[a,s,c])),3)),u.setAttribute(`glint`,new o(new Float32Array(l.flatMap(([e,t])=>[e,t,i,O.glint])),4)),u.setIndex([0,1,2,0,2,3]),u}function j(e,t,n,i){let s=e[0]?.length??0,c=e.flat(),u=[];for(let n=0;n+1<e.length;n+=1)for(let e=0;e<(t?s:s-1);e+=1){let[t,r]=[n*s+e,n*s+(e+1)%s];u.push(t,r,r+s,t,r+s,t+s)}let d=e.map(e=>e.reduce((e,t)=>e.add(t),new a).divideScalar(s)),f=0;for(let e=0;e<u.length;e+=3){let[t,n,r]=[0,1,2].map(t=>c[u[e+t]??0]??new a),o=n.clone().sub(t).cross(r.clone().sub(t));f+=o.dot(i??t.clone().sub(d[Math.floor((u[e]??0)/s)]??t))}if(f<0)for(let e=0;e<u.length;e+=3)[u[e+1],u[e+2]]=[u[e+2]??0,u[e+1]??0];let p=new r;return p.setAttribute(`position`,new o(new Float32Array(c.flatMap(e=>e.toArray())),3)),p.setAttribute(`uv`,new o(new Float32Array(c.length*2),2)),p.setIndex(u),p.computeVertexNormals(),l(p,n)}var M=(e,t,n,r)=>Array.from({length:r},(i,a)=>{let o=a/r*Math.PI*2;return e.clone().addScaledVector(t,Math.cos(o)).addScaledVector(n,Math.sin(o))}),N=(e,t,n)=>e===`low`?t:n,P={narrow:{long:123,radius:6.5,half:58},wide:{long:196,radius:9.6,half:97}},F=c,I=(e,t)=>`${e}[ ${t.length} ]( ${t.join(`, `)} )`,L=({x:e,z:t,headingDeg:n})=>{let r=n*Math.PI/180;return`vec4( ${F(e)}, ${F(t)}, ${F(Math.sin(r))}, ${F(-Math.cos(r))} )`},R=({size:e})=>`vec3( ${F(P[e].long)}, ${F(P[e].radius)}, ${F(P[e].half)} )`,z=`
// 每隔 pitch 一道半寬 thin 的線；像素比間距大就是平均的深淺。
float bars( float x, float pitch, float thin, float wide ) {
  float line = cover( mod( x + 0.5 * pitch, pitch ) - 0.5 * pitch, - thin, thin, min( wide, pitch ) );
  return mix( line, 2.0 * thin / pitch, smoothstep( 0.5, 1.0, wide / pitch ) );
}
`,B=`
attribute vec4 surface;
varying vec3 vAt;
varying vec3 vToEye;
varying vec3 vOut;
varying vec3 vPaint;
varying vec4 vSurface;
void main() {
  // 一律用機場自己的座標（英尺）：這一組只有平移。
  vec4 world = modelMatrix * vec4( position, 1.0 );
  vAt = position * ${F(n(1))};
  vToEye = ( cameraPosition - world.xyz ) * ${F(n(1))};
  vOut = normal;
  vPaint = color;
  vSurface = surface;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`,V=e=>`
uniform float power;
const vec3 MASTS[ ${b.length} ] = vec3${I(``,b.map(({x:e,z:t,high:n})=>`vec3( ${F(e)}, ${F(n)}, ${F(t)} )`))};
const vec4 STAND_AT[ ${y.length} ] = vec4${I(``,y.map(L))};
const vec3 STAND_SIZE[ ${y.length} ] = vec3${I(``,y.map(R))};
const vec3 FLOOD = vec3( 1.0, 0.89, 0.70 );
const vec3 HALL = vec3( 1.0, 0.76, 0.47 );
varying vec3 vAt;
varying vec3 vToEye;
varying vec3 vOut;
varying vec3 vPaint;
varying vec4 vSurface;
${s}${z}

// 停機位的座標：離機鼻多遠（往機尾）、離機身的中線多遠。
vec2 inStand( vec2 at, int stand ) {
  vec2 off = at - STAND_AT[ stand ].xy;
  vec2 ahead = STAND_AT[ stand ].zw;
  return vec2( - dot( off, ahead ), dot( off, vec2( - ahead.y, ahead.x ) ) );
}

// 飛機擋掉的光：機身底下最暗，翅膀是一片後掠的影子。燈在北邊高處，影子往南偏一點。
float underJets( vec2 at ) {
  float open = 1.0;
  for ( int stand = 0; stand < ${y.length}; stand ++ ) {
    vec2 p = inStand( at - vec2( 0.0, 5.0 ), stand );
    vec3 size = STAND_SIZE[ stand ];
    vec2 off = vec2( max( 0.04 * size.x - p.x, p.x - 0.80 * size.x ), abs( p.y ) - 0.8 * size.y );
    float body = length( max( off, 0.0 ) ) + min( max( off.x, off.y ), 0.0 );
    body = max( body, 0.0 ) / ( 0.9 * size.y );
    open *= 1.0 - 0.72 * exp( - body * body );
    float out_ = abs( p.y ) / size.z;
    float lead = size.x * ( 0.33 + 0.24 * out_ );
    float chord = size.x * mix( 0.19, 0.045, out_ );
    float wing = smoothstep( - 5.0, 3.0, p.x - lead ) * smoothstep( - 4.0, 5.0, lead + chord - p.x ) * smoothstep( 1.04, 0.9, out_ );
    open *= 1.0 - 0.5 * wing;
  }
  return open;
}

// 機場的地面：顏色，gloss 是磨得多亮。
vec3 field( vec2 at, vec2 wide, out float gloss ) {
  float north = - at.y;
  float blotch = noise( at * 0.035 + 7.0 );
  float grain = noise( at * 0.9 );
  float close = 1.0 - smoothstep( 0.4, 1.6, max( wide.x, wide.y ) );
  // 草：割過的，一條深一條淺，乾的地方發黃。
  float mown = 0.5 + 0.5 * sin( north * 0.42 ) * ( 1.0 - smoothstep( 3.0, 9.0, wide.y ) );
  vec3 color = mix( vec3( 0.050, 0.062, 0.026 ), vec3( 0.105, 0.092, 0.046 ), 0.65 * blotch + 0.35 * noise( at * 0.17 ) );
  color *= ( 0.86 + 0.2 * mown ) * ( 1.0 + 0.55 * close * ( grain - 0.5 ) );
  gloss = 0.0;

  // 巡邏道：柏油，兩旁是碎石。
  float ragged = 1.4 * ( noise( at * 0.33 ) - 0.5 );
  color = mix( color, vec3( 0.110, 0.102, 0.088 ) * ( 0.8 + 0.4 * grain ), cover( north + ragged, 10.0, 29.0, wide.y ) );
  float road = cover( north, 12.0, 27.0, wide.y );
  color = mix( color, vec3( 0.050 ) * ( 0.85 + 0.35 * noise( at * vec2( 0.05, 0.4 ) ) ), road );

  // 滑行道：柏油路肩、水泥道面、兩道黃的邊線、鑲黑邊的中線。
  float off = north - ${F(-m.z)};
  color = mix( color, vec3( 0.055 ) * ( 0.9 + 0.3 * blotch ), cover( off + 0.5 * ragged, ${F(-m.half-10)}, ${F(m.half+10)}, wide.y ) );
  float apron = cover( north, ${F(-h)}, 1e4, wide.y );
  float slabs = max( cover( off, ${F(-m.half-1.5)}, ${F(m.half+1.5)}, wide.y ), apron );
  if ( slabs > 0.0 ) {
    vec2 slab = at / 25.0;
    float tone = 0.86 + 0.20 * hash( floor( slab ) + 3.0 ) + 0.22 * ( blotch - 0.5 );
    float joint = max( bars( at.x, 25.0, 0.10, wide.x ), bars( at.y, 25.0, 0.10, wide.y ) );
    vec3 concrete = vec3( 0.205, 0.198, 0.182 ) * tone * ( 1.0 - 0.55 * joint ) * ( 1.0 + 0.16 * close * ( grain - 0.5 ) );
    // 輪子天天壓的地方比較黑。
    float wheel = ( abs( off ) - 11.0 ) / 5.0;
    concrete *= 1.0 - 0.28 * exp( - wheel * wheel );
    float wear = 0.0;
    float yellow = 0.0;
    float red = 0.0;
    for ( int stand = 0; stand < ${y.length}; stand ++ ) {
      vec2 p = inStand( at, stand );
      vec3 size = STAND_SIZE[ stand ];
      float away = min( abs( p.x - 0.14 * size.x ), 0.6 * abs( p.x - 0.47 * size.x ) );
      wear = max( wear, 0.42 * exp( - ( away * away + p.y * p.y * 0.35 ) / 160.0 ) * ( 0.5 + noise( at * 0.21 ) ) );
      // 引導線從滑行道一直畫到機鼻；四周一圈紅線，車子不能進去。
      float blur = max( wide.x, wide.y );
      yellow = max( yellow, cover( p.y, - 0.4, 0.4, blur ) * step( - 4.0, p.x ) * apron );
      vec2 edge = vec2( abs( p.x - 0.5 * size.x ) - 0.5 * size.x - 9.0, abs( p.y ) - size.z - 7.0 );
      red = max( red, cover( max( edge.x, edge.y ), - 0.35, 0.35, blur ) );
    }
    concrete *= 1.0 - wear;
    float line = cover( off, - 0.4, 0.4, wide.y );
    float border = cover( off, - 1.1, 1.1, wide.y );
    float edges = cover( abs( off ), ${F(m.half-2)}, ${F(m.half-1.5)}, wide.y ) + cover( abs( off ), ${F(m.half-1)}, ${F(m.half-.5)}, wide.y );
    concrete = mix( concrete, vec3( 0.02 ), border );
    concrete = mix( concrete, vec3( 0.42, 0.28, 0.03 ), min( line + edges + yellow, 1.0 ) * ( 0.75 + 0.25 * blotch ) );
    concrete = mix( concrete, vec3( 0.34, 0.05, 0.035 ), red * apron * 0.8 );
    // 航廈前面的車道：白的邊線與虛線。
    float drive = at.y - ${F(g.front)};
    float inFront = step( ${F(g.west)}, at.x ) * step( at.x, ${F(g.east)} );
    float white = cover( drive, 11.0, 11.6, wide.y ) + cover( drive, 35.0, 35.6, wide.y ) + cover( drive, 23.0, 23.4, wide.y ) * step( 0.5, fract( at.x / 20.0 ) );
    concrete = mix( concrete, vec3( 0.46 ), min( white, 1.0 ) * inFront * 0.8 );
    color = mix( color, concrete, slabs );
    gloss = mix( gloss, 0.34 + 0.2 * blotch, slabs );
  }
  return color;
}

// 機身：白的，肚子是灰的，機尾跟著尾翼的顏色；窗、門、駕駛艙的玻璃。發亮的加在 glow。
vec3 jet( vec3 tail, vec2 p, float code, inout vec3 glow, inout float gloss ) {
  float long_ = floor( code );
  float seed = floor( fract( code ) * 100.0 + 0.5 );
  float radius = long_ < 150.0 ? ${F(P.narrow.radius)} : ${F(P.wide.radius)};
  float scale = radius / 6.5;
  vec2 wide = max( fwidth( p ), vec2( 1e-3 ) );
  vec3 color = mix( vec3( 0.78, 0.78, 0.76 ), vec3( 0.34, 0.36, 0.39 ), smoothstep( - 0.34, - 0.50, p.y / radius ) );
  color *= 0.93 + 0.07 * noise( p * vec2( 0.25, 1.1 ) + seed );
  // 一節一節的接縫。
  color *= 1.0 - 0.10 * bars( p.x, 17.5, 0.08, wide.x );
  float back = p.x - ( 0.815 * long_ - 1.15 * p.y );
  color = mix( color, tail, cover( back, 0.0, 1e4, wide.x + wide.y ) );
  // 門：四個角圓圓的外框。
  float door = 0.0;
  float doorway = 0.0;
  for ( int index = 0; index < 3; index ++ ) {
    float at = index == 0 ? 0.135 * long_ : index == 1 ? 0.43 * long_ : 0.775 * long_;
    vec2 half_ = index == 1 ? vec2( 1.0, 1.7 ) : vec2( 1.45, 3.1 );
    vec2 off = abs( p - vec2( at, index == 1 ? 1.5 * scale : 1.3 * scale ) ) - half_ + 0.4;
    float ring = length( max( off, 0.0 ) ) + min( max( off.x, off.y ), 0.0 ) - 0.4;
    float blur = max( wide.x, wide.y );
    door = max( door, cover( ring, - 0.12, 0.12, blur ) );
    doorway = max( doorway, cover( ring, - 9.0, 0.5, blur ) );
  }
  color *= 1.0 - 0.62 * door;
  // 客艙的窗：一扇一扇，有的拉下了遮陽板。
  float pitch = 1.74;
  float cell = floor( p.x / pitch );
  float pane = mix( cover( p.x - ( cell + 0.5 ) * pitch, - 0.44, 0.44, wide.x ), 0.5, smoothstep( 0.45, 0.95, wide.x / pitch ) );
  float row = cover( p.y, 0.95 * scale, 0.95 * scale + 1.25, wide.y ) * step( 0.165 * long_, p.x ) * step( p.x, 0.765 * long_ ) * ( 1.0 - doorway );
  float shade = step( hash( vec2( cell, seed ) ), 0.22 );
  float lit = mix( ( 0.62 + 0.5 * hash( vec2( cell, seed + 5.0 ) ) ) * ( 1.0 - 0.86 * shade ), 0.7, smoothstep( 0.45, 0.95, wide.x / pitch ) );
  color = mix( color, vec3( 0.03 ), pane * row );
  glow += vec3( 1.0, 0.80, 0.52 ) * 1.15 * lit * pane * row;
  // 駕駛艙：一排斜切的暗玻璃，裡面一點儀表的光。
  vec2 q = vec2( p.x, p.y ) / scale;
  float nose = cover( q.x - 0.55 * q.y, 3.4, 9.6, wide.x / scale ) * cover( q.y - 0.10 * q.x, 1.15, 3.2, wide.y / scale );
  float frame = max( cover( q.x - 0.2 * q.y, 6.2, 6.5, wide.x / scale ), cover( q.x, 8.7, 9.0, wide.x / scale ) );
  color = mix( color, vec3( 0.012, 0.014, 0.018 ), nose * ( 1.0 - frame ) );
  glow += vec3( 0.10, 0.085, 0.05 ) * nose * ( 1.0 - frame );
  gloss = mix( gloss, 1.0, nose );
  return color;
}

// 旅館的窗：一格一間，窗簾、床頭燈，或是暗的。
vec3 rooms( vec2 p, float seed, vec3 wall, inout vec3 glow, inout float gloss ) {
  vec2 wide = max( fwidth( p ), vec2( 1e-4 ) );
  vec2 cell = floor( p );
  vec2 q = p - cell;
  float hole = cover( q.x, 0.16, 0.84, wide.x ) * cover( q.y, 0.24, 0.82, wide.y );
  float mull = cover( q.x, 0.60, 0.62, wide.x );
  vec3 dice = vec3( hash( cell + seed ), hash( cell + seed + 31.7 ), hash( cell + seed + 57.1 ) );
  float on = step( dice.x, 0.46 );
  float cloth = step( dice.z, 0.55 ) * step( q.x, 0.36 + 0.3 * dice.y ) + step( 0.8, dice.z ) * step( 0.5, q.y );
  vec3 tint = dice.y < 0.7 ? vec3( 1.0, 0.68, 0.38 ) : dice.y < 0.9 ? vec3( 1.0, 0.84, 0.62 ) : vec3( 0.42, 0.56, 0.85 );
  float level = ( 0.10 + 0.42 * dice.z * dice.z ) * mix( 1.0, 0.55, min( cloth, 1.0 ) ) * ( 0.65 + 0.6 * q.y );
  glow += tint * on * level * hole * ( 1.0 - mull );
  gloss = mix( gloss, 0.8, hole * ( 1.0 - on ) );
  return mix( wall, vec3( 0.018, 0.02, 0.026 ), hole );
}

void main() {
  vec3 n = normalize( vOut );
  float reach = length( vToEye );
  vec3 eye = vToEye / reach;
  vec3 color = vPaint;
  vec3 glow = vec3( 0.0 );
  float gloss = vSurface.y;
  float open = 1.0;
  float kind = floor( vSurface.x + 0.5 );
  if ( kind == ${F(S.light)} ) {
    color = vPaint * power;
  } else if ( kind == ${F(S.ground)} ) {
    color = field( vAt.xz, max( fwidth( vAt.xz ), vec2( 1e-3 ) ), gloss );
    open = underJets( vAt.xz );
  } else if ( kind == ${F(S.fuselage)} ) {
    gloss = 0.72;
    color = jet( vPaint, vSurface.yz, vSurface.w, glow, gloss );
    glow *= power;
  } else if ( kind == ${F(S.windows)} ) {
    gloss = 0.1;
    color = rooms( vSurface.yz, vSurface.w, vPaint, glow, gloss );
    glow *= power;
  } else {
    glow = vPaint * vSurface.z * power;
  }

  if ( kind != ${F(S.light)} ) {
    // 夜空、月亮，還有從亮的停機坪反射上來、照在肚子與機翼底下的光。
    vec3 light = vec3( 0.022, 0.032, 0.060 ) * ( 0.7 + 0.3 * n.y ) + vec3( 0.045, 0.060, 0.105 ) * max( dot( n, vec3( ${F(e.x)}, ${F(e.y)}, ${F(e.z)} ) ), 0.0 );
    vec3 shine = vec3( 0.0 );
    float sharp = mix( 0.42, 0.10, gloss );
    float facing = max( dot( n, eye ), 0.05 );
    float fresnel = 0.04 + 0.96 * pow( max( 1.0 - facing, 0.0 ), 5.0 );
    for ( int mast = 0; mast < ${b.length}; mast ++ ) {
      vec3 way = MASTS[ mast ] - vAt;
      float far = dot( way, way );
      way *= inversesqrt( far );
      // 一圈燈頭：大部分往外照整片停機坪，幾顆直直往下，柱子底下一塊特別亮的。
      float beam = power * ( 3900.0 * smoothstep( 0.02, 0.62, way.y ) / ( far + 500.0 ) + 0.85 * smoothstep( 0.80, 0.97, way.y ) );
      light += FLOOD * beam * max( dot( n, way ), 0.0 );
      vec3 between = normalize( way + eye );
      float up = max( dot( n, between ), 1e-3 );
      float lean = ( 1.0 - up * up ) / ( up * up );
      shine += FLOOD * beam * exp( - lean / ( sharp * sharp ) ) / ( up * up * up * up );
    }
    // 航廈與登機廊的玻璃牆：一長面暖色的光，越遠越淡。
    float south = vAt.z - ${F(g.front)};
    float along = smoothstep( ${F(g.west-45)}, ${F(g.west+25)}, vAt.x ) * smoothstep( ${F(g.east+45)}, ${F(g.east-25)}, vAt.x );
    float spread = sqrt( south * south + 900.0 );
    light += HALL * power * 0.62 * along * step( 0.0, south ) * ( max( n.y, 0.0 ) * ( 1.0 - south / spread ) + max( - n.z, 0.0 ) * 30.0 / spread );
    float beside = max( ${F(_.west)} - vAt.x, vAt.x - ${F(_.east)} );
    float reachOut = sqrt( beside * beside + 400.0 );
    float down = smoothstep( ${F(_.south+40)}, ${F(_.south-20)}, vAt.z ) * smoothstep( ${F(g.front-10)}, ${F(g.front+20)}, vAt.z );
    light += HALL * power * 0.4 * down * step( 0.0, beside ) * ( max( n.y, 0.0 ) * ( 1.0 - beside / reachOut ) + max( vAt.x < 170.0 ? n.x : - n.x, 0.0 ) * 20.0 / reachOut );
    float paved = smoothstep( ${F(h+12)}, ${F(h-30)}, vAt.z );
    light += power * paved * vec3( 0.105, 0.092, 0.068 ) * max( 0.35 - n.y, 0.0 );
    color = color * light * open + glow + shine * open * gloss * mix( 0.03, 0.055, gloss ) / ( sharp * sharp * 3.14 ) * fresnel * 0.9;
    // 光滑的漆映著夜空與亮的地面。
    vec3 mirror = reflect( - eye, n );
    vec3 around = mix( power * paved * vec3( 0.045, 0.039, 0.030 ), vec3( 0.010, 0.022, 0.050 ), smoothstep( - 0.12, 0.10, mirror.y ) );
    color += around * fresnel * smoothstep( 0.4, 0.8, gloss );
  }

  // 霾：遠的東西融進夜色。
  color = mix( color, vec3( 0.0085, 0.0145, 0.030 ), 1.0 - exp( - reach / 2100.0 ) );
  gl_FragColor = vec4( color, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;function H(t,n){return new e({name:`AirfieldNightShader`,uniforms:{power:{value:t?1:.05}},vertexShader:B,fragmentShader:V(n),vertexColors:!0})}var U=`
uniform vec4 viewport;
attribute vec4 glint;
varying vec2 vSpot;
varying vec3 vShine;
varying float vKind;
varying float vReach;
void main() {
  vec4 at = modelViewMatrix * vec4( position, 1.0 );
  vSpot = glint.xy;
  vShine = color;
  vKind = glint.w;
  vReach = length( at.xyz ) * ${F(n(1))};
  if ( glint.w < 0.5 ) {
    // 一個像素在那麼遠的地方有多大：燈至少撐到一個多像素，撐大的時候淡一點。
    float pixel = - 2.0 * at.z / ( projectionMatrix[ 1 ][ 1 ] * viewport.w );
    float size = glint.z / ${F(n(1))};
    float seen = max( size, 1.15 * pixel );
    vShine *= pow( size / seen, 0.7 );
    // 往鏡頭拉近一點：光暈才不會被燈罩切掉一半。
    at.xyz *= 1.0 - min( 1.5 / length( at.xyz ), 0.2 );
    at.xy += glint.xy * seen * ${F(7)};
  }
  gl_Position = projectionMatrix * at;
}
`,W=`
uniform float power;
varying vec2 vSpot;
varying vec3 vShine;
varying float vKind;
varying float vReach;
${s}${z}
// 送上畫面的顏色：low、medium 直接畫到畫面上，要自己調色；high、ultra 之後才調，這裡原樣送出。
vec3 shown( vec3 light ) {
  #ifdef TONE_MAPPING
    light = toneMapping( light );
  #endif
  return linearToOutputTexel( vec4( light, 1.0 ) ).rgb;
}
void main() {
  vec4 color;
  if ( vKind < ${F(O.glint+.5)} ) {
    float r = dot( vSpot, vSpot );
    float away = r * ${F(49)};
    float edge = max( 1.0 - r, 0.0 );
    color = vec4( vShine * power * ( exp( - away ) + 0.05 / ( 0.7 + away ) ) * edge * edge * exp( - vReach / 2600.0 ), 0.0 );
  } else if ( vKind < ${F(O.pane+.5)} ) {
    vec2 wide = max( fwidth( vSpot ), vec2( 1e-3 ) );
    float frame = max( bars( vSpot.x, 5.5, 0.14, wide.x ), bars( vSpot.y, 8.6, 0.16, wide.y ) );
    color = vec4( mix( vec3( 0.0015, 0.003, 0.006 ), vec3( 0.018, 0.017, 0.016 ), frame ), mix( 0.06, 1.0, frame ) );
  } else {
    vec2 fade = max( 1.0 - vSpot * vSpot, 0.0 );
    color = vec4( vShine * power * fade.x * fade.x * fade.y * fade.y, 0.0 );
    #ifdef TONE_MAPPING
      // 幾片疊在一起、各自調色再相加，會比一起調色亮很多。
      color.rgb *= 0.5;
    #endif
  }
  // 只送「夜色透過來、再加上它」多出來的部分：調過色的黑不是黑，直接加會看得到一塊一塊的方框。
  const vec3 NIGHT = vec3( 0.010, 0.018, 0.036 );
  float through = 1.0 - color.a;
  gl_FragColor = vec4( shown( color.rgb + through * NIGHT ) - through * shown( NIGHT ), color.a );
}
`;function G(t){let n={value:new i},r=new e({name:`AirfieldVeilShader`,uniforms:{power:{value:t?1:.05},viewport:n},vertexShader:U,fragmentShader:W,vertexColors:!0,transparent:!0,depthWrite:!1,blending:5,blendSrc:201,blendDst:205});return r.onBeforeRender=e=>{e.getCurrentViewport(n.value)},r}export{T as C,D as E,w as S,k as T,N as _,b as a,E as b,y as c,g as d,v as f,x as g,f as h,d as i,S as l,O as m,H as n,p as o,u as p,G as r,_ as s,P as t,m as u,A as v,C as w,j as x,M as y};