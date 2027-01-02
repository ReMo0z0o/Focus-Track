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

// Nuit polaire : rideaux d'aurore, montagnes enneigées, lac
polar: `float crete(float x,float g,float s){return fc(vec2(x*s+g,g))*.62+n(vec2(x*s*7.,g))*.05;}
vec3 haut(vec2 p){float y=p.y;vec3 c=mix(vec3(.02,.07,.11),vec3(.004,.012,.035),smoothstep(0.,.65,y));c+=etoiles(p,70.)*smoothstep(.1,.4,y);
 float f=.62+.80*N;for(int i=0;i<3;i++){float k=float(i);float w=fb(vec2(p.x*.9+k*3.1,T*.035+k))*.34;float base=.02+.13*k+w+.07*sin(p.x*2.4+T*.07+k*2.);float d=y-base;
  float ray=.45+.55*n(vec2(p.x*(34.-k*7.)+w*30.,T*.35+k*9.));float r2=.6+.4*n(vec2(p.x*90.+w*50.,T*.6));
  float v=smoothstep(-.012,.02,d)*exp(-max(d,0.)*(6.5-k*1.2))*ray*r2;vec3 co=mix(vec3(.16,.95,.62),mix(A,vec3(.62,.42,1.),.55),smoothstep(0.,.26,d));c+=co*v*f*(.8-.18*k)*smoothstep(.9,.2,abs(p.x-(k-1.)*.35));}
 vec3 l=vec3(.12,.55,.45)*f;
 float m=crete(p.x,3.,1.7)*.56-.075;if(y<m){float r=fc(vec2(p.x*16.+y*26.,y*30.));c=mix(vec3(.030,.055,.085),vec3(.16,.24,.32)+l*.18,smoothstep(.38,.72,r)*smoothstep(-.02,.16,y));c=mix(c,vec3(.03,.09,.12),smoothstep(m-.12,m-.3,y)*.7);}
 float t=max(pins(p.x,38.,.052,2.),pins(p.x+.013,21.,.075,6.)*smoothstep(.1,.5,abs(p.x)))+.006+.012*n(vec2(p.x*3.,1.));if(y<t)c=vec3(.006,.014,.022);return c;}
vec3 monde(vec2 p,float a){p.x+=M.x*.02;float z=.235;if(p.y>z)return haut(vec2(p.x,p.y-z));float d=z-p.y;float o=(n(vec2(p.x*9./(d+.1),d*95.-T*.5))-.5)*d*.16;vec3 c=haut(vec2(p.x+o,d*1.12+abs(o)*.6))*.55;return c+vec3(.05,.12,.14)*exp(-d*60.);}`,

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

// Feu : flammes réelles derrière une crête de sapins
fire: `vec3 cor(float t){return vec3(1.55*pow(t,1.05),1.18*pow(t,2.5),.75*pow(t,5.5));}
vec3 monde(vec2 p,float a){p.x+=M.x*.02;float f=.55+.6*N;vec2 q=p;q.x+=(n(vec2(p.x*4.,p.y*7.-T*1.1))-.5)*.05*p.y;
 vec3 c=mix(vec3(.11,.030,.012),vec3(.012,.007,.010),smoothstep(0.,.85,p.y));
 float fu=fb(vec2(p.x*1.6-T*.02,p.y*1.9-T*.07)+fb(p*2.+T*.03));c+=vec3(.34,.105,.035)*f*smoothstep(.38,.85,fu)*exp(-p.y*2.1);
 for(int i=0;i<2;i++){float k=float(i);float s=5.2-k*1.7;float l=fb(vec2(q.x*s+k*7.,q.y*s*.62-T*(.62+.2*k)));float l2=fb(vec2(q.x*s*2.3-3.,q.y*s*1.2-T*1.25)+l);float ht=(.30+.20*n(vec2(q.x*2.1+k*5.,T*.13)))*f*(.82+.35*k);float y=(q.y-.15+k*.05)/ht;float v=l*.62+l2*.62-y*.62-.06;v=clamp(v*1.75,0.,1.);c=mix(c,cor(v)*(.62+.4*k),smoothstep(.02,.28,v)*(.75+.2*k));}
 float t1=pins(p.x,15.,.20,1.)+.10+.05*n(vec2(p.x*1.4,2.));if(p.y<t1)c=mix(vec3(.045,.013,.006),vec3(.30,.085,.02)*f,.30*exp(-(t1-p.y)*32.));
 float t2=pins(p.x+.03,8.,.20,5.)+.02+.05*n(vec2(p.x*1.1,9.));if(p.y<t2)c=vec3(.012,.005,.005)+vec3(.20,.05,.01)*exp(-(t2-p.y)*60.)*.4;
 for(int i=0;i<3;i++){float k=float(i);vec2 z=p+vec2(sin(p.y*6.+T*.5+k)*.03,0.);c+=vec3(1.,.50,.14)*f*grains(z+k*3.3,7.+k*6.,vec2(.25,-(-.9-k*.45)),.075)*(1.6-.35*k)*smoothstep(1.05,.25,p.y);}return c;}`,

// Orbite : lever d'étoile derrière une planète
space: `vec3 monde(vec2 p,float a){p.x+=M.x*.03;p.y+=M.y*.012;vec2 q=p-vec2(0.,.5);vec3 c=vec3(.006,.008,.022);
 float w=fb(q*1.7+3.);float ne=fb(q*vec2(1.5,2.3)+w*1.6+vec2(T*.006,0.));float b=exp(-abs(q.y*1.1+q.x*.62-.12+(w-.5)*.35)*4.2);
 c+=mix(vec3(.24,.10,.42),A*.62,smoothstep(.3,.7,w))*smoothstep(.34,.86,ne)*(.30+1.05*b);c+=vec3(.85,.42,.45)*smoothstep(.60,.92,fb(q*3.1+9.))*b*.30;c*=1.-.65*smoothstep(.48,.74,fb(q*4.2+w*2.+21.))*b;
 c+=etoiles(q+M*.004,42.)*1.25+etoiles(q+5.,95.)*.7+etoiles(q+9.,170.)*(.35+b);
 float r=2.05;vec2 o=vec2(0.,-1.80);float d=length(p-o);float st=(p.y-.25);vec2 sp=vec2(0.,.25+.025*N);float l=.18+.95*N;vec3 jo=mix(A,vec3(1.,.93,.82),.55);
 float ds=length(p-sp);if(d>r){float g=d-r;c+=A*exp(-g*30.)*.55*exp(-p.x*p.x*1.1)*l+vec3(.55,.72,1.)*exp(-g*130.)*(.25+.9*exp(-abs(p.x)*2.2)*l);c+=jo*l*(.0032/(ds*ds+.0012)+.11/(ds*7.+.22))*.55;c+=jo*l*.18*exp(-abs(p.y-sp.y)*130.)*exp(-abs(p.x)*2.6);}
 else{float g=r-d;vec2 s=vec2(atan(p.x,p.y-o.y)*6.+T*.0035,d*5.2);float te=fb(s*vec2(1.4,2.4)+4.);float nu=fb(s*vec2(2.,3.6)+te*2.+vec2(T*.008,0.));vec3 sol=mix(vec3(.006,.011,.030),vec3(.022,.030,.050),smoothstep(.46,.54,te));
  float vi=step(.48,te)*pow(n(s*36.),7.)*2.6*smoothstep(.45,.75,fb(s*5.));sol+=vec3(1.,.70,.34)*vi*.75;sol+=vec3(.10,.13,.22)*smoothstep(.46,.8,nu);float j=exp(-g*17.)*exp(-p.x*p.x*2.2)*l;c=sol+A*j*.62+vec3(.6,.78,1.)*exp(-g*85.)*(.16+.8*exp(-abs(p.x)*2.2)*l)+jo*.35*l*smoothstep(.5,.85,nu)*exp(-g*9.)*exp(-p.x*p.x*3.);}
 return c;}`,

// Ville future : skyline dans la brume, anneau de lumière = objectif du jour
future: `vec3 tours(vec2 p,vec3 c){for(int i=0;i<4;i++){float k=float(i);float d=7.5-k*1.55;float x=p.x*d+k*13.7+M.x*(.05+k*.10);float id=floor(x);float e=h(vec2(id,k));float g=fract(x);float ht=(.10+.33*e*e+.05*k*h(vec2(id,k+3.)))*(1.-.10*k)*(.55+.55*smoothstep(0.,.75,abs((id+.5-k*13.7)/d)));float ma=step(.05,g)*step(g,.95);float an=step(abs(g-.5),.012)*step(.72,e);float top=ht+an*.055;
  c=mix(c,vec3(.016,.085,.115)+A*.035,.34*smoothstep(.36,0.,p.y));
  if(p.y<top&&ma>.5){vec3 co=mix(vec3(.010,.024,.038),vec3(.004,.008,.015),k/3.);if(p.y<ht){vec2 f=vec2(g*(9.+3.*e),p.y*(118.-k*22.));vec2 w=floor(f);float al=step(.66+.12*k*.4,h(w+id*7.+k*31.));vec2 r=fract(f);float fe=step(.22,r.x)*step(r.x,.80)*step(.28,r.y)*step(r.y,.74);vec3 cw=mix(vec3(1.,.72,.40),A,step(.42,h(w*1.7+id)));float sc=.5+.5*sin(T*.3+h(w)*90.);co+=cw*al*fe*(.16+.16*k)*(.65+.35*sc);
    float bo=smoothstep(.035,.0,abs(g-.055))+smoothstep(.035,.0,abs(g-.945));co+=mix(A,vec3(1.,.25,.62),step(.55,h(vec2(id,k+8.))))*bo*step(.60,h(vec2(id,k+5.)))*.42;co+=A*.30*smoothstep(.006,.0,ht-p.y);}else co+=vec3(1.,.2,.2)*step(ht+.049,p.y)*(.5+.5*sin(T*2.+e*20.));c=co;}}return c;}
vec3 scn(vec2 p){vec3 c=mix(vec3(.030,.135,.175),vec3(.006,.013,.030),smoothstep(0.,.62,p.y));c+=vec3(.30,.05,.22)*exp(-p.y*7.)*.55;c+=A*.10*smoothstep(.45,.85,fb(vec2(p.x*1.6+T*.01,p.y*5.)))*smoothstep(.6,.1,p.y);c+=etoiles(p,80.)*smoothstep(.3,.7,p.y)*.6;
 vec2 q=p-vec2(0.,.37);float r=length(q);float an=atan(q.x,q.y)/6.28318;an=an<0.?an+1.:an;float s=step(an,N);float d=abs(r-.335);c+=A*(s*max(.0030/(d+.0016)-.022,0.)*1.05+(.03+.045*N)*exp(-d*16.)+(1.-s)*.16*smoothstep(.0024,.0006,d));
 for(int i=0;i<3;i++){float k=float(i);float y=.36+.10*k;float x=fract(p.x*.32*(mod(k,2.)*2.-1.)+T*(.018+.008*k)+k*.37);c+=mix(vec3(1.,.35,.3),vec3(.8,.95,1.),mod(k,2.))*smoothstep(.0016,.0003,abs(p.y-y-.01*sin(p.x*3.)))*smoothstep(.06,.0,abs(x-.5))*.8;}
 return tours(p,c);}
vec3 monde(vec2 p,float a){float z=.215;if(p.y>z)return scn(vec2(p.x,p.y-z));float d=z-p.y;float o=n(vec2(p.x*7./(d+.12),d*70.-T*.35));vec3 c=scn(vec2(p.x+(o-.5)*d*.22,d*1.5+(o-.5)*.03));return c*(.62-1.2*d)+A*.10*exp(-d*70.);}`,

// Abysses : la lumière descend, neige marine
abyss: `vec3 monde(vec2 p,float a){vec2 q=p+M*vec2(.012,.006);float l=.55+.65*N;vec3 c=mix(vec3(.004,.020,.040),vec3(.015,.165,.215)*l,pow(clamp(q.y,0.,1.),1.55));c+=vec3(.10,.55,.58)*l*.30*exp(-length((q-vec2(-.12,1.1))*vec2(.9,1.2))*2.2);
 vec2 v=q-vec2(-.16,1.32);float an=atan(v.x,-v.y);float r=n(vec2(an*11.+T*.05,1.))*.5+n(vec2(an*24.-T*.07,4.))*.32+n(vec2(an*52.+T*.11,7.))*.18;c+=vec3(.22,.80,.82)*l*pow(r,3.)*1.25*exp(-length(v)*1.25);
 float ca=0.;for(int i=0;i<2;i++){float k=float(i);vec2 s=vec2(q.x*4./(1.3-q.y*.7),q.y*9.)+k*5.;ca+=pow(1.-abs(2.*n(s+vec2(T*.16,T*.10)*(1.-2.*k))-1.),7.);}c+=vec3(.30,.95,.90)*ca*.085*l*smoothstep(.62,1.05,q.y);
 for(int i=0;i<3;i++){float k=float(i);float y=.215-.062*k+.11*fc(vec2(q.x*(1.7+k*.6)+k*6.+M.x*.05*k,k));if(q.y<y){vec3 co=mix(vec3(.010,.066,.090),vec3(.003,.014,.026),k/2.);co*=.7+.7*fc(q*vec2(24.,40.)+k);c=mix(co,c,.30*(1.-k*.3));c+=vec3(.10,.45,.46)*l*.10*exp(-(y-q.y)*60.);}}
 c+=vec3(.60,.92,.92)*(grains(q,10.,vec2(.05,-.07),.035)*.55+grains(q+3.,18.,vec2(.09,-.05),.04)*.32+grains(q+7.,4.,vec2(.03,-.05),.09)*.16);return c;}`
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
