import{Kn as e,jn as t,nr as n,u as r,yr as i}from"./drawOrder-BRJv_vWI.js";import{Ba as a,Fa as o,ji as s,ki as c}from"./lotProps-C-gn3HEv.js";import{i as l}from"./three.module-CkJSQod9.js";var u={paint:0,light:1,rooms:2,boxes:3,trees:4,water:5,road:6},d={office:0,balcony:1,gallery:2,hotel:3,depot:4},f=[[3.2,3.9],[6.2,2.95],[6.2,2.95],[3.6,3.2],[9.6,6.3]],p=[12.35,2.62],m={half:3.9,lamp:5,high:9},h={at:[150,-330],along:[.9954,.0958],from:-360,to:132,tower:72,lamps:9.2};function g(e,t,n=[0,0,0,1],i=0,a=0){let o=e.getAttribute(`position`),s=Array.from({length:o.count},(e,t)=>o.getY(t));return e.setAttribute(`surface`,new r(new Float32Array(s.flatMap(()=>[t,i,a])),3)),e.setAttribute(`uplight`,new r(new Float32Array(s.flatMap(e=>typeof n==`function`?n(e):n)),4))}var _=`
float nightHaze( float away, float high ) {
  return 1.0 - exp( - pow( away / ( 1.25 * fogFar ), 1.5 ) * mix( 0.55, 1.15, exp( - max( high, 0.0 ) / 30.0 ) ) );
}
`,v=`
attribute vec3 surface;
attribute vec4 uplight;
varying vec3 vAt;
varying vec2 vFace;
varying vec3 vOut;
varying vec3 vPaint;
varying vec4 vUplight;
flat varying vec3 vSurface;
void main() {
  vec4 world = modelMatrix * vec4( position, 1.0 );
  vAt = world.xyz;
  vFace = uv;
  vOut = normal;
  vPaint = color;
  vUplight = uplight;
  vSurface = surface;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`,y=f.map(([e,t])=>`vec2( ${s(e)}, ${s(t)} )`).join(`, `),b=`
uniform vec3 fogColor;
uniform float fogFar;
uniform float power;
varying vec3 vAt;
varying vec2 vFace;
varying vec3 vOut;
varying vec3 vPaint;
varying vec4 vUplight;
flat varying vec3 vSurface;
const vec2 SIZES[ ${f.length} ] = vec2[ ${f.length} ]( ${y} );
${c}
${_}

// 一格一間：窗多亮；沒亮的窗是黑的玻璃。
vec3 rooms( inout vec3 wall, vec2 at, vec2 wide, int style, float seed ) {
  vec2 size = SIZES[ style ];
  vec2 cell = floor( at / size );
  vec2 p = at - cell * size;
  float pick = hash( cell + seed );
  float tone = hash( cell * 1.7 + seed + 40.0 );
  float dim = 0.3 + 0.7 * hash( cell.yx + seed + 9.0 );
  vec3 lamp = tone < 0.55 ? vec3( 1.0, 0.68, 0.38 ) : tone < 0.85 ? vec3( 1.0, 0.86, 0.64 ) : vec3( 0.78, 0.92, 1.0 );
  wall *= 0.86 + 0.28 * noise( at * vec2( 0.35, 0.09 ) + seed );
  const vec3 DARK = vec3( 0.012, 0.016, 0.022 );
  if ( style == ${d.office} ) {
    // 還有人的那幾層一整排是亮的，其餘零零星星；天花板的燈管在上半截。
    float hole = cover( p.x, 0.14, size.x - 0.14, wide.x ) * cover( p.y, 1.0, 3.2, wide.y );
    float busy = step( hash( vec2( cell.y, seed ) ), 0.24 );
    float on = max( busy * step( pick, 0.88 ), step( pick, 0.07 ) );
    wall = mix( wall, DARK, hole );
    // 有的拉下一半的百葉；中間一根窗框。
    float blind = mix( 1.0, 0.5, step( tone, 0.45 ) * cover( p.y, 3.2 - 2.2 * dim * dim, 3.2, wide.y ) );
    float tubes = 0.55 + 0.6 * smoothstep( 1.3, 3.0, p.y ) + 0.9 * cover( p.y, 2.72, 2.92, wide.y );
    vec3 white = mix( vec3( 0.80, 0.95, 1.0 ), vec3( 1.0, 0.92, 0.74 ), step( 0.62, hash( vec2( cell.y, seed + 3.0 ) ) ) );
    return white * hole * on * ( 0.2 + 0.24 * dim ) * tubes * blind * ( 1.0 - 0.7 * cover( p.x, 1.55, 1.65, wide.x ) );
  }
  if ( style == ${d.balcony} ) {
    // 陽台的欄板擋掉下半截，上面是落地窗，旁邊一扇小窗；每一戶之間有隔板。
    float rail = cover( p.y, 0.0, 1.15, wide.y );
    float open = cover( p.y, 1.15, 2.5, wide.y );
    float big = cover( p.x, 0.5, 3.5, wide.x ) * ( 1.0 - 0.7 * cover( p.x, 1.94, 2.06, wide.x ) );
    float small = cover( p.x, 4.3, 5.5, wide.x );
    float party = cover( p.x, -0.1, 0.12, wide.x ) + cover( p.x, size.x - 0.1, size.x + 0.1, wide.x );
    wall *= mix( 0.62, 1.15, rail ) * ( 1.0 + 0.5 * party * open );
    float on = step( pick, 0.42 );
    float next = step( hash( cell + seed + 77.0 ), 0.3 );
    wall = mix( wall, DARK, open * max( big, small ) );
    // 陽台的天花板也被自己的窗照亮一點。
    return lamp * dim * open * ( 0.62 * big * on + 0.5 * small * next + 0.07 * on );
  }
  if ( style == ${d.gallery} ) {
    // 外走廊：每一層每一戶門口一盞一樣的燈，整晚都亮；牆上一圈光，門是深的。
    float rail = cover( p.y, 0.0, 1.2, wide.y );
    float open = cover( p.y, 1.2, 2.72, wide.y );
    vec2 off = p - vec2( 3.1, 2.5 );
    float glow = exp( - 0.42 * off.x * off.x - 1.1 * off.y * off.y );
    float door = cover( p.x, 1.0, 1.9, wide.x ) + cover( p.x, 4.4, 5.3, wide.x );
    float bulb = cover( p.x, 2.85, 3.35, wide.x ) * cover( p.y, 2.42, 2.62, wide.y );
    vec3 shine = fract( seed * 0.37 ) > 0.4 ? vec3( 1.0, 0.92, 0.76 ) : vec3( 0.80, 0.96, 1.0 );
    // 每五戶一座樓梯與電梯：一整片牆，每一層的平台一扇直的窗。
    if ( mod( cell.x + floor( seed ), 5.0 ) < 0.5 ) {
      return shine * 0.55 * cover( p.x, 2.4, 3.7, wide.x ) * cover( p.y, 0.5, 2.3, wide.y );
    }
    // 壞掉的、關掉的燈。
    glow *= step( 0.08, pick );
    bulb *= step( 0.08, pick );
    wall *= mix( 0.5, 1.2, rail );
    return shine * ( open * ( glow * ( 0.3 - 0.2 * door ) + 0.045 + 1.5 * bulb ) + 0.02 * rail );
  }
  if ( style == ${d.depot} ) {
    // 貨車開得上來的每一層：護欄、裡面的白燈、一根一根的柱子，有的碼頭停著貨車。
    float rail = cover( p.y, 0.0, 1.5, wide.y );
    float open = cover( p.y, 1.5, 5.2, wide.y );
    float post = cover( abs( p.x - 0.5 * size.x ), 0.5 * size.x - 0.45, 0.5 * size.x, wide.x );
    float truck = cover( p.x, 1.6, 4.1, wide.x ) * cover( p.y, 1.5, 4.3, wide.y ) * step( tone, 0.45 );
    truck += cover( p.x, 5.4, 7.9, wide.x ) * cover( p.y, 1.5, 4.2, wide.y ) * step( dim, 0.6 );
    float tubes = cover( p.y, 4.75, 4.95, wide.y ) * cover( abs( p.x - 0.5 * size.x ), 0.0, 2.6, wide.x );
    wall *= mix( 0.45, 1.25, rail );
    return vec3( 0.95, 0.97, 0.9 ) * open * step( pick, 0.8 ) * ( 1.0 - post ) * ( 0.13 * ( 1.0 - 0.75 * min( truck, 1.0 ) ) + 0.9 * tubes );
  }
  float hole = cover( p.x, 0.75, 2.85, wide.x ) * cover( p.y, 0.95, 2.45, wide.y );
  // 窗簾拉了一半。
  float drawn = 1.0 - 0.75 * cover( p.x, 0.75, 0.75 + 2.1 * hash( cell + seed + 5.0 ), wide.x ) * step( tone, 0.6 );
  wall = mix( wall, DARK, hole );
  return lamp * hole * step( pick, 0.4 ) * dim * drawn * 0.62;
}

// 一格一個貨櫃，中間是黑的縫；看到櫃門的那一邊，最上面一層有的已經吊走了。
vec3 boxes( vec2 at, vec2 wide, float tiers, float seed ) {
  vec2 size = vec2( ${p.map(s).join(`, `)} );
  vec2 cell = floor( at / size );
  vec2 p = at - cell * size;
  float pick = hash( cell + seed ) * 9.0;
  if ( tiers < 0.0 && cell.y > - tiers - 1.5 && hash( vec2( cell.x, seed + 5.0 ) ) < 0.4 ) discard;
  vec3 color = pick < 1.9 ? vec3( 0.17, 0.045, 0.032 ) : pick < 3.4 ? vec3( 0.030, 0.055, 0.115 ) : pick < 4.2 ? vec3( 0.035, 0.085, 0.058 )
    : pick < 5.0 ? vec3( 0.24, 0.105, 0.035 ) : pick < 6.6 ? vec3( 0.22, 0.23, 0.225 ) : pick < 7.8 ? vec3( 0.085, 0.030, 0.034 ) : vec3( 0.045, 0.105, 0.125 );
  // 浪板一格一格的深淺、櫃門中間的縫、舊了的鏽與灰。
  color *= ( 0.7 + 0.5 * hash( cell.yx + seed ) ) * ( 0.82 + 0.36 * noise( vec2( at.x * 0.9, at.y * 0.3 + seed ) ) );
  float door = tiers < 0.0 ? 1.0 - 0.5 * cover( p.x, 0.48 * size.x, 0.52 * size.x, wide.x ) : 1.0;
  float gap = tiers < 0.0 ? 0.045 * size.x : 0.16;
  float whole = cover( p.x, gap, size.x - gap, wide.x ) * cover( p.y, 0.05, size.y - 0.08, wide.y );
  return mix( vec3( 0.005 ), color * door, whole );
}

// 一棵一棵高矮胖瘦不一的樹連成一排：有的是圓的、有的尖，偶爾缺一棵。
float crowns( float x, float high, float seed ) {
  float top = 0.0;
  for ( float near = - 2.0; near < 2.5; near ++ ) {
    float tree = floor( x / 3.4 ) + near;
    vec3 pick = vec3( hash( vec2( tree, seed ) ), hash( vec2( tree, seed + 3.0 ) ), hash( vec2( tree, seed + 7.0 ) ) );
    float off = abs( x - ( tree + pick.x ) * 3.4 ) / ( 1.5 + 2.6 * pick.y );
    float shape = pow( max( 1.0 - pow( off, 1.5 + 1.5 * pick.z ), 0.0 ), 0.55 );
    top = max( top, high * step( 0.12, pick.z ) * ( 0.36 + 0.64 * pick.x * pick.x + 0.2 * pick.y ) * shape );
  }
  return top;
}

// 掠過水面看過去：映的是天邊的天色；橋上的燈拖成一條一條直的光，被波浪切成一段一段。
vec3 water( vec3 toEye, float away ) {
  vec2 way = - normalize( toEye.xz );
  float across = vAt.x * way.y - vAt.z * way.x;
  float wave = noise( vec2( across * 0.55, away * 0.22 ) );
  float chop = noise( vec2( across * 2.1 + 9.0, away * 0.75 ) );
  vec3 color = vec3( 0.0036, 0.0056, 0.0155 ) * ( 1.1 + 1.3 * smoothstep( 0.35, 0.8, 0.6 * wave + 0.4 * chop ) );
  // 這條視線在橋的哪一段底下穿過去。
  const vec2 ALONG = vec2( ${h.along.map(s).join(`, `)} );
  vec2 from = cameraPosition.xz - vec2( ${h.at.map(s).join(`, `)} );
  float s = ( from.x * way.y - from.y * way.x ) / ( ALONG.x * way.y - ALONG.y * way.x );
  float lit = step( ${s(h.from)}, s ) * step( s, ${s(h.to)} );
  float bulb = ( fract( s / ${s(h.lamps)} + 0.5 ) - 0.5 ) * ${s(h.lamps)};
  float tower = min( abs( s - ${s(h.tower)} ), abs( s + ${s(h.tower)} ) );
  float broken = 0.25 + 1.5 * smoothstep( 0.3, 0.75, 0.5 * wave + 0.5 * chop );
  float far = smoothstep( 120.0, 330.0, away );
  color += power * lit * broken * far * ( vec3( 0.20, 0.24, 0.30 ) * exp( - bulb * bulb / 1.6 ) + vec3( 0.16, 0.22, 0.30 ) * exp( - tower * tower / 14.0 ) );
  // 對岸的燈，離得遠，混成一片。
  float shore = noise( vec2( atan( way.x, - way.y ) * 46.0, 3.0 ) );
  return color + power * broken * far * vec3( 0.16, 0.10, 0.05 ) * smoothstep( 0.62, 0.95, shore );
}

void main() {
  vec3 toEye = cameraPosition - vAt;
  float away = length( toEye );
  int kind = int( vSurface.x + 0.5 );
  float seed = vSurface.z;
  vec2 wide = max( fwidth( vFace ), vec2( 1e-3 ) );
  vec3 color = vPaint * power;
  if ( kind == ${u.water} ) {
    color = water( toEye, away );
  } else if ( kind != ${u.light} ) {
    vec3 outward = normalize( vOut );
    // 燈在看的人的左前方：箱子與圓筒才看得出立體。
    vec2 near = - normalize( vAt.xz );
    float facing = 0.34 + 0.66 * max( dot( outward, vec3( 0.62 * near.x - 0.74 * near.y, 0.25, 0.74 * near.x + 0.62 * near.y ) ), 0.0 );
    vec3 light = mix( vec3( 0.022, 0.019, 0.017 ), vec3( 0.030, 0.042, 0.070 ), 0.5 + 0.5 * outward.y );
    light = mix( vec3( 0.6 * facing + 0.2 ), light + vUplight.rgb * exp( - max( vAt.y, 0.0 ) / vUplight.a ) * facing, power );
    vec3 paint = vPaint;
    vec3 glow = vec3( 0.0 );
    if ( kind == ${u.rooms} ) {
      glow = rooms( paint, vFace, wide, int( vSurface.y + 0.5 ), seed );
    } else if ( kind == ${u.boxes} ) {
      paint = boxes( vFace, wide, vSurface.y, seed );
      // 燈在頂上：越下面越暗。
      paint *= 0.35 + 0.65 * vFace.y / ( abs( vSurface.y ) * ${s(p[1])} );
    } else if ( kind == ${u.road} ) {
      // 一盞一盞路燈照出來的一圈一圈。平的是路：兩邊的白線、中間的虛線、外面的草；直的是隔音牆：H 型鋼柱與一片一片的板子。
      float gap = ( fract( vFace.x / vSurface.y ) - 0.5 ) * vSurface.y;
      float reach = length( vec2( gap, outward.y > 0.5 ? vFace.y - ${s(m.lamp)} : 1.4 * ( vFace.y - ${s(m.high)} ) ) );
      light += power * vUplight.rgb * 1.6 / ( 1.0 + 0.02 * reach * reach );
      if ( outward.y > 0.5 ) {
        float side = abs( vFace.y );
        float line = cover( side, ${s(m.half-.45)}, ${s(m.half-.25)}, wide.y ) + cover( vFace.y, - 0.08, 0.08, wide.y ) * step( fract( vFace.x / 10.0 ), 0.5 );
        paint = mix( vPaint, vec3( 0.05 ), cover( side, 0.0, ${s(m.half)}, wide.y ) ) * ( 0.75 + 0.5 * noise( vAt.xz * 0.35 ) ) + 0.4 * line;
      } else {
        paint *= 1.0 - 0.5 * cover( abs( fract( vFace.x / 4.0 ) - 0.5 ) * 4.0, 1.9, 2.0, wide.x );
        paint *= ( 1.0 - 0.3 * cover( fract( vFace.y ), 0.0, 0.08, wide.y ) ) * ( 0.85 + 0.3 * hash( floor( vFace.xx / 4.0 ) ) );
      }
    } else if ( kind == ${u.trees} ) {
      float leaves = noise( vFace * 1.5 + seed ) + 0.6 * noise( vFace * 4.3 );
      float top = max( crowns( vFace.x, vSurface.y, seed ), 0.9 + 1.1 * noise( vec2( vFace.x * 0.23, seed ) ) ) + 1.5 * ( leaves - 0.8 );
      if ( vFace.y > top ) discard;
      // 樹冠裡一團一團的葉子，越往下越暗。
      paint *= ( 0.12 + 1.05 * leaves * leaves ) * ( 0.4 + 0.6 * smoothstep( 0.0, 0.8, vFace.y / top ) );
      if ( seed > 99.5 ) {
        // 前面一道 1.8 公尺高的網籬：柱子、上緣的橫桿；網子遠遠看只是淡淡的一層。
        float post = max( cover( abs( fract( vFace.x / 2.0 ) - 0.5 ) * 2.0, 0.95, 1.0, wide.x ) * step( vFace.y, 1.8 ), cover( vFace.y, 1.72, 1.8, wide.y ) );
        paint = mix( paint, vec3( 0.34 ), max( 0.8 * post, 0.10 * step( vFace.y, 1.75 ) ) );
      }
    } else {
      // 雨水留下來的直痕；油槽與船身一圈一圈的焊縫。
      paint *= 0.8 + 0.4 * noise( vec2( ( vAt.x - vAt.z ) * 0.42, vAt.y * 0.05 ) );
      if ( vSurface.y > 0.0 ) {
        float seam = 0.5 * vSurface.y;
        paint *= 1.0 - 0.28 * cover( abs( fract( vAt.y / vSurface.y ) - 0.5 ) * vSurface.y, seam - 0.05, seam, max( fwidth( vAt.y ), 1e-3 ) );
      }
    }
    color = paint * light + glow * power;
  }
  gl_FragColor = vec4( color, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // 跟 three 的霧一樣最後才混：fogColor 已經是送上畫面的顏色。
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, nightHaze( away, vAt.y ) );
}
`;function x(n){return new t({name:`HarbourNightShader`,uniforms:e.merge([l.fog,{power:{value:+!!n}}]),vertexShader:v,fragmentShader:b,vertexColors:!0,fog:!0})}var S=4.9,C=70,w=1;function T(e,t){let n=t=>{let[n,r]=[e[t],e[t+1]];return n===void 0||r===void 0?0:(r[1]-n[1])/(r[0]-n[0])},r=e.slice(1,-1).filter(([e])=>t>=e).length,[i,a]=e[r]??[0,0],o=a+n(r)*(t-i);for(let r=1;r<e.length-1;r+=1){let i=Math.max(0,C/2-Math.abs(t-(e[r]?.[0]??0)));o+=(n(r)-n(r-1))/140*i**2}return o}function E(e){let{from:[t,r,s],pieces:c,grades:l}=e,u=[],[d,f,p,m]=[t,r,i(s),0];for(let[e,t]of c){let[n,r,i]=[Math.round(e/w),m,1/t];for(let e=0;e<n;e+=1){m=r+(i-r)*e/n,u.push({x:d,z:f,heading:p,bend:m});let t=m+(i-r)/(2*n),a=o(p+t*w/2);[d,f,p]=[d+a.x*w,f+a.z*w,p+t*w]}m=i}u.push({x:d,z:f,heading:p,bend:m});let h=e=>{let t=Math.min(u.length-2,Math.max(0,Math.floor(e/w))),[r,i]=[u[t],u[t+1]];if(r===void 0||i===void 0)throw Error(`匝道的路線是空的`);let o=e/w-t,s=(e,t)=>e+(t-e)*o,c=s(r.heading,i.heading),d=a(c);return{at:new n(s(r.x,i.x),T(l,e),s(r.z,i.z)),heading:c,right:new n(d.x,0,d.z),bend:s(r.bend,i.bend)}},g=(e,t,r)=>{let{at:i,right:a,bend:o}=h(e);return i.addScaledVector(a,t).add(new n(0,r-t*o*S,0))};return{...e,stationAt:h,point:g}}var D=(e,t,n)=>Array.from({length:Math.floor((t-e)/n)+1},(t,r)=>e+r*n),O=(e,t,n)=>D(e,t,n).map((e,t)=>t%2==0?e:-e),k={near:E({from:[-183.3,196.64,28.69],pieces:[[222,1/0],[30,80.9],[168,80.9],[30,1/0],[200,1/0]],grades:[[0,16.6],[470,9.1],[650,.9]],reach:[-150,640],half:5.2,deep:2.1,abutment:562,piers:[...D(25,221,28),249,278,308,339,369,395,...D(422,534,28)],lamps:O(14,640,27),joints:[81,193,278,369,478]}),middle:E({from:[-240.37,111.44,45.41],pieces:[[217,1/0],[40,90.2],[112,90.2],[40,1/0],[210,1/0]],grades:[[0,24.2],[619,14.3]],reach:[-150,780],half:5.2,deep:2.1,piers:D(22,610,30),lamps:O(8,610,28),joints:[112,202,292,382,472]}),main:E({from:[-285.72,-13.8,66.91],pieces:[[190,1/0],[50,204.5],[188,204.5],[50,1/0],[170,1/0]],grades:[[0,30.7],[648,21]],reach:[-130,780],half:6.25,deep:2.6,piers:D(20,640,40),portals:D(60,640,120),lamps:O(20,640,30),joints:[100,220,340,460]})},A=[.03,.042,.07],j=[.03,.026,.022],M=[.62,.62,.62],N=5,[P,F]=[[1,.8,.54],[.78,.9,1]],I=([e,t,n],r)=>[e*r,t*r,n*r],L=[...[[-9,9,-10],[9,9,6],[-24,9,-4],[24,9,6]].map(([e,t,r])=>({at:new n(e,t,r),color:I(F,.42),reach:34})),...[-20,-6,8,20].map(e=>({at:new n(e,2,-44),color:I(P,.5),reach:9}))],R=(e,t)=>e.point(t,2.9*(e.half/5.2),-e.deep-(e.portals?.includes(t)===!0?2.45:1.3)),z=({x:e,z:t})=>Math.abs(e)<50&&t<-34?P:F,B={arm:1.9,high:8.5,color:[1,.82,.56]},V=(e,t)=>e.point(Math.abs(t),Math.sign(t)*(e.half-B.arm),B.high);function H(e,t,r){let[i,a,o]=[e.getAttribute(`position`),e.getAttribute(`normal`),e.getAttribute(`color`)];e.computeBoundingSphere();let{center:s,radius:c}=e.boundingSphere??{center:new n,radius:1/0},l=t.filter(({at:e,reach:t})=>e.distanceTo(s)<c+N*t),[u,d]=[new n,new n];for(let e=0;e<i.count;e+=1){u.fromBufferAttribute(i,e);let[t,n,s]=[a.getX(e),a.getY(e),a.getZ(e)],c=r?A.map((e,t)=>e*(.5+.5*n)+(j[t]??0)*(.5-.5*n)):[...M];for(let{at:e,color:i,reach:a}of r?l:[]){let r=d.copy(e).sub(u).length();if(r<N*a){let e=(.12+.88*(Math.max(0,d.x*t+d.y*n+d.z*s)/Math.max(r,.01)))*(1-(r/(N*a))**2)/(1+3*(r/a)**2);for(let t=0;t<3;t+=1)c[t]=(c[t]??0)+(i[t]??0)*e}}o.setXYZ(e,o.getX(e)*(c[0]??0),o.getY(e)*(c[1]??0),o.getZ(e)*(c[2]??0))}return e}function U(e){let t=Object.values(k);return{under:[...L,...t.flatMap(e=>e.piers.map(t=>{let n=R(e,t);return{at:n,color:I(z(n),.55),reach:5.5}}))],over:[...t.flatMap(e=>e.lamps.map(t=>({at:V(e,t),color:I(B.color,1.1),reach:7.5}))),...e]}}export{g as _,U as a,k as c,u as d,_ as f,x as g,f as h,R as i,p as l,d as m,V as n,I as o,m as p,z as r,H as s,B as t,h as u};