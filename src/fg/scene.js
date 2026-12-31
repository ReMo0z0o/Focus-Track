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

// Sakura : lune, montagne, brume, lac, branches en fleurs
sakura: `vec3 haut(vec2 p,float a){vec3 c=mix(vec3(.36,.17,.27),vec3(.055,.032,.075),smoothstep(0.,.62,p.y));vec2 l=vec2(a*.27,mix(.13,.52,N));float d=length(p-l);float r=.088;float cr=fb((p-l)*14.+4.);c+=vec3(1.,.72,.72)*(.34*exp(-d*5.)+.13*exp(-d*1.8));c=mix(c,vec3(1.,.90,.85)*(.80+.24*cr),smoothstep(r+.0018,r-.0018,d));
 float br=fb(vec2(p.x*1.2+T*.012,p.y*7.));c=mix(c,vec3(.52,.27,.38),smoothstep(.45,.85,br)*.38*exp(-p.y*3.5));
 float f=abs(p.x+.24);float m=.37-pow(f,.78)*.62+.010*n(vec2(p.x*38.,1.));m=min(m,.325+.012*n(vec2(p.x*50.,4.)));if(p.y<m){float ne=smoothstep(.205+.055*n(vec2(p.x*30.,3.)),.27,p.y);float gr=fc(vec2(p.x*22.,p.y*9.));c=mix(vec3(.125,.080,.150),vec3(.74,.58,.66)*(.72+.42*gr),ne);c=mix(vec3(.40,.21,.31),c,smoothstep(0.,.20,p.y));}
 for(int i=0;i<3;i++){float k=float(i);float y=.115-.034*k+.075*fc(vec2(p.x*(2.+k)+k*9.,k));if(p.y<y){vec3 co=mix(vec3(.29,.145,.235),vec3(.060,.034,.072),(k+.6)/2.6);c=mix(co,vec3(.46,.25,.35),.55*smoothstep(y-.012,y-.09,p.y)*(1.-k*.3));}}
 float t=pins(p.x,34.,.036,7.)+.004;if(p.y<t)c=vec3(.045,.026,.055);return c;}
float petale(vec2 p,float d,float v,float s,float fl){p=p*d+vec2(-T*v*.45,T*v);vec2 k=floor(p);float e=h(k);if(e<.70)return 0.;vec2 f=fract(p)-.5-(vec2(h(k+2.),h(k+4.))-.5)*.5-vec2(sin(T*1.1+e*40.)*.12,0.);float w=T*(e-.5)*2.4+e*30.;f=mat2(cos(w),sin(w),-sin(w),cos(w))*f;f.y*=1.5+1.3*sin(T*1.4+e*70.);return smoothstep(s,s*(1.-fl),length(f+vec2(0.,f.x*f.x*3.)));}
vec3 monde(vec2 p,float a){float z=.20;vec3 c;if(p.y>z)c=haut(vec2(p.x+M.x*.012,p.y-z),a);else{float d=z-p.y;float o=n(vec2(p.x*8./(d+.1),d*80.-T*.4));c=haut(vec2(p.x+(o-.5)*d*.2,d*1.35+(o-.5)*.02),a)*.72;c+=vec3(.9,.55,.6)*.10*exp(-d*40.);}
 vec2 u=vec2(p.x/a+.5,p.y);u.x+=M.x*-.012+.0035*sin(T*.6+p.y*4.);u.y+=.004*sin(T*.8+p.x*5.);vec4 b=texture2D(I,vec2((u.x-.5)*min(1.,a/1.6)*(a<1.?1.5:1.)+(a<1.?.27:.5),u.y));c=c*(1.-b.a)+b.rgb*(.72+.35*N);
 c=mix(c,vec3(1.,.74,.82),petale(p,5.5,.22,.085,.35)*.95);c=mix(c,vec3(1.,.70,.80),petale(p+4.,9.,.34,.08,.4)*.8);c=mix(c,vec3(1.,.66,.78),petale(p+8.,2.3,.15,.10,.9)*.42);return c;}`,

// Rue : mur de briques, ton tag « Locked in », lampe et sol mouillé. Le pointeur est une lampe torche.
street: `vec4 mur(vec2 p,out vec3 no){vec2 b=p*vec2(8.6,25.);float l=floor(b.y);b.x+=mod(l,2.)*.5;vec2 k=floor(b),f=fract(b);float e=h(k);vec2 bo=min(f,1.-f)*vec2(1./8.6,1./25.);float us=fc(p*60.)*.0030+n(p*22.)*.0016;float d=min(bo.x,bo.y)-us;float br=smoothstep(.0004,.0032,d);float g=fc(p*vec2(150.,170.));float ta=fb(p*2.6+4.);
 vec3 c=mix(vec3(.235,.150,.125),vec3(.135,.092,.088),e);c=mix(c,vec3(.30,.225,.19),step(.86,e)*.8);c*=.66+.62*g;c=mix(vec3(.20,.185,.175)*(.6+.6*g),c,br);c*=.55+.75*ta;
 float q=.0012;float gx=fc((p+vec2(q,0.))*vec2(150.,170.))-g,gy=fc((p+vec2(0.,q))*vec2(150.,170.))-g;vec2 ar=(f-.5);vec2 bi=vec2(smoothstep(.0045,.0,1.*bo.x-us)*sign(ar.x),smoothstep(.0045,.0,bo.y-us)*sign(ar.y));no=normalize(vec3(bi*.85-vec2(gx,gy)*1.5+vec2(e-.5,h(k+3.)-.5)*.13,1.));return vec4(c,br);}
#define X9 step(.99,F)
vec3 eclaire(vec2 p,float a){vec3 no;vec4 m=mur(p,no);vec3 al=m.rgb;float L=min(1.36,a*.98);vec2 u=(p-vec2(0.,.55))/vec2(L,L*.5)+.5;
 vec2 u2=u;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 t=texture2D(I,u);float us=smoothstep(.16,.42,fc(p*36.)+.22*m.a);al=mix(al,t.rgb/max(t.a,.01)*(.72+.42*fc(p*90.))*mix(1.,.46,X9*smoothstep(1.,.35,length((p-vec2(0.,.60))/vec2(.66,.33)))),t.a*(.55+.45*m.a)*us*.96);}
 vec3 c=al*vec3(.030,.036,.058);float ba=.012*sin(T*.7);vec3 P0=vec3(p,0.);
 float on=(.62+.55*N)*(.97+.03*step(.02,h(vec2(floor(T*13.),2.))));
 vec3 l1=vec3(ba,1.04,.30);vec3 v=l1-P0;float d=length(v);v/=d;float co=smoothstep(.40,.86,dot(normalize(vec3(p.x-ba,p.y-1.04,-.34)),normalize(vec3(ba*6.,-1.,-.42))));vec3 r=reflect(vec3(0,0,-1),no);
 c+=al*vec3(1.,.70,.40)*on*max(dot(no,v),0.)*(1.15*co+.10)/(d*d*2.2+.42);c+=vec3(1.,.75,.5)*on*co*pow(max(dot(r,v),0.),18.)*.16;
 vec3 l2=vec3(a*.56,.66,.22);v=l2-P0;d=length(v);v/=d;c+=al*vec3(.10,.75,1.)*1.15*max(dot(no,v),0.)/(d*d*9.+.22)*(.93+.07*sin(T*31.)*step(.97,h(vec2(floor(T*3.),5.))));
 vec3 l3=vec3(-a*.56,.50,.24);v=l3-P0;d=length(v);v/=d;c+=al*A*1.25*max(dot(no,v),0.)/(d*d*9.+.24);
 vec3 lp=vec3(M.x*a*.5,.5+M.y*.5,.26);v=lp-P0;d=length(v);v/=d;c+=al*vec3(1.,.95,.86)*max(dot(no,v),0.)*smoothstep(.40,.0,length(p-lp.xy))*1.05;return c;}
vec3 monde(vec2 p,float a){float z=.185;vec3 c;if(p.y>z)c=eclaire(p,a)*(.55+.45*smoothstep(z,z+.06,p.y));else{float d=z-p.y;float k=1./(d+.10);vec2 s=vec2(p.x*k,k*3.);float g=fc(s*14.);float fl=smoothstep(.42,.60,fb(s*.9+3.));float o=(fc(vec2(s.x*3.+T*.05,s.y*5.))-.5);vec3 re=eclaire(vec2(p.x*(1.-d*.2)+o*.035*(1.6-fl),z+d*1.7+o*.05*(1.6-fl)),a);vec3 as=vec3(.020,.021,.026)*(.4+1.3*g);as+=vec3(1.,.70,.42)*.055*exp(-p.x*p.x*5.)*(.4+1.2*g)*(.6+.6*N);c=mix(as+re*.30,re*.92,fl);c*=smoothstep(0.,.010,d)*.92+.08;
  vec2 g2=vec2(p.x*k*2.2,k*2.2);vec2 id=floor(g2);float t=fract(T*.55+h(id)*7.);float rr=length(fract(g2)-.5);c+=vec3(.55,.62,.75)*.12*fl*step(.55,h(id+floor(T*.55+h(id)*7.)))*smoothstep(.045,.0,abs(rr-t*.42))*(1.-t);}
 c+=vec3(1.,.72,.42)*(.5+.5*N)*.055*smoothstep(.36+.0,.0,abs(p.x)/(1.18-p.y+.05))*smoothstep(.1,1.,p.y)*(.6+.7*fb(vec2(p.x*3.+T*.05,p.y*3.-T*.06)));
 c+=vec3(1.,.86,.62)*.0011/(length((p-vec2(0.,1.0))*vec2(.35,1.))*length((p-vec2(0.,1.0))*vec2(.35,1.))+.0012)*(.5+.5*N);
 c+=vec3(1.,.8,.55)*grains(p,15.,vec2(.12,-.10),.035)*smoothstep(.3,.0,abs(p.x))*.5;return c*1.12;}`,

// Antre du dragon : grotte, rivière de lave, trésor
dragon: `vec3 monde(vec2 p,float a){vec2 q=p+M*vec2(.02,.01);float l=.55+.6*N;float w=fb(q*2.6);float ro=fb(q*vec2(4.,3.)+w*2.4);float r2=fb(q*15.+w*3.);
 vec3 c=mix(vec3(.030,.014,.016),vec3(.145,.062,.052),smoothstep(.32,.78,ro));c*=.55+.75*r2;float gl=exp(-q.y*2.7);c+=vec3(.95,.22,.05)*gl*l*(.10+.42*smoothstep(.35,.75,ro))*.55;
 vec2 o=q-vec2(0.,.62);float ou=length(o*vec2(.62,1.))+(.5-fb(vec2(atan(o.x,o.y)*2.2,3.)))*.30;c=mix(c,vec3(.075,.020,.020)+vec3(.85,.20,.06)*l*.20*fb(q*3.-vec2(0.,T*.05)),smoothstep(.40,.26,ou));
 for(int i=0;i<3;i++){float k=float(i);float s=6.+k*4.;float x=q.x*s+k*5.+M.x*k*.15;float id=floor(x);float e=h(vec2(id,k));float g=abs(fract(x)-.5);float b=1.02-(.07+.22*e*(1.-k*.16))*(1.-smoothstep(0.,.5,g))-.035*fc(vec2(q.x*20.,k));if(q.y>b){c=mix(vec3(.050,.022,.022),vec3(.012,.006,.008),k/2.)*(.6+.8*r2);c+=vec3(1.,.26,.06)*l*.10*exp(-(q.y-b)*26.)*(.4+r2);}}
 float y=.235+.035*fc(vec2(q.x*2.4,2.));float m=.115+.105*exp(-pow((abs(q.x)-a*.36)*3.3,2.))+.018*fc(vec2(q.x*13.,5.));
 if(q.y<y){float d=y-q.y;float k=1./(d+.10);vec2 s=vec2(q.x*k*.55,k*1.4);float la=fb(s*2.2+vec2(T*.05,T*.03));float fi=abs(la-.48);float ch=smoothstep(.10,.0,fi);c=vec3(.050,.016,.012)*(.5+la)+vec3(1.45,.42,.07)*ch*l+vec3(1.,.75,.30)*smoothstep(.035,.0,fi)*l;c+=vec3(.9,.22,.05)*.10*l;}
 c+=vec3(1.,.32,.07)*l*.42*exp(-abs(q.y-y)*24.);
 if(q.y<m){float d=m-q.y;c=vec3(.10,.045,.010);for(int j=0;j<4;j++){float J=float(j);float an=J*1.3+.4;vec2 g=mat2(cos(an),sin(an)*.55,-sin(an),cos(an))*q*vec2(1.,1.5)*(40.+J*9.)+J*7.3;vec2 id=floor(g);float e=h(id+J*13.);if(e<.38)continue;vec2 f=fract(g)-.5-(vec2(h(id+2.),h(id+5.))-.5)*.42;float in1=.30+.25*h(id+8.);vec2 fo=vec2(f.x,f.y/in1*.55);float rr=length(fo);float pi=smoothstep(.40,.34,rr);float bo=smoothstep(.10,.0,abs(rr-.33));float lu=.30+.95*pow(h(id+11.),1.6);float br=pow(.5+.5*sin(T*(.4+e)+e*90.+M.x*4.),18.);vec3 or=mix(vec3(.42,.20,.04),vec3(1.,.66,.20),lu);vec3 p2=or*lu*(.35+.45*l)*(.75+.5*f.y)+vec3(1.,.82,.48)*bo*.30*lu+vec3(1.,.92,.70)*br*step(.8,e)*.9;c=mix(c,p2,pi);c*=1.-.45*smoothstep(.52,.36,length(fo+vec2(.05,.07)))*(1.-pi);}c*=.35+.95*exp(-d*7.5);c+=vec3(1.,.42,.10)*exp(-d*70.)*.42*l;}
 for(int i=0;i<2;i++){float k=float(i);c+=vec3(1.,.42,.12)*l*grains(q+k*2.7,8.+k*7.,vec2(.12,.7+k*.3),.06)*smoothstep(1.,.15,q.y)*1.5;}return c;}`,

// Jungle : clairière au lever du jour, brume, rayons, feuillage au premier plan
jungle: `vec3 monde(vec2 p,float a){vec2 q=p+vec2(M.x*.01,0.);float l=.55+.65*N;vec2 s=vec2(.10,.95);vec3 c=mix(vec3(.050,.115,.070),vec3(.24,.40,.22)*l,exp(-length((q-s)*vec2(.95,1.15))*2.1));
 for(int i=0;i<5;i++){float k=float(i);float d=3.6+k*.35;float x=q.x*(d-k*.45)+k*3.7+M.x*(.03+k*.05);x+=(n(vec2(q.y*3.,k))-.5)*.16;float id=floor(x);float e=h(vec2(id,k));float g=abs(fract(x)-.5-(e-.5)*.4);float la=(.055+.075*e)*(1.+.9*exp(-q.y*7.));float t=smoothstep(la+.012,la,g)*step(.30,e);vec3 co=mix(vec3(.135,.235,.150)*l,vec3(.012,.030,.020),(k+.4)/4.6);co*=.72+.5*fc(vec2(x*26.,q.y*8.));c=mix(c,co,t*(.55+.45*k/4.));
  float fe=fb(vec2(q.x*(3.4+k*.5)+k*9.+M.x*k*.03,q.y*3.6+k));float ca=smoothstep(.0,.13,q.y+fe*.62-1.02+k*.022);float so=smoothstep(.0,.05,.10+.045*k*.35+fe*.17-q.y-.02*k);c=mix(c,co*(.75+.7*fc(q*46.+k)),max(ca,so*.95)*(.6+.4*k/4.));c+=vec3(.20,.34,.20)*l*(1.-k/5.)*.105*fb(vec2(q.x*2.+T*.02+k,q.y*3.))*smoothstep(.75,.05,q.y);}
 vec2 v=q-s-vec2(0.,.22);float an=atan(v.x,-v.y);float ra=pow(n(vec2(an*13.+T*.03,2.))*.6+n(vec2(an*31.-T*.05,5.))*.4,2.6);c+=vec3(.72,.92,.45)*l*ra*.95*exp(-length(v)*1.35)*smoothstep(1.1,.2,length(v));
 vec2 u=vec2(p.x/a+.5,p.y);u.x+=-M.x*.016+.003*sin(T*.5+p.y*3.);u.y+=.003*sin(T*.7+p.x*4.);vec4 b=texture2D(I,vec2((u.x-.5)*(a<1.?.72:1.)+.5,u.y));c=c*(1.-b.a)+b.rgb*(.75+.4*N);
 float g=grains(p,7.,vec2(.06,.03),.045);c+=vec3(.86,1.,.42)*g*(1.1+.7*sin(T*2.+p.x*20.))+vec3(.5,.7,.2)*grains(p,7.,vec2(.06,.03),.16)*.22;return c;}`,

// Abysses : la lumière descend, neige marine
abyss: `vec3 monde(vec2 p,float a){vec2 q=p+M*vec2(.012,.006);float l=.55+.65*N;vec3 c=mix(vec3(.004,.020,.040),vec3(.015,.165,.215)*l,pow(clamp(q.y,0.,1.),1.55));c+=vec3(.10,.55,.58)*l*.30*exp(-length((q-vec2(-.12,1.1))*vec2(.9,1.2))*2.2);
 vec2 v=q-vec2(-.16,1.32);float an=atan(v.x,-v.y);float r=n(vec2(an*11.+T*.05,1.))*.5+n(vec2(an*24.-T*.07,4.))*.32+n(vec2(an*52.+T*.11,7.))*.18;c+=vec3(.22,.80,.82)*l*pow(r,3.)*1.25*exp(-length(v)*1.25);
 float ca=0.;for(int i=0;i<2;i++){float k=float(i);vec2 s=vec2(q.x*4./(1.3-q.y*.7),q.y*9.)+k*5.;ca+=pow(1.-abs(2.*n(s+vec2(T*.16,T*.10)*(1.-2.*k))-1.),7.);}c+=vec3(.30,.95,.90)*ca*.085*l*smoothstep(.62,1.05,q.y);
 for(int i=0;i<3;i++){float k=float(i);float y=.215-.062*k+.11*fc(vec2(q.x*(1.7+k*.6)+k*6.+M.x*.05*k,k));if(q.y<y){vec3 co=mix(vec3(.010,.066,.090),vec3(.003,.014,.026),k/2.);co*=.7+.7*fc(q*vec2(24.,40.)+k);c=mix(co,c,.30*(1.-k*.3));c+=vec3(.10,.45,.46)*l*.10*exp(-(y-q.y)*60.);}}
 c+=vec3(.60,.92,.92)*(grains(q,10.,vec2(.05,-.07),.035)*.55+grains(q+3.,18.,vec2(.09,-.05),.04)*.32+grains(q+7.,4.,vec2(.03,-.05),.09)*.16);return c;}`
};
const alea = g => () => { g |= 0; g = g + 0x6d2b79f5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const toile = f => { const c = document.createElement('canvas'); c.width = 2048; c.height = 1280; const x = c.getContext('2d'); f(x, 2048, 1280); return c };
const TEX = {
  street: '/tag-locked-in.webp',
  sakura: () => toile((x, W, H) => { const r = alea(5), F = []; x.lineCap = 'round';
    const br = (px, py, a, l, w, k) => { if (w < 1.1) return; const n = 7; let X = px, Y = py; for (let i = 0; i < n; i++) { a += (r() - .5) * .30; const X2 = X + Math.cos(a) * l / n, Y2 = Y + Math.sin(a) * l / n; const g = x.createLinearGradient(X, Y - w, X, Y + w); g.addColorStop(0, '#6b4550'); g.addColorStop(.45, '#2c1a24'); g.addColorStop(1, '#130b12'); x.strokeStyle = g; x.lineWidth = w * (1 - i / n * .45); x.beginPath(); x.moveTo(X, Y); x.lineTo(X2, Y2); x.stroke(); X = X2; Y = Y2; if (w < 11 && r() < .30) F.push([X + (r() - .5) * 24, Y + (r() - .5) * 20, w]); if (k && i > 0 && r() < .46) br(X, Y, a + (r() < .5 ? -1 : 1) * (.45 + r() * .55), l * (.46 + r() * .22), w * .52, k - 1) } if (k) br(X, Y, a, l * .66, w * .56, k - 1); else if (r() < .75) F.push([X, Y, w]) };
    br(-30, 210, .02, 400, 32, 3); br(-20, 30, .34, 250, 18, 2); br(W + 30, 90, Math.PI - .16, 300, 24, 3);
    const fl = (X, Y, s, o) => { x.save(); x.translate(X, Y); x.rotate(r() * 6.3); x.scale(1, .72 + r() * .28); x.globalAlpha = o; const t = r(); for (let i = 0; i < 5; i++) { x.rotate(Math.PI * .4); const g = x.createRadialGradient(0, -s * .15, 0, 0, -s * .6, s); g.addColorStop(0, '#d65f86'); g.addColorStop(.38, t > .5 ? '#f3a7bf' : '#eb91ae'); g.addColorStop(1, t > .5 ? '#ffe6ec' : '#ffd0dc'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-s * .62, -s * .35, -s * .52, -s * 1.02, -s * .10, -s * .98); x.lineTo(0, -s * .86); x.lineTo(s * .10, -s * .98); x.bezierCurveTo(s * .52, -s * 1.02, s * .62, -s * .35, 0, 0); x.fill() } x.fillStyle = '#8f2f52'; x.beginPath(); x.arc(0, 0, s * .12, 0, 7); x.fill(); x.strokeStyle = '#ffe9b0'; x.lineWidth = s * .035; for (let i = 0; i < 7; i++) { x.rotate(.9); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -s * .34); x.stroke() } x.restore() };
    x.shadowColor = 'rgba(40,10,30,.55)'; x.shadowBlur = 9; x.shadowOffsetY = 4; for (const [X, Y] of F) for (let i = 0; i < 4; i++) fl(X + (r() - .5) * 52, Y + (r() - .5) * 44, 11 + r() * 15, .92 + r() * .08) }),
  jungle: () => toile((x, W, H) => { const r = alea(11);
    const plan = (fl, dessin) => { const c = document.createElement('canvas'); c.width = W / 2; c.height = H / 2; const y = c.getContext('2d'); y.scale(.5, .5); dessin(y); x.filter = fl ? `blur(${fl}px)` : 'none'; x.drawImage(c, 0, 0, W, H); x.filter = 'none' };
    const fronde = (x, px, py, a, l, c) => { x.save(); x.translate(px, py); x.rotate(a); const n = 22, cb = (.022 + r() * .022) * (r() < .5 ? 1 : -1); let X = 0, Y = 0, t = 0; const P = []; for (let i = 0; i <= n; i++) { P.push([X, Y, t]); t += cb; X += Math.cos(t) * l / n; Y += Math.sin(t) * l / n }
      const g = x.createLinearGradient(0, 0, l, 0); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); x.fillStyle = g; x.beginPath(); P.forEach(([X, Y, t], i) => { const k = i / n, q = l * .36 * Math.sin(Math.PI * (.12 + k * .86)) * (.9 + r() * .2); for (const s of [-1, 1]) { const w = t + s * (1.05 - k * .5), cx = Math.cos(w), sx = Math.sin(w), pt = (u, v) => [X + u * cx - v * sx, Y + u * sx + v * cx]; x.moveTo(X, Y); x.quadraticCurveTo(...pt(q * .45, -l * .022), ...pt(q, l * .012 * s)); x.quadraticCurveTo(...pt(q * .45, l * .024), X, Y) } }); x.fill(); x.strokeStyle = c[1]; x.lineWidth = l * .008; x.beginPath(); P.forEach(([X, Y], i) => i ? x.lineTo(X, Y) : x.moveTo(X, Y)); x.stroke(); x.restore() };
    const A = ['#0a1c12', '#1f4a2a'], B = ['#050f0a', '#0f2a18'], C = ['#020705', '#06120b'];
    plan(0, y => { for (let i = 0; i < 8; i++) { fronde(y, -40 + r() * 120, H * (.55 + r() * .5), -.9 + r() * .9, 380 + r() * 200, A); fronde(y, W + 40 - r() * 120, H * (.55 + r() * .5), Math.PI + .9 - r() * .9, 380 + r() * 200, A) } });
    plan(3, y => { for (let i = 0; i < 6; i++) { fronde(y, -60 + r() * 100, -20 + r() * 160, .2 + r() * .9, 420 + r() * 180, B); fronde(y, W + 60 - r() * 100, -20 + r() * 160, Math.PI - .2 - r() * .9, 420 + r() * 180, B) } for (let i = 0; i < 9; i++) fronde(y, W * i / 8, H + 60, -Math.PI / 2 + (r() - .5) * 1.5, 230 + r() * 160, B) });
    plan(12, y => { for (let i = 0; i < 4; i++) { fronde(y, -90, H * (.75 + r() * .4), -.8 + r() * .6, 640, C); fronde(y, W + 90, H * (.75 + r() * .4), Math.PI + .8 - r() * .6, 640, C) } }) })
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
    if (TEX[nom]) { o.t = gl.createTexture(); const poser = im => { gl.bindTexture(gl.TEXTURE_2D, o.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v) }; if (typeof TEX[nom] === 'string') { const vide = document.createElement('canvas'); vide.width = vide.height = 1; poser(vide); const im = new Image; im.onload = () => poser(im); im.src = TEX[nom] } else poser(TEX[nom]()) }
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
    const { p, U, t: tx } = programme(nom); gl.useProgram(p); if (tx) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx); gl.uniform1i(U.I, 0) }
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
