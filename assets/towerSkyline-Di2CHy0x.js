import{Dr as e,bt as t,kt as n,n as r,pt as i,u as a,xr as o}from"./drawOrder-BRJv_vWI.js";import{Ai as s,Gr as c,Jt as l,Mi as u,Nr as d,Qn as f,Rn as p,Vr as m,Wr as h,Xn as g,Yn as _,Zn as v,_i as y,i as b,jr as x,ki as S,pn as C,tn as w,wn as T,zr as E}from"./lotProps-C-gn3HEv.js";import{a as D,l as O,n as k,u as ee}from"./neonKit-D4M4Nz8C.js";import{L as A,R as j}from"./index-D7ydvxAc.js";import{t as M}from"./towerStreetsidePeople-DEIMQ7Ct.js";var N=[`plain`,`window`,`ribbon`,`shop`,`balcony`,`rail`,`gallery`],P=`
#include <color_fragment>
vec3 fUp = normalize( viewMatrix[ 1 ].xyz );
vec3 fOut = normalize( vNormal );
vec3 fRight = cross( fUp, fOut );
float fRough = vMore.z;
float fMetal = 0.0;
vec2 fTilt = vec2( 0.0 );
{
  vec2 wide = max( fwidth( vAt ), vec2( 1e-3 ) );
  vec2 pitch = vCell.xy;
  int style = int( vCell.z + 0.5 );
  bool deep = style >= 4;
  vec2 id = floor( vAt / pitch );
  vec2 p = vAt - id * pitch;
  float h1 = hash( id + vCell.w );
  float h2 = hash( id * 1.7 + vCell.w + 31.0 );
  float h3 = hash( id * 2.3 + vCell.w + 57.0 );
  vec3 toEye = normalize( vViewPosition );
  // 往裡面每深 1 公尺，看到的位置錯開多少；太陽照得進來的地方往外錯開多少。
  vec2 slip = - vec2( dot( toEye, fRight ), dot( toEye, fUp ) ) / max( dot( toEye, fOut ), 0.12 );
  vec2 lean = vec2( 0.0 );
  float sunny = 0.0;
  #if NUM_DIR_LIGHTS > 0
    vec3 sun = directionalLights[ 0 ].direction;
    sunny = smoothstep( 0.0, 0.1, dot( sun, fOut ) );
    lean = vec2( dot( sun, fRight ), dot( sun, fUp ) ) / max( dot( sun, fOut ), 0.08 );
  #endif

  // 牆：一塊一塊的深淺、樓板的線、雨水的痕跡，越靠近屋頂越髒。
  vec3 wall = diffuseColor.rgb * ( 0.9 + 0.1 * noise( vAt * 0.31 + vCell.w ) + 0.07 * noise( vAt * vec2( 1.3, 1.9 ) + vCell.w ) );
  float run = noise( vec2( vAt.x * 1.5, vAt.y * 0.09 + vCell.w ) );
  wall *= 1.0 - 0.3 * smoothstep( 0.45, 0.95, run ) * ( 0.25 + 0.75 * exp( - 0.35 * ( vMore.y - vAt.y ) ) );
  float seam = max( cover( p.y, 0.0, 0.03, wide.y ), cover( p.x, 0.0, 0.025, wide.x ) * step( 0.5, hash( vec2( id.x, vCell.w ) ) ) );
  wall *= 1.0 - 0.28 * seam;
  #ifdef FINE
    // 小磚：近看才有的橫縫與直縫。
    vec2 tile = vAt / vec2( 0.24, 0.07 );
    wall *= 1.0 - 0.12 * max( cover( fract( tile.y ), 0.0, 0.14, wide.y / 0.07 ), cover( fract( tile.x + 0.5 * floor( tile.y ) ), 0.0, 0.05, wide.x / 0.24 ) );
  #endif
  vec3 color = wall;

  if ( style > 0 ) {
    float open = cover( p.x, vHole.x, vHole.y, wide.x ) * cover( p.y, vHole.z, vHole.w, wide.y );
    // 窗台兩角往下流的水痕。
    float drip = smoothstep( 0.16, 0.0, min( abs( p.x - vHole.x ), abs( p.x - vHole.y ) ) ) * step( p.y, vHole.z ) * exp( - 1.4 * max( vHole.z - p.y, 0.0 ) );
    color *= 1.0 - 0.3 * drip * h2;
    vec2 q = p + slip * vMore.x;
    vec2 lit = q + lean * vMore.x;
    float sunlit = mix( 1.0, cover( lit.x, vHole.x, vHole.y, 0.05 ) * cover( lit.y, vHole.z, vHole.w, 0.05 ), sunny );
    // 玻璃後面的樣子由 pane 決定：左下角算起的位置、大小、一個亂數。
    vec2 pane = q - vHole.xz;
    vec2 size = vHole.yw - vHole.xz;
    float kind = h1;
    float glass = 1.0;
    vec3 back = wall;

    if ( ! deep ) {
      // 看到的不是玻璃，是窗洞的側面：上緣暗、窗台亮。
      glass = cover( q.x, vHole.x, vHole.y, wide.x ) * cover( q.y, vHole.z, vHole.w, wide.y );
      back *= q.y > vHole.w ? 0.42 : q.y < vHole.z ? 1.0 : 0.68;
    } else {
      // 陽台與走廊：天花板、地板、隔板，再來才是後牆。
      float ground = 0.16;
      back *= 0.82;
      if ( style == 6 ) {
        // 走廊：每一戶一扇鐵門、一扇有鐵窗的小窗、瓦斯表的箱子。
        back = mix( back, vec3( 0.2, 0.25, 0.25 ), cover( q.x, 0.5, 1.4, wide.x ) * cover( q.y, ground, 2.15, wide.y ) );
        back = mix( back, vec3( 0.5, 0.5, 0.46 ), cover( q.x, 1.62, 2.05, wide.x ) * cover( q.y, 0.4, 1.5, wide.y ) );
        pane = q - vec2( 2.6, 1.05 );
        size = vec2( 1.5, 0.95 );
      } else {
        // 陽台：兩扇落地窗。
        float middle = pitch.x * 0.5;
        float which = step( middle, q.x );
        pane = q - vec2( mix( 0.55, middle + 0.35, which ), ground );
        size = vec2( min( 2.1, middle - 0.9 ), 1.95 );
        kind = hash( vec2( h1 * 91.0, which + vCell.w ) );
      }
      glass = cover( pane.x, 0.0, size.x, wide.x ) * cover( pane.y, 0.0, size.y, wide.y );
      if ( q.y > vHole.w ) {
        back = wall * mix( 0.62, 0.3, clamp( ( vHole.w - p.y ) / max( slip.y, 1e-3 ), 0.0, vMore.x ) / vMore.x );
        glass = 0.0;
      } else if ( q.y < ground ) {
        back = vec3( 0.36, 0.35, 0.33 );
        glass = 0.0;
      } else if ( q.x < vHole.x || q.x > vHole.y ) {
        back = vec3( 0.36, 0.37, 0.35 );
        glass = 0.0;
      }
      #ifdef FINE
        if ( style < 6 ) {
          // 牆角的室外機，與曬著的衣服：一根竿子、一件一件。
          vec2 unit = p + slip * 0.85;
          back = mix( back, vec3( 0.66, 0.65, 0.6 ), cover( unit.x, vHole.y - 1.05, vHole.y - 0.25, wide.x ) * cover( unit.y, ground, 0.78, wide.y ) );
          vec2 line = p + slip * 0.4;
          if ( h2 < 0.42 && line.y < vHole.w ) {
            float piece = floor( line.x / 0.46 );
            float tail = mix( 1.0, 1.55, hash( vec2( piece + 9.0, h2 * 37.0 ) ) );
            float hung = step( 0.35, hash( vec2( piece, h2 * 77.0 ) ) ) * cover( fract( line.x / 0.46 ) * 0.46, 0.04, 0.42, wide.x )
              * cover( line.y, tail, 1.98, wide.y ) * cover( line.x, vHole.x + 0.4, vHole.y - 1.2, wide.x );
            float dye = hash( vec2( piece + 4.0, h2 * 53.0 ) );
            vec3 cloth = dye < 0.45 ? vec3( 0.72, 0.72, 0.7 ) : dye < 0.62 ? vec3( 0.2, 0.3, 0.46 ) : dye < 0.78 ? vec3( 0.55, 0.24, 0.2 ) : vec3( 0.5, 0.52, 0.36 );
            back = mix( back, cloth, hung );
            glass *= 1.0 - hung;
          }
        }
      #endif
    }

    vec3 seen = back;
    if ( glass > 0.0 ) {
      // 鋁框：四邊與中間的召合；帶狀窗每一格一道直框。
      float bar = style == 2 ? 0.035 : 0.05;
      float edge = 1.0 - cover( pane.x, bar, size.x - bar, wide.x ) * cover( pane.y, bar, size.y - bar, wide.y );
      float frame = max( edge, cover( pane.x, 0.5 * size.x - 0.03, 0.5 * size.x + 0.03, wide.x ) );
      // 裡面：暗的房間（往上看是天花板，辦公室的燈管一排一排）、蕾絲窗簾、百葉簾拉到一半。
      vec2 far = pane + slip * 2.4;
      float roof = smoothstep( size.y + 0.1, size.y + 0.4, far.y );
      vec3 room = mix( vec3( 0.045, 0.052, 0.056 ), vec3( 0.13, 0.135, 0.13 ), roof );
      float veil = 0.0;
      vec3 drape = vec3( 0.6, 0.585, 0.53 );
      if ( style == 3 ) {
        // 店：三扇大玻璃，裡面比外面暗、架子模模糊糊，天花板的日光燈亮著；有的玻璃上貼著海報。
        float third = size.x / 3.0;
        float leaf = mod( pane.x, third );
        vec2 inside = ( pane + slip * 1.6 ) * vec2( 1.9, 2.6 ) + h1 * 40.0;
        room = mix( vec3( 0.1, 0.092, 0.08 ), vec3( 0.25, 0.22, 0.17 ), noise( inside ) * step( far.y, 1.7 ) ) * ( 0.6 + 0.25 * clamp( pane.y, 0.0, 2.0 ) );
        room = mix( room, vec3( 0.2, 0.21, 0.2 ) + 0.6 * cover( fract( far.y / 2.2 ) * 2.2, 0.0, 0.2, 2.0 * wide.y ), roof );
        float paper = hash( vec2( floor( pane.x / third ) + h1 * 53.0, h2 * 19.0 ) );
        float tall = 0.9 + 0.4 * paper;
        veil = step( paper, 0.42 ) * cover( leaf, 0.3, 0.3 + 0.62, wide.x ) * cover( pane.y, tall, tall + 0.85, wide.y );
        drape = paper < 0.16 ? vec3( 0.62, 0.6, 0.52 ) : paper < 0.26 ? vec3( 0.6, 0.45, 0.12 ) : paper < 0.34 ? vec3( 0.5, 0.13, 0.1 ) : vec3( 0.2, 0.33, 0.45 );
        drape *= 1.0 - 0.35 * step( fract( pane.y / 0.21 ), 0.5 ) * step( 0.4, leaf );
        frame = max( frame, cover( leaf, 0.0, 0.05, wide.x ) );
      } else {
        #ifdef FINE
          if ( ! deep && h3 > 0.35 ) {
            room += vec3( 0.55, 0.6, 0.58 ) * roof * cover( fract( far.y / 1.7 ) * 1.7, 0.0, 0.16, 2.0 * wide.y ) * cover( fract( far.x / 1.5 ) * 1.5, 0.15, 1.35, wide.x );
          }
        #endif
        if ( kind < 0.3 ) {
          veil = 0.85;
          drape *= 1.0 + 0.14 * sin( pane.x * 42.0 ) * ( 1.0 - smoothstep( 0.03, 0.07, wide.x ) );
        } else if ( kind < 0.62 ) {
          float down = size.y * ( 1.0 - ( kind < 0.42 ? 1.0 : 0.25 + 0.6 * h2 ) );
          veil = smoothstep( down - wide.y, down + wide.y, pane.y ) * 0.9;
          drape = vec3( 0.55, 0.57, 0.55 ) * ( 1.0 - 0.3 * cover( fract( pane.y / 0.09 ), 0.0, 0.3, wide.y / 0.09 ) );
        } else if ( kind < 0.7 ) {
          veil = 0.9 * cover( pane.x, 0.0, size.x * 0.35, wide.x );
          drape = vec3( 0.42, 0.34, 0.25 );
        }
      }
      // 玻璃本身：灰藍色，金屬度換來映著天空的倒影；有簾子的比較看得透。
      vec3 inner = mix( vec3( 0.15, 0.18, 0.2 ), mix( room, drape * 0.8, veil ), style == 3 ? 0.8 : 0.45 + 0.5 * veil );
      seen = mix( back, mix( inner, vec3( 0.4, 0.41, 0.4 ), frame ), glass );
      float mirror = glass * ( 1.0 - frame ) * open;
      fMetal = mirror * ( style == 3 ? 0.15 : mix( 0.5, 0.12, veil ) );
      fRough = mix( fRough, 0.09, mirror );
      // 每一扇玻璃都有一點點歪，倒影才不會連成一片。
      fTilt = ( vec2( hash( vec2( h1 * 61.0, floor( 2.0 * pane.x / size.x ) ) ), h2 ) - 0.5 ) * 0.03 * mirror;
    }
    // 照不到太陽的只剩天光；越深的地方天光越少。
    seen *= mix( 0.4, 1.0, sunlit ) * ( 1.0 - 0.22 * min( vMore.x, 1.0 ) * ( 1.0 - sunny * sunlit ) );
    if ( style == 5 ) {
      // 鋁欄杆：直的細條與上面的扶手，擋在洞口前面。
      float bars = max( cover( fract( p.x / 0.12 ) * 0.12, 0.0, 0.028, wide.x ), cover( p.y, 1.1, 1.18, wide.y ) ) * cover( p.y, vHole.z, 1.18, wide.y );
      seen = mix( seen, vec3( 0.5, 0.51, 0.5 ), bars );
      fMetal *= 1.0 - bars;
    } else if ( style == 4 && h3 < 0.1 ) {
      // 曬在女兒牆上的棉被。
      color = mix( color, h2 < 0.5 ? vec3( 0.64, 0.62, 0.6 ) : vec3( 0.5, 0.56, 0.62 ), cover( p.x, 1.2, 2.5, wide.x ) * cover( p.y, 0.42, vHole.z + 0.06, wide.y ) );
    }
    color = mix( color, seen, open );
  }
  diffuseColor.rgb = color;
}
`;function te(e){let n=new t({vertexColors:!0});return n.defines={...n.defines,...e===`high`?{FINE:``}:{}},s(n,`facade`,e=>{let t=`varying vec2 vAt;
flat varying vec4 vCell;
flat varying vec4 vHole;
flat varying vec3 vMore;
`;e.vertexShader=u(e.vertexShader,`void main() {`,`attribute vec4 cell;
attribute vec4 hole;
attribute vec3 more;
${t}void main() {\nvAt = uv;\nvCell = cell;\nvHole = hole;\nvMore = more;`);let n=u(e.fragmentShader,`void main() {`,`${t}${S}\nvoid main() {`);n=u(n,`#include <color_fragment>`,P),n=u(n,`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
roughnessFactor = fRough;`),n=u(n,`#include <metalnessmap_fragment>`,`#include <metalnessmap_fragment>
metalnessFactor = fMetal;`),e.fragmentShader=u(n,`#include <normal_fragment_maps>`,`#include <normal_fragment_maps>
normal = normalize( normal + fTilt.x * fRight + fTilt.y * fUp );`)}),n}var[F,I,L,R,z,B]=[5591887,10722706,11578530,14276818,13882317,9278096],V=(e,t,n,r)=>Array.from({length:t},(t,i)=>[e+i*n,r,.92+.2*Math.abs(Math.sin(i*2.3))]),H={side:-1,west:67.05,east:62.1,near:69.3,far:75.3,front:-77.7,trees:[...V(-45.4,12,7.3,76.1),[-3.6,68.5,.9],[18.6,68.4,1],[26.4,68.5,.95],[34,68.4,1.05]],shops:[[-35.4,-29.6,`印刷`,`#2d4a63`,`#f2f2ec`],[-29.2,-23,`家具`,`#e9e4d6`,`#4a2f1e`,8010540],[-21.6,-14.4,`不動産`,`#1f6b4a`,`#ffffff`],[-13.9,-6.7,`歯科`,`#f0f2f2`,`#2a6fa8`],[-5.4,2.1,`生花`,`#f2efe6`,`#2f7a45`,4160082],[3.4,10.4,`くすり`,`#c8262c`,`#ffffff`],[15.2,19.4,`写真`,`#e8b820`,`#23221f`],[19.7,23.7,`時計`,`#23272e`,`#e6c98a`],[24.8,32.9,`書店`,`#24508a`,`#ffffff`,12104352],[34,42.4,`和菓子`,`#efe9da`,`#6d2f26`,6109738],[42.9,51.6,`酒`,`#7d1f22`,`#f4ecd8`]]},U={side:1,west:60.2,east:55.5,near:67.6,far:76.4,front:79.2,trees:V(-38,10,8.1,77.4),shops:[[-13.6,-4,`米`,`#efe9da`,`#23221f`],[5,11.4,`理容`,`#2a6fa8`,`#ffffff`],[11.8,18,`弁当`,`#e07a20`,`#ffffff`],[20,29.6,`文具`,`#24508a`,`#ffffff`]]},[W,G]=[-75,85],K=(e,t,n)=>(r,i,a)=>{g(r,t,0,0,i,a),f(r,e,[i*.08,a*.14,i*.84,a*.72],{color:n,weight:700})},q=(e,t,n)=>{g(e,`#f1f3f1`,0,0,t,n),g(e,`#2a6fa8`,0,0,t,n*.3),f(e,`バス`,[t*.12,n*.04,t*.76,n*.22],{color:`#ffffff`,weight:700}),f(e,`汐見町`,[t*.06,n*.36,t*.88,n*.18],{color:`#23262a`,weight:700});for(let r=0;r<7;r+=1)g(e,`#9aa0a4`,t*.1,n*(.62+.05*r),t*.8,n*.018)};function ne({parts:e,options:{detail:t},low:n},r,i,a,o,s){let c=o&&!n;e.matte.push(T(.3*a,.5*a,9.5*a,r,.7,i,5984584,c?8:4));let l=c?[[0,14.2,0,5.2],[-2.9,11.6,1.2,3.9],[2.8,12.4,-.8,4.1],[.5,18.4,.4,3.7]]:[[0,14.4,0,6.4]];for(let[n,o,u,d]of l)e.leaves.push(y(d*a,r+n*a,o*a,i+u*a,h(6257214,.84+.3*s()),c?t:`low`,Math.floor(s()*9e3)))}function re({parts:e,low:t}){let[n,r,i]=[o(14.5),-o(68.6),t?8:16],a=o(10.9);e.metal.push(T(.24,.34,20.5,n,.7,r,B,t?5:10),E(x([n,18.9,r],[a,19.3,r],.24,B),`left`,`right`,`up`,`down`,`front`)),e.metal.push(E(d(a-2.1,a+2.1,17.9,19.3,r+.2,r+.8,6120550),`front`,`back`,`left`,`right`,`up`,`down`)),[1194804,4864530,0].forEach((t,n)=>{let o=a+(n-1)*1.35,s=w(.5,0,0,0,t,i).rotateX(Math.PI/2).translate(o,18.6,r+.86);n===2?e.inside.push(p(s,[1.7,.05,.03])):e.enamel.push(s),e.metal.push(E(d(o-.56,o+.56,19.14,19.22,r+.8,r+1.6,6120550),`front`,`left`,`right`,`up`,`down`))})}function ie({parts:e,low:t},n,r){let i=(e,t,i)=>m(e.map(([e,t])=>[e,-t]),-t,t,i).rotateX(Math.PI/2).translate(n,.3,r);e.enamel.push(i([[-3,2.7],[8.2,2.7],[8.2,9.3],[-3,9.3]],3,12370108),i([[-8,1.5],[-3.3,1.5],[-3.3,7],[-6.6,6.9],[-7.9,4.5]],2.8,5796745));let a=(e,t,i,a,o,s)=>C(e,t,i,a,0,s).translate(n,.3,r+o);e.matte.push(i([[-3.2,1.6],[8,1.6],[8,2.7],[-3.2,2.7]],2.4,2829357),a(-6.8,-4.1,4.7,6.4,2.86,1909542),a(-3.9,-3.8,2,6.7,2.86,3820635),a(-7.7,-7,2.9,3.5,2.86,13220234),a(-3,8.2,2.7,3,3.05,9409682),a(-3,8.2,9.05,9.3,3.05,9409682),a(-3,-2.75,2.7,9.3,3.06,9409682),a(7.95,8.2,2.7,9.3,3.06,9409682),a(-2.75,7.95,4.1,4.9,3.05,5796745));for(let i of[-5.6,5.4])for(let[a,o,s]of[[1.15,2.88,1907739],[.6,2.94,9409682]])e.matte.push(w(a,0,0,0,s,t?8:16).rotateX(Math.PI/2).translate(n+i,1.45,r+o))}function ae({parts:e,faces:t,low:n},r,i){e.metal.push(T(.1,.1,8,r-7.5,.7,i,B,n?4:8),E(d(r-8.4,r-6.6,4.9,8.9,i-.08,i+.04,z),`back`,`left`,`right`,`up`,`down`)),t.push({size:[1.8,4],shape:v([1.8,4],[r-7.5,6.9,i+.08]),paint:q,px:40});for(let t of[-4.5,4.5])e.metal.push(E(d(r+t-.12,r+t+.12,.7,8.4,i-1.4,i-1.16,6120550),`front`,`left`,`right`,`back`));e.metal.push(d(r-5.4,r+5.4,8.4,8.75,i-2,i+1.6,7041652),E(d(r-3.4,r+3.4,2,2.2,i-1.2,i-.2,8018494),`front`,`left`,`right`,`up`,`down`))}function oe({parts:t,low:n},[r,i,a,s],c){let l=e(c*77+5),[u,f,p,m]=[r-1.9,i+1.9,a-1.9,s+1.9].map(o);t.gravel.push(E(d(u,f,-.3,.14,p,m,h(10131084,.92+.14*l())),`up`,`front`,`back`,`left`,`right`));let g=r<0?f-.5:u+.5,_=p+(m-p)*(.3+.4*l());for(let[e,n]of[[p,_-5],[_+5,m]])t.stone.push(E(d(g-.25,g+.25,0,4.4,e,n,11249306),`up`,`left`,`right`,`front`,`back`));if(n)t.matte.push(E(d(u+4,f-4,0,3,m-3,m-.6,4610351),`up`,`front`,`back`,`left`,`right`));else for(let e=u+4;e<f-4;e+=6.2)t.leaves.push(y(2.5+.5*l(),e,2,m-2,h(5203510,.85+.3*l()),`low`,Math.floor(l()*9e3)))}function J(t,n){let{parts:r,low:i}=t,{side:a,west:s,east:l,near:u,far:f,front:p,trees:m,shops:g}=n,_=e(a===-1?640:641),y=a===-1,b=(e,t,n,i,s,c,l=!0)=>{let[u,f]=[a*o(n),a*o(i)].sort((e,t)=>e-t),p=l?[y?`front`:`back`,`left`,`right`]:[];r.gravel.push(E(d(o(e),o(t),-.3,s,u,f,c),`up`,...p))},[x,S]=[j,A].map(e=>e*.3048);for(let[e,t,n]of[[W,x-.3,s],[S+.3,G,l]])b(e,t,n,u-.18,.72,I),b(e,t,u-.18,u,.74,L);b(W,G,u,u+.4,.3,9276035);let C=(u+f)/2;b(W,G,u+.4,C-.08,.3,F,!1),b(W,G,C-.08,C+.08,.3,R,!1),b(W,G,C+.08,f-.4,.3,F,!1),b(W,G,f-.4,f,.3,9276035,!1),b(W,G,f,f+.18,.74,L),b(W,G,f+.18,Math.abs(p)+.3,.72,I,!1);for(let e=0;e<12;e+=1){let t=e=>x-.3+(S-x+.6)*e/12;b(t(e),t(e+1),u-3.2,u,.16,e%2==1?R:F,!1)}b(x-.3,S+.3,u-4.2,u-3.2,.16,F,!1);for(let[e,t,n]of[[x-.3,x+.75,F],[x+.75,S-.75,R],[S-.75,S+.3,F]])b(e,t,u-4.65,u-4.2,.16,n,!1);b(x-.3,S+.3,u-5.4,u-4.65,.16,F);for(let[e,n,r]of m)ne(t,o(e),a*o(n),r,Math.abs(e-12)<(y?26:16),_);let w=a*o(f+.32);for(let[e,t]of y?[[-46,5.2],[22.4,52]]:[[-40,6],[15,44]]){let n=Math.round((t-e)/(i?8:4));for(let i=0;i<=n;i+=1){let a=o(e+(t-e)*i/n);r.trim.push(E(d(a-.18,a+.18,.7,3,w-.18,w+.18,h(z,.9)),`left`,`right`,`front`,`back`))}r.trim.push(E(d(o(e)-.6,o(t)+.6,2,3.1,w-.34,w-.2,z),`front`,`back`,`up`,`down`,`left`,`right`))}if(O(t,y?180:0,[0,0,o(p)],e=>{for(let[t,n,r,i,a,s]of g){let[l,u]=(y?[t,n]:[-n,-t]).map(o),f=[u-l,2.7];e.parts.trim.push(E(d(l,u,10.3,13,0,.5,9145738),`left`,`right`,`up`,`down`)),e.faces.push({size:f,shape:v(f,[(l+u)/2,11.65,.5]),paint:K(r,i,a),px:16}),s!==void 0&&e.parts.matte.push(c(l,u,[[3.62,7.7],[3.6,8.4],[.1,10.2]],s))}}),y){re(t),ae(t,o(18.6),w-1.6),ie(t,o(9),-o(f-1.15));for(let[e,t,n]of i?[]:[[.2,8,8138538],[1,-6,5922659],[25.6,4,3100011]])M(r,[o(e),.72,o(p)+3.4],t,n)}}var Y={blank:{style:`plain`,bay:4.5,storey:2.95,hole:[0,0,0,0],depth:.1,rough:.9},stairs:{style:`window`,bay:3.2,storey:2.95,hole:[1.05,2.15,1,2.1],depth:.14,rough:.9},punched:{style:`window`,bay:3,storey:3.5,hole:[.45,2.55,.9,2.65],depth:.22,rough:.5},piers:{style:`window`,bay:1.75,storey:3.5,hole:[.32,1.43,.8,2.85],depth:.4,rough:.6},ribbon:{style:`ribbon`,bay:1.6,storey:3.5,hole:[0,1.6,.95,2.65],depth:.16,rough:.4},balcony:{style:`balcony`,bay:6.2,storey:2.9,hole:[.14,6.06,1.18,2.7],depth:1.3,rough:.6},rail:{style:`rail`,bay:6,storey:2.9,hole:[.12,5.88,.2,2.7],depth:1.3,rough:.85},gallery:{style:`gallery`,bay:6,storey:2.9,hole:[0,6,1.2,2.7],depth:1.4,rough:.85},shop:{style:`shop`,bay:4.2,storey:4,hole:[.2,4,.3,3.05],depth:.45,rough:.5}},se=.975,ce=4;function X([e,t,r,i],o,s,c){let{style:l,bay:u,storey:d,hole:[f,p,m,h],depth:g,rough:_}=o,[v,y]=[t-e,i-r],[x,S]=[v/Math.max(1,Math.round(v/u)),y/Math.max(1,Math.round(y/d))],C=f===0&&p===u,w=C?0:(x-u)/2,T=b(new n(v,y).translate((e+t)/2,(r+i)/2,0),s),E=T.getAttribute(`uv`);for(let e=0;e<E.count;e+=1)E.setXY(e,E.getX(e)*v,E.getY(e)*y);let D=(e,t)=>{T.setAttribute(e,new a(new Float32Array(Array.from({length:E.count},()=>t).flat()),t.length))};return D(`cell`,[x,S,N.indexOf(l),c]),D(`hole`,[f+w,C?x:p+w,m,Math.min(h,S-.12)]),D(`more`,[g,y,_]),T}function le(t,n,r,i){let{at:[a,s,c,l],top:u,color:f,shops:p,tank:m,units:g,stair:_}=r,[v,y,b]=[s-a,l-c,u-se],S=e(i*131+7);for(let[e,t,i,o,u]of[[`south`,v,0,a,l],[`east`,y,1,s,l],[`north`,v,2,s,c],[`west`,y,3,a,c]]){let a=r[e],s=t-a.reduce((e,[t])=>e+t,0),c=0,l=p===e?ce:0,d=a.map(([e,t,n=1],r)=>{let i=c+(e===0?s:e),a=X([c,i,l,b],Y[t],h(f,n),Math.floor(S()*900)+r);return c=i,a});l>0&&d.push(X([0,t,0,l],Y.shop,h(f,.8),Math.floor(S()*900))),n.push(...d.map(e=>e.rotateY(i*Math.PI/2).translate(o,0,u)))}let[w,T,k]=[v,y,u].map(o);if(_!==void 0&&!t.low){let e=o(b/Math.round(b/Y.stairs.storey));O(t,90,[o(s),0,o(l)],t=>{D(t,[T-22,T-5],4.6,Array.from({length:_},(t,n)=>o(b)-e*(_-n)+.4),9210496)})}O(t,180,[o(a),0,o(l)],e=>{if(e.parts.stucco.push(C(0,w,k-3.2,k-.3,0,h(f,.94))),t.low&&p===`north`){e.parts.gravel.push(E(d(0,w,k-.4,k-.3,-T,0,9407878),`up`,`left`,`right`,`back`));return}let[n,r]=[2+S()*Math.max(0,w-26),-T+2+S()*Math.max(0,T-26)],i=n>w/2-9?7:w-7;ee(e,{x0:0,x1:w,back:-T,top:k,skin:`stucco`,color:h(f,.94),house:[n,n+13+7*S(),r,r+12+6*S(),10+3*S()],...m===!0?{tank:[i,-T/2]}:{},...g===void 0||t.low?{}:{units:[Math.min(w-4,6+10*S()),-T*.3,g]}});let[a,o]=[[n+2,k+7.5,r+2],u>33];e.parts.trim.push(E(x([a[0],k+5,a[2]],[a[0],k+(o?19:14),a[2]],.2,9146256),`left`,`right`,`up`,`down`));for(let[t,n]of o?[[.6,-.6],[w-.6,-.6],[w-.6,.6-T],[.6,.6-T]]:[])e.parts.enamel.push(E(d(t-.35,t+.35,k,k+1.3,n-.35,n+.35,10690585),`front`,`back`,`left`,`right`,`up`))})}var Z=`towerSkyline`,Q=[{at:[-26,-8,-16,-1],top:34,color:11121076,tank:!0,units:4,south:[[3.4,`stairs`],[0,`ribbon`]],east:[[0,`punched`],[3.4,`stairs`]],north:[[0,`ribbon`],[3.4,`stairs`]],west:[[0,`punched`]]},{at:[-24,-8,2,19],top:26,color:12759964,tank:!0,stair:5,south:[[0,`balcony`]],east:[[0,`stairs`],[6.8,`blank`,.9]],north:[[0,`gallery`],[3.4,`stairs`]],west:[[0,`stairs`]]},{at:[-40,-12,-44,-20],top:46,color:9280164,units:5,south:[[6,`blank`],[0,`piers`]],east:[[0,`piers`],[5,`stairs`,.88]],north:[[0,`piers`],[6,`blank`]],west:[[0,`punched`]]},{at:[-34,-10,24,46],top:38,color:12038308,tank:!0,south:[[0,`rail`]],east:[[0,`rail`],[3.6,`stairs`,.85]],north:[[3.6,`stairs`],[0,`gallery`]],west:[[0,`stairs`]]},{at:[30,52,-40,-14],top:40,color:10726836,units:4,south:[[0,`punched`],[4.6,`blank`]],east:[[0,`punched`]],north:[[4.6,`stairs`],[0,`ribbon`]],west:[[4.6,`stairs`],[0,`ribbon`]]},{at:[32,54,8,30],top:31,color:12160884,tank:!0,south:[[0,`balcony`]],east:[[0,`stairs`]],north:[[0,`gallery`]],west:[[3.4,`blank`,.86],[0,`stairs`]]}],$=(e,t,n,r)=>e.map(([e,i,a,o,s,c])=>{let l=[[0,`stairs`]],[u,d]=t===`south`?[s,l]:[l,s];return{at:[e,i,n,r],top:a,color:o,east:[[0,`blank`]],west:[[0,`blank`]],south:u,north:d,shops:t,...c}}),ue=[...$([[-70,-52.4,22,13090217,[[0,`rail`]],{tank:!0}],[-52,-36.6,27,10135213,[[3,`stairs`],[0,`ribbon`]]],[-36,-22.4,19,9396040,[[0,`punched`]],{tank:!0}],[-22,-6.3,30,12172986,[[0,`piers`]],{units:3}],[-5.8,2.5,16.5,7173240,[[0,`ribbon`]]],[3,24,28.5,13222062,[[3.6,`stairs`,.84],[0,`ribbon`]],{units:4}],[24.5,33.2,18,10705215,[[0,`punched`]],{tank:!0}],[33.6,52,25,12564134,[[0,`balcony`]],{tank:!0}],[52.6,66,20.5,8358544,[[0,`punched`]]],[66.5,80,29,11907238,[[0,`piers`]]]],`south`,-89.6,H.front),...$([[-70,-48.4,20,11774619,[[0,`gallery`]]],[-48,-30.4,24,9674920,[[0,`ribbon`]]],[-30,-14.4,15,11040860,[[0,`punched`]]],[-14,4,22,12432805,[[0,`gallery`],[3.4,`stairs`]],{tank:!0}],[4.4,18.5,18.5,9147544,[[0,`punched`]]],[19,41,23.8,12039081,[[0,`ribbon`]]],[41.5,60,17,10649706,[[0,`punched`]]],[60.4,80,22.5,11577496,[[0,`piers`]]]],`north`,U.front,90)];function de(e){let t=k(e),n=[],a=[...Q,...ue];a.forEach((e,r)=>le(t,n,e,r+1)),Q.forEach(({at:e},n)=>oe(t,e,n)),J(t,H),J(t,U);let s=l(Z,t.parts,{...e,blocks:a.map(({at:[e,t,n,r],top:i})=>({x0:o(e),x1:o(t),front:o(r),back:o(n),top:o(i)}))}),c=new i(r(n),te(e.detail));return c.name=`${Z}:facades`,[c.castShadow,c.receiveShadow]=[!0,!0],s.add(c,..._(Z,t.faces,e))}export{de as createTowerSkyline};