// @ts-nocheck
// Les scènes. Chaque décor est une fonction monde(p, a) : p.x centré, p.y de 0 (bas) à 1 (haut), a = largeur / hauteur.
// N : temps de focus de la séance, 1 au bout de deux heures. E : 1 en séance, 0 en pause. A, B, P : couleurs du thème. M : pointeur.
{
const TETE = `precision highp float;uniform vec2 R,M;uniform float T,N,E,H,X,F,O;uniform vec3 A,B,P;uniform sampler2D I;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(.8,.6,-.6,.8)*p*2.03+17.;a*=.5;}return s;}
float fc(vec2 p){return n(p)*.6+n(p*2.1+9.)*.28+n(p*4.3+4.)*.12;}
vec3 etoiles(vec2 p,float d){vec2 k=floor(p*d);float e=h(k);vec2 f=fract(p*d)-.5-(vec2(h(k+3.),h(k+5.))-.5)*.6;return e>.93?vec3(.8,.87,1.)*(.35+.65*sin(T*(.4+e)+e*700.)*.5+.3)*smoothstep(.09,.0,length(f))*h(k+9.):vec3(0);}
float grains(vec2 p,float d,vec2 v,float t){p=p*d-v*T;vec2 k=floor(p);float e=h(k);vec2 f=fract(p)-.5-vec2(sin(T*.9+e*30.),cos(T*.7+e*50.))*.26;return e>.62?smoothstep(t,t*.15,length(f))*(e-.62)/.38:0.;}
float pins(float x,float d,float ht,float g){float s=0.;for(int j=-1;j<=1;j++){float k=floor(x*d)+float(j);float e=h(vec2(k,g));float t=ht*(.45+.75*e);float dx=abs(x*d-k-.5-(h(vec2(k,g+4.))-.5)*.7)/d;float y=t-dx*(4.6+2.*e);y-=.013*fract(dx*46.+e)*step(.002,dx);s=max(s,y);}return s;}
`, FIN = `
void main(){vec2 u=gl_FragCoord.xy/R.y;float a=R.x/R.y;vec3 c=monde(vec2(u.x-a*X,u.y),a);
 if(TEINTE)c=mix(dot(c,vec3(.3,.5,.2))*vec3(.42,.55,.86),c,.12+.88*E);
 c=mix(B,c,F);vec2 w=gl_FragCoord.xy/R-.5;c*=1.-.55*dot(w,w);c=max(c,0.)*O+B*(1.-O);c+=(h(gl_FragCoord.xy+fract(T))-.5)/140.;gl_FragColor=vec4(c,1.);}`;
const S = {
soleil: `vec3 ecran(vec3 c,vec3 g){return c+g*(1.-clamp(c,0.,1.));}
vec3 chaud(vec3 L,float k){return L*mix(vec3(1.),L/max(max(L.r,L.g),L.b),k);}
vec3 ciel(vec2 p,float r,float sy,vec3 L,float flou){vec2 q=p-vec2(0.,sy);float d=length(q),y=max(p.y,0.);
 vec3 D=chaud(L,.75),c=B*(1.12-.35*smoothstep(0.,.8,y));float jour=.36+.64*N;
 c=ecran(c,D*jour*(.42*exp(-length(p*vec2(.62,2.3))*3.4)+.17*exp(-length(p*vec2(.42,1.05))*1.9)));
 float dehors=max(d-r,0.);c=ecran(c,D*(.30+.14*N)*exp(-dehors*8.5)+chaud(L,.3)*(.16+.26*N)*exp(-dehors*34.));
 float v=clamp(q.y/(2.*r)+.5,0.,1.),bord=sqrt(max(1.-d*d/(r*r),0.));
 vec3 s=mix(chaud(L,1.)*.94,L*1.05+.03,smoothstep(.02,.92,v));s*=mix(.90,1.,smoothstep(0.,.5,bord));s=mix(s,vec3(1.,.97,.88),.20*bord*smoothstep(.35,1.,v));
 c=mix(c,s,smoothstep(r+flou,r-flou,d));
 float nu=n(vec2(p.x*1.5+T*.010,p.y*15.+2.))*.62+n(vec2(p.x*3.7-T*.014,p.y*37.))*.38;
 float dans=smoothstep(r+flou,r-flou,d),voile=smoothstep(.52,.84,nu)*smoothstep(0.,.03,p.y)*exp(-y*7.5);
 return mix(c,mix(B*1.4+D*.30*jour,D*.66,dans*.7),voile*(.26+.26*dans));}
float vague(vec2 g,float fy){return (n(g)-.5)*smoothstep(.60,.16,fy);}
vec3 monde(vec2 z0,float a){vec2 p=vec2(z0.x,z0.y-H);float r=min(.135,a*.21),px=1./R.y;
 vec3 L=mix(P*.75,A,E),D=chaud(L,.75);float sy=mix(-r*1.0,r*1.18,N);vec3 c;
 if(p.y>0.){c=ciel(p,r,sy,L,1.1*px);c+=etoiles(p+vec2(2.),44.)*(1.-.45*N)*smoothstep(.06,.42,p.y)*smoothstep(r*1.2,r*3.6,length(p-vec2(0.,sy)));}
 else{float z=-p.y,k=1./(z+.030),fy=k*k*px,o1=vague(vec2(p.x*k*.42+T*.05,k*3.1-T*.30),fy*3.1),o2=vague(vec2(p.x*k*.95-T*.07,k*7.3-T*.52),fy*7.3),o3=vague(vec2(p.x*k*2.1+T*.11,k*15.7-T*.80),fy*15.7);
  float o=o1*.8+o2*.7+o3*.55,pr=clamp(z/H,0.,1.);
  vec2 m=vec2(p.x+o*(.012+.16*z),z*(1.06+.60*o));
  c=ciel(m,r,sy,L,.003+.06*z)*mix(vec3(.80),D*.26+.06,pow(pr,.55));
  float larg=.034+z*(.30+.22*N),x=p.x/larg,sente=exp(-x*x),plat=smoothstep(.10,.60,fy*5.);
  float eclat=smoothstep(.10,.40,o1*.55+o2*.85+o3*.85);
  c=ecran(c,mix(D,L,.6)*(.20+.80*N)*sente*(eclat*(1.05-.35*plat)+.16*plat+.05)*exp(-z*2.3));
  c=ecran(c,D*.10*(.4+.6*N)*smoothstep(.12,.42,o)*exp(-abs(p.x)*1.5)*(1.-.5*pr));}
 return ecran(c,mix(D,L,.7)*(.18+.34*N)*exp(-abs(p.y)*190.)*exp(-abs(p.x)*2.2));}`,

// Orage : nuages en volume, éclairs, pluie sur la mer
storm: `float ec(){float k=floor(T/5.5);float t=fract(T/5.5)*5.5;float s=.4+h(vec2(k,1.))*2.6;float d=t-s;return d<0.?0.:exp(-d*7.)+.7*exp(-abs(d-.22)*26.);}
vec3 ciel2(vec2 p,float f,float bx){vec2 q=p*vec2(1.3,2.3)+vec2(T*.018,0.);float w=fb(q);float d=fb(q+w*1.7+vec2(0.,T*.01));float e=fb(q*2.2+d*2.);
 vec3 c=mix(vec3(.010,.014,.034),vec3(.20,.24,.40),smoothstep(.36,.72,d));c=mix(c,vec3(.46,.52,.74),smoothstep(.50,.80,e)*.55*smoothstep(.35,.7,d));c*=.45+1.1*smoothstep(.30,.72,fb(q*3.4+d*3.));c*=.45+.75*smoothstep(0.,.65,p.y);
 float g=exp(-length((p-vec2(bx,.42))*vec2(1.,1.4))*2.9);c+=mix(A,vec3(1.),.35)*f*g*(.35+1.5*smoothstep(.4,.7,e));
 c+=A*(.10+.32*N)*exp(-p.y*13.)*(.6+.6*n(vec2(p.x*3.,1.)));return c;}
vec3 monde(vec2 p,float a){p.x+=M.x*.02;float f=ec()*E;float bx=(h(vec2(floor(T/5.5),7.))-.5)*a*.8;float z=.24;vec3 c;
 if(p.y>z){vec2 q=vec2(p.x,p.y-z);c=ciel2(q,f,bx);float x=bx+(fc(vec2(q.y*7.,floor(T/5.5)))-.5)*.30+(n(vec2(q.y*42.,3.))-.5)*.028;float b=abs(q.x-x);float bo=smoothstep(.62,.50,q.y);c+=vec3(.86,.91,1.)*f*bo*(.0019/(b+.0008)+.018/(b+.03));
  float x2=x+(.5-q.y)*.35*sign(bx)*-1.+(n(vec2(q.y*30.,8.))-.5)*.05;c+=vec3(.8,.87,1.)*f*step(q.y,.36)*step(.14,q.y)*.0009/(abs(q.x-x2)+.0009);}
 else{float d=z-p.y;float k=1./(d+.03);float o=n(vec2(p.x*k*.8+T*.12,k*2.6-T*.9))*.6+n(vec2(p.x*k*2.+T*.2,k*6.-T*1.5))*.4;c=ciel2(vec2(p.x+(o-.5)*.12,d*1.3+(o-.5)*.1),f,bx)*(.28+.5*o);c+=(A*.12+vec3(.8,.87,1.)*f*exp(-abs(p.x-bx)*3.5)*.8)*smoothstep(.60,.85,o);}
 for(int i=0;i<3;i++){float k=float(i);vec2 q=vec2(p.x+p.y*.13,p.y)*vec2(46.+k*30.,2.6+k*.8);q.y+=T*(5.5+k*1.4)+h(vec2(floor(q.x),k))*9.;float r=h(floor(q)+k*7.);vec2 g=fract(q)-.5;c+=vec3(.55,.64,.88)*step(.80,r)*smoothstep(.07,.0,abs(g.x))*smoothstep(.5,.0,abs(g.y))*(.10+.32*f)*(1.-.22*k);}return c;}`,

};
const FIXES = ['amber', 'ember', 'forest', 'ocean', 'violet', 'aurora'];
const hex = s => { s = String(s).trim(); if (s[0] === '#') { const v = parseInt(s.slice(1), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255].map(x => x / 255) } return (s.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(x => x / 255) };

// horizon(canvas, lire) : lire() renvoie { theme, accent, fond, pause, niveau 0..1, marche, h, x, force }
window.horizon = (cv, lire) => {
  let gl = null; try { gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: false }) } catch { }
  if (!gl || window.SANS_WEBGL) { let v; const f = () => { const t = lire().theme || 'amber'; if (t !== v) { v = t; cv.style.background = `#0b0e14 url(/fg/${t}.webp) center/cover` } }; f(); const id = setInterval(f, 400); return { stop() { clearInterval(id) } } } // sans WebGL : la même scène, en image fixe
  const tampon = () => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }; tampon();
  let perdu = false; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); perdu = true }); cv.addEventListener('webglcontextrestored', () => { for (const k in PR) delete PR[k]; tampon(); cv.width = cv.height = 0; perdu = false });
  const PR = {}, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o };
  const programme = nom => { if (PR[nom]) return PR[nom]; const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, TETE + S[nom] + FIN.replace('TEINTE', nom === 'soleil' ? 'false' : 'true'))); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); const o = { p, U: Object.fromEntries('R M T N E H X F O A B P I'.split(' ').map(k => [k, gl.getUniformLocation(p, k)])) };
    return PR[nom] = o };
  const calme = matchMedia('(prefers-reduced-motion:reduce)'); let c = null, id, der = 0, vu = true, nom = null, O = 0, mx = 0, my = 0;
  // Si l'appareil peine, on dessine d'abord moins souvent, puis un peu moins fin, sans descendre sous un pixel d'écran. Dès que ça va mieux, on remonte.
  // Les premières secondes ne comptent pas : la page se charge, tout est lent.
  const NIVEAUX = [[42, 1], [50, 1], [50, .85], [66, .75], [66, .65]]; let cran = 0, pas = 42, ech = 1, repere = 0, images = 0, retards = 0, essais = 0;
  const regler = n => { cran = Math.max(0, Math.min(NIVEAUX.length - 1, n)); [pas, ech] = NIVEAUX[cran] };
  const rythme = (t, ecart) => { if (!repere) { repere = t + 4000; images = retards = 0; return } if (t < repere || ecart > 400) return; images++; if (ecart > pas * 1.75) retards++;
    if (images * pas < 5000) return; const part = retards / images; if (part > .5 && cran < NIVEAUX.length - 1) { regler(cran + 1); repere = t + 1500 } else if (part < .06 && cran > 0 && essais < 4) { essais++; regler(cran - 1); repere = t + 1500 } images = retards = 0 };
  const io = new IntersectionObserver(e => vu = e[0].isIntersecting); io.observe(cv); const bouge = e => { mx = e.clientX / innerWidth * 2 - 1; my = 1 - e.clientY / innerHeight * 2 }; addEventListener('pointermove', bouge, { passive: true });
  const image = t => {
    id = requestAnimationFrame(image); if (document.hidden || cv.hidden || !vu || perdu) { repere = 0; return } const ailleurs = !document.hasFocus(); if (t - der < (ailleurs ? 125 : pas) - 4) return; const ecart = t - der, dt = Math.min(.1, ecart / 1000); der = t;
    if (ailleurs) repere = 0; else rythme(t, ecart); // pendant qu'on travaille dans une autre fenêtre : 8 images par seconde
    const s = lire(), voulu = !s.theme || FIXES.includes(s.theme) || !S[s.theme] ? 'soleil' : s.theme; if (nom === null) nom = voulu; if (nom !== voulu) { repere = 0; O -= dt * 4; if (O <= 0 || calme.matches) { O = 0; nom = voulu; c = null } } else O = Math.min(1, calme.matches ? 1 : O + dt * 1.8);
    const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return; const plein = Math.min(devicePixelRatio || 1, nom === 'soleil' ? 2 : 1.5, Math.sqrt(2.4e6 / (W * H))), k = Math.max(Math.min(1, plein), plein * ech), w = Math.round(W * k), h = Math.round(H * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h } gl.viewport(0, 0, w, h);
    const but = { N: s.niveau, E: s.marche ? 1 : 0, H: s.h ?? .3, X: s.x ?? .5, F: s.force ?? 1, A: hex(s.accent), B: hex(s.fond), P: hex(s.pause), M: s.fixe ? [0, 0] : [mx, my] };
    if (!c || calme.matches) c = but; else { const q = 1 - Math.exp(-dt * 1.9), q2 = 1 - Math.exp(-dt * 4); for (const x in but) c[x] = Array.isArray(but[x]) ? c[x].map((v, i) => v + (but[x][i] - v) * q2) : c[x] + (but[x] - c[x]) * (x === 'N' || x === 'E' ? q : q2) }
    const { p, U } = programme(nom); gl.useProgram(p);
    gl.uniform2f(U.R, w, h); gl.uniform2fv(U.M, c.M); gl.uniform1f(U.T, calme.matches ? 8 : (t / 1000 + 20) % 3600); gl.uniform1f(U.O, O * O * (3 - 2 * O)); for (const x of 'NEHXF') gl.uniform1f(U[x], c[x]); for (const x of 'ABP') gl.uniform3fv(U[x], c[x]); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }; id = requestAnimationFrame(image); return { stop() { cancelAnimationFrame(id); io.disconnect(); removeEventListener('pointermove', bouge); if (!cv.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext() } };
};
}
// Le verre : le bord dévie vraiment ce qui passe derrière (Chrome et Edge). Ailleurs, flou et reflets seulement.
{
  const ok = !!(window.chrome || navigator.userAgentData?.brands?.some(b => /Chromium/.test(b.brand))), NS = 'http://www.w3.org/2000/svg'; let n = 0, svg;
  const carte = (w, h, r, b) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const px = i + .5 - w / 2, py = j + .5 - h / 2, qx = Math.abs(px) - w / 2 + r, qy = Math.abs(py) - h / 2 + r, ax = Math.max(qx, 0), ay = Math.max(qy, 0), l = Math.hypot(ax, ay), dist = r - l - Math.min(Math.max(qx, qy), 0); let nx, ny; if (l > 0) { nx = ax / l; ny = ay / l } else if (qx > qy) { nx = 1; ny = 0 } else { nx = 0; ny = 1 }
      const t = Math.max(0, 1 - dist / b), f = t * t * t, k = (j * w + i) * 4; d.data[k] = 128 - Math.sign(px) * nx * f * 127; d.data[k + 1] = 128 - Math.sign(py) * ny * f * 127; d.data[k + 2] = 128; d.data[k + 3] = 255 }
    x.putImageData(d, 0, 0); return c.toDataURL() };
  const lentille = el => { const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight); if (!w || !h || el._l === w + 'x' + h) return; el._l = w + 'x' + h; const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2), id = el._i ||= 'l' + ++n;
    if (!svg) { svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.position = 'absolute'; svg.setAttribute('aria-hidden', 'true'); document.body.append(svg) }
    document.getElementById(id)?.remove(); const e = +(el.dataset.verre || 46);
    svg.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${carte(w, h, r, Math.min(26, h / 2))}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="${e}" xChannelSelector="R" yChannelSelector="G"/></filter>`);
    el.style.setProperty('--lentille', `url(#${id})`) };
  const vus = new Set(), ro = new ResizeObserver(l => l.forEach(e => lentille(e.target)));
  const chercher = () => { document.querySelectorAll('[data-verre]').forEach(e => { if (!vus.has(e)) { vus.add(e); ro.observe(e) } }); for (const e of vus) if (!e.isConnected) { vus.delete(e); ro.unobserve(e); document.getElementById(e._i)?.remove() } };
  const pret = f => document.readyState === 'loading' ? addEventListener('DOMContentLoaded', f) : f(); if (ok) pret(() => { let p = false; chercher(); new MutationObserver(() => { if (!p) { p = true; requestAnimationFrame(() => { p = false; chercher() }) } }).observe(document.body, { childList: true, subtree: true }) });
  // Le reflet du bord suit le pointeur
  let pris = false, X = 0, Y = 0; if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => { X = e.clientX; Y = e.clientY; if (!pris) { pris = true; requestAnimationFrame(() => { pris = false; document.querySelectorAll('.verre,.lp-verre,.card,.theme-card,.tile-grid,.modal').forEach(v => { const r = v.getBoundingClientRect(); const loin = X < r.left - 200 || X > r.right + 200 || Y < r.top - 200 || Y > r.bottom + 200; if (loin && v._loin !== false) return; v._loin = loin; v.style.setProperty('--mx', X - r.left + 'px'); v.style.setProperty('--my', Y - r.top + 'px') }) }) } }, { passive: true });
}
