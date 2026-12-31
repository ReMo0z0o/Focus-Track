// @ts-nocheck
// L'emblème de grade en 3D : cadre de métal, plaque émaillée guillochée, flamme de verre taillé.
// Six coins, six grades : chaque grade gagné allume un coin de plus.
// Trois séries : 0 les médailles, 1 fidèle aux emblèmes d'origine, 2 verre.
// embleme(canvas, lire) : lire() renvoie { niveau 0..5, rx, ry (degrés), verrou }
window.embleme = (cv, lire, option = {}) => {
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: !!option.pose }); if (!gl) return null;
  const MEDAILLE = `precision highp float;uniform vec2 R;uniform float T,K,V;uniform vec2 G;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(.8,.6,-.6,.8)*p*2.03+17.;a*=.5;}return s;}
float hx(vec2 p,float r){p=abs(p.yx);const vec3 k=vec3(-.8660254,.5,.5773503);p-=2.*min(dot(k.xy,p),0.)*k.xy;p-=vec2(clamp(p.x,-k.z*r,k.z*r),r);return length(p)*sign(p.y);}
float ex(float d,float z,float e){vec2 w=vec2(d,abs(z)-e);return min(max(w.x,w.y),0.)+length(max(w,0.));}
float pli(vec3 p,float o){float s=6.2831853/9.;float a=atan(p.x,p.z)+o*s*.5;a=mod(a+s*.5,s)-s*.5;return length(p.xz)*cos(a);}
float sg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,c=b-a;return length(q-c*clamp(dot(q,c)/dot(c,c),0.,1.));}
float lgo(vec2 p){vec2 q=vec2(-p.x,-p.y)*70.+vec2(33.,32.5);float d=min(sg(q,vec2(51.,13.),vec2(25.,13.)),min(sg(q,vec2(15.,23.),vec2(15.,52.)),sg(q,vec2(15.,33.),vec2(35.,33.))));vec2 c=q-vec2(25.,23.);if(c.x<0.&&c.y<0.)d=min(d,abs(length(c)-10.));return (d-5.25)/70.;}
float pnt(vec2 p){vec2 q=vec2(-p.x,-p.y)*70.+vec2(33.,32.5);return (length(q-vec2(50.5,33.))-5.5)/70.;}
float gem(vec3 p){p.z*=1.45;float x=pli(p,0.),y=pli(p,1.),d=dot(vec2(x,p.y),vec2(.893,.450))-.212;d=max(d,dot(vec2(y,p.y),vec2(.940,.341))-.232);d=max(d,dot(vec2(x,p.y),vec2(.982,-.190))-.297);d=max(d,dot(vec2(y,p.y),vec2(.830,-.558))-.352);d=max(d,dot(vec2(x,p.y),vec2(.470,-.883))-.402);return d*.68;}
vec2 mn(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec2 sc(vec3 p){float o=hx(p.xy,.90);
 float an=max(o,-hx(p.xy,.715));float bi=ex(an,p.z,.125)-.030;bi=max(bi,-ex(abs(hx(p.xy,.806))-.012,abs(p.z)-.17,.022));vec2 r=vec2(bi,1.);
 r=mn(r,vec2(ex(hx(p.xy,.72),p.z,.045),2.));
 if(p.z>0.)r=mn(r,vec2(gem(p-vec3(0.,-.02,.10)),3.));
 float a6=1.0471976;float t=atan(p.x,p.y);float i=floor(t/a6+.5);float w=i*a6;vec2 c=vec2(sin(w),cos(w))*.945;vec3 q=p-vec3(c,sign(p.z)*.150);q.z*=1.35;r=mn(r,vec2((length(q)-.062)*.74,4.));
 float l=length(q.xy);r=mn(r,vec2(length(vec2(l-.070,q.z))-.017,1.));
 if(K>3.5){r=mn(r,vec2(ex(abs(hx(p.xy,1.045))-.012,p.z,.018)-.007,1.));}
 return r;}
vec3 nr(vec3 p){vec2 e=vec2(.0012,-.0012);return normalize(e.xyy*sc(p+e.xyy).x+e.yyx*sc(p+e.yyx).x+e.yxy*sc(p+e.yxy).x+e.xxx*sc(p+e.xxx).x);}
vec3 env(vec3 d,float g){float s=mix(.03,.42,g);vec3 c=mix(vec3(.018,.020,.028),vec3(.10,.105,.13),smoothstep(-.6,1.,d.y));
 c+=vec3(1.,.97,.92)*2.7*smoothstep(s,-s,abs(d.y-.62)-.17)*smoothstep(s,-s,abs(d.x+.12)-.52)*step(-.2,d.z+s);
 c+=vec3(.80,.88,1.)*1.35*smoothstep(s,-s,abs(d.x+.80)-.11)*smoothstep(s,-s,abs(d.y+.05)-.55);
 c+=vec3(1.,.80,.56)*1.1*smoothstep(s,-s,abs(d.x-.80)-.09)*smoothstep(s,-s,abs(d.y-.10)-.62);
 c+=vec3(1.,.72,.42)*.55*smoothstep(s,-s,abs(d.y+.70)-.10);float ba=pow(.5+.5*sin(d.x*9.-d.y*13.+.9),mix(4.,1.6,g));c+=vec3(1.,.95,.88)*smoothstep(.45,1.,d.z)*(.13+.92*ba);return c;}
mat3 rot(vec2 a){float cx=cos(a.x),sx=sin(a.x),cy=cos(a.y),sy=sin(a.y);return mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy)*mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx);}
vec3 metal(){return K<.5?vec3(.40,.375,.36):K<1.5?vec3(.60,.34,.21):K<2.5?vec3(.98,.46,.22):K<3.5?vec3(1.,.62,.20):K<4.5?vec3(1.,.76,.33):vec3(.96,.94,.90);}
vec3 feu(){return K<.5?vec3(1.,.20,.05):K<1.5?vec3(1.,.30,.07):K<2.5?vec3(1.,.35,.05):K<3.5?vec3(1.,.50,.06):K<4.5?vec3(1.,.66,.14):vec3(1.,.90,.66);}
vec4 rendu(vec2 u){mat3 m=rot(G);vec3 ro=vec3(0.,0.,5.2),rd=normalize(vec3(u*1.19,-4.8));vec3 o=ro*m,d=rd*m;float t=3.6;vec2 r;float g=1.;bool ok=false;for(int i=0;i<80;i++){r=sc(o+d*t);g=min(g,r.x);if(r.x<.0007){ok=true;break;}t+=r.x*.92;if(t>6.9)break;}
 if(!ok)return vec4(0.);vec3 p=o+d*t,N=nr(p),M=metal(),F=feu();float pw=.35+.13*K;vec3 c;
 float ru=K<.5?.62:K<1.5?.42:K<2.5?.26:K<3.5?.30:K<4.5?.13:.09;mat3 im=mat3(m[0][0],m[1][0],m[2][0],m[0][1],m[1][1],m[2][1],m[0][2],m[1][2],m[2][2]);
 float oc=clamp(.35+sc(p+N*.10).x*6.5,0.,1.);float av=step(0.,p.z);
 float lu=exp(-length(p-vec3(0.,-.10,.16*av))*3.1)*pw*av;
 if(r.y<1.5||r.y>3.5&&false){vec2 q=p.xy;float a=atan(q.x,q.y);float tx;
  if(K<.5){tx=fb(q*13.+p.z*9.);N=normalize(N+.55*(vec3(fb(q*13.+.05+p.z*9.),fb(q*13.+vec2(0.,.7)+p.z*9.),.5)-vec3(tx,tx,.5)));}
  else if(K<1.5){tx=fb(q*9.+p.z*5.);N=normalize(N+.30*vec3(fb(q*21.)-.5,fb(q*21.+7.)-.5,0.));}
  else{tx=n(vec2(hx(q,.8)*150.,a*3.))*.6+n(vec2(hx(q,.8)*340.,a*7.))*.4;N=normalize(N+(K>3.5?.035:.085)*(tx-.5)*vec3(normalize(q+.001),0.));}
  vec3 W=N*im,V2=-rd;vec3 rf=reflect(rd,W);float fr=pow(1.-max(dot(W,V2),0.),5.);vec3 e=env(rf,ru);c=mix(M,vec3(1.),fr)*e*(.72+.5*tx);c+=M*.055*(.6+.6*W.y);c*=oc;
  if(K<.5){float cr=smoothstep(.045,.0,abs(fb(q*3.6+p.z*2.+3.)-.47));c+=F*cr*.75*(.7+.3*sin(T*1.3+q.x*5.));}
  if(K>.5&&K<1.5){c=mix(c,c*vec3(.55,.80,.66),smoothstep(.55,.75,fb(q*5.+2.))*.55);}
  c+=F*M*lu*.95*max(dot(N,normalize(vec3(0.,-.1,.2)-p)),0.);
 }else if(r.y<2.5){vec2 q=p.xy-vec2(0.,-.12);float a=atan(q.x,q.y),l=length(q);float w=cos(a*36.+sin(l*21.)*1.7);float w2=cos(l*96.);float gu=(av>.5?w*.6+w2*.4:cos(a*24.)*.5+cos(l*70.)*.5);
  N=normalize(N+vec3(normalize(vec2(-q.y,q.x)+.0001)*w*.10+normalize(q+.0001)*w2*.07,0.)*(1.-smoothstep(.0,.05,.04-l)));vec3 W=N*im;vec3 rf=reflect(rd,W);
  vec3 em=mix(vec3(.022,.025,.040),M*.10,.35)*(.8+.35*gu);c=em*.5+env(rf,.30)*mix(vec3(.05),M*.17,.65)*(.55+.55*gu);c+=env(reflect(rd,normalize(vec3(0.,0.,av*2.-1.))*im),.05)*.045;
  if(av<.5){vec2 z=p.xy*1.05;float lo=min(lgo(z),pnt(z));vec2 e=vec2(.004,0.);vec2 g2=vec2(min(lgo(z+e),pnt(z+e))-min(lgo(z-e),pnt(z-e)),min(lgo(z+e.yx),pnt(z+e.yx))-min(lgo(z-e.yx),pnt(z-e.yx)))/.008;vec3 n2=normalize(vec3(g2*smoothstep(-.036,-.004,lo)*.95,-1.))*im;vec3 cp=pnt(z)<lgo(z)?F:M;vec3 re=cp*env(reflect(rd,n2),.14)*.95+cp*.10;c=mix(c*(1.-.55*smoothstep(.06,.0,lo)),re,smoothstep(.004,-.004,lo));}
  c+=F*lu*1.25*(.55+.45*gu)*exp(-l*1.1);c*=mix(.25,1.,oc);
 }else if(r.y<3.5){vec3 q=p-vec3(0.,-.02,.10);vec3 N2=N;float fa=floor((atan(N.x,N.z)+3.2)*4.7),ba=floor(N.y*4.+4.);vec3 W=N2*im,V2=-rd;float fr=.04+.96*pow(1.-max(dot(W,V2),0.),5.);
  vec3 rr=refract(rd,W,.62);vec3 i1=rr*m;float ep=smoothstep(.34,.0,length(q.xy-vec2(0.,-.12)));
  float in1=.5+.5*sin(dot(i1,vec3(7.,11.,5.))*2.6+fa*3.+ba*1.7);float in2=pow(.5+.5*sin(dot(i1,vec3(-13.,5.,9.))*2.1+fa*5.),3.);
  vec3 pr=mix(F*vec3(.92,.50,.34),F,smoothstep(.42,-.10,q.y));float ch=smoothstep(.20,.0,length(vec2(q.x*1.35,q.y+.16)));
  float e2=h(vec2(fa,ba));c=pr*(.07+.42*e2*e2+.80*in1*in2+.16*in1)*(.50+.75*pw);c+=mix(F,vec3(1.,.95,.80),.38)*ch*(.40+1.05*pw)*(.85+.15*sin(T*2.1));c+=F*ep*.25*pw;
  c+=env(reflect(rd,W),.03)*(fr*.9+.12);c+=F*.30*pow(e2,5.);c+=vec3(1.)*pow(max(dot(reflect(rd,W),normalize(vec3(-.35,.75,.55))),0.),70.)*.9;
  if(K<.5)c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.42,.36,.36),.62)+F*ch*.60;
 }else{float a6=1.0471976;float i=mod(floor(atan(p.x,p.y)/a6+.5)+6.,6.);float al=step(i,K+.1);vec3 W=N*im;float fr=.05+.95*pow(1.-max(dot(W,-rd),0.),4.);c=al>.5?F*(.55+1.05*pow(max(dot(W,-rd),0.),2.))+vec3(1.,.95,.85)*.45*pow(max(dot(W,-rd),0.),7.):vec3(.030,.034,.045);c+=env(reflect(rd,W),.05)*(fr+.05);}
 c=c*1.18;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(.95));if(V>.5)c=vec3(dot(c,vec3(.3,.5,.2)))*vec3(.40,.44,.54);return vec4(c,1.);}
void main(){vec4 s=vec4(0.);for(int i=0;i<AA;i++)for(int j=0;j<AA;j++){vec2 q=(gl_FragCoord.xy+(vec2(float(i),float(j))+.5)/float(AA)-.5-R*.5)/R.y*2.;s+=rendu(q);}gl_FragColor=s/float(AA*AA);}`;
  const FIDELE = `precision highp float;uniform vec2 R;uniform float T,K,V,Z,L;uniform vec2 G;
// Z : 0 sans animation, 1 flamme, 2 phare, 3 onde, 4 orbite, 5 crescendo. Les forces montent avec le grade K.
float fla=0.,spa=0.,com=0.,ond=0.,pha=0.,res=0.;
void doser(){float e=K/5.;if(Z<.5)return;if(Z<1.5){fla=.22+.78*e;spa=e;}else if(Z<2.5){pha=pow(e,1.15);fla=.15+.2*e;}else if(Z<3.5){res=.30+.42*e;ond=e;}else if(Z<4.5){com=.22+.78*e;}else{res=.55;fla=step(.5,K)*(.25+.6*e);spa=step(1.5,K)*(.25+.75*e);com=step(2.5,K)*(.35+.55*e);ond=step(3.5,K)*(.45+.45*e);pha=.8*step(4.5,K);}}
float souffle(){return .5+.5*sin(T*(1.5+.25*K));}
float tete(float a){float n=1.+floor(K*.5),v=.55+.24*K,q=0.;for(int i=0;i<3;i++){float k=float(i);if(k>n-.5)break;float d=mod(T*v-a+k*6.2831853/n,6.2831853);q+=exp(-d*(3.4-.30*K))+exp(-(6.2831853-d)*13.);}return q;}
float rayon(float a){float c=abs(cos((a-T*.62)));return .72*pow(c,150.)+.30*pow(c,26.)+.07*pow(c,5.);}
float eclair(){return pow(max(cos(T*1.24),0.),26.);}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float hx(vec2 p,float r){p=abs(p.yx);const vec3 k=vec3(-.8660254,.5,.5773503);p-=2.*min(dot(k.xy,p),0.)*k.xy;p-=vec2(clamp(p.x,-k.z*r,k.z*r),r);return length(p)*sign(p.y);}
float ex(float d,float z,float e){vec2 w=vec2(d,abs(z)-e);return min(max(w.x,w.y),0.)+length(max(w,0.));}
float sg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,c=b-a;return length(q-c*clamp(dot(q,c)/dot(c,c),0.,1.));}
float lgo(vec2 p){vec2 q=vec2(-p.x,-p.y)*70.+vec2(33.,32.5);float d=min(sg(q,vec2(51.,13.),vec2(25.,13.)),min(sg(q,vec2(15.,23.),vec2(15.,52.)),sg(q,vec2(15.,33.),vec2(35.,33.))));vec2 c=q-vec2(25.,23.);if(c.x<0.&&c.y<0.)d=min(d,abs(length(c)-10.));return (d-5.25)/70.;}
float pnt(vec2 p){vec2 q=vec2(-p.x,-p.y)*70.+vec2(33.,32.5);return (length(q-vec2(50.5,33.))-5.5)/70.;}
float go(vec2 s,float r1,float r2,float H){float b=(r1-r2)/H,a=sqrt(1.-b*b);float k=dot(s,vec2(-b,a));return k<0.?length(s)-r1:k>a*H?length(s-vec2(0.,H))-r2:dot(s,vec2(a,b))-r1;}
float gem(vec3 p){if(fla>0.){float m=smoothstep(-.22,.52,p.y);p.x+=fla*m*(.050*sin(p.y*7.5-T*5.2)+.030*sin(p.y*13.-T*8.3));p.y-=fla*m*.045*sin(T*6.1+1.);}p.z*=1.55;return go(vec2(length(p.xz),p.y+.135),.325,.010,.73)*.64;}
vec2 mn(vec2 a,vec2 b){return a.x<b.x?a:b;}
float an(vec3 p){float d=max(hx(p.xy,.80),-hx(p.xy,.655));d=max(d,abs(p.z)-.115);float m=abs(hx(p.xy,.7275));return max(d,(m*.62+abs(p.z)*.78)-.112);}
float NB(){return min(K+1.,5.);}
vec2 sc(vec3 p){vec2 r=vec2(an(p),1.);r=mn(r,vec2(ex(hx(p.xy,.665),p.z+.02,.012),2.));if(p.z>0.)r=mn(r,vec2(gem(p-vec3(0.,.0,.045)),3.));
 float i=clamp(floor(p.x/.125+.5),-2.,2.);r=mn(r,vec2(length(p-vec3(i*.125,-.655+abs(i)*.0722,.115*sign(p.z)))-.027,4.));
 if(K>4.5){vec2 q=p.xy;float a=atan(q.x,q.y);float s=.5235988;float j=floor(a/s+.5)*s;vec2 e=vec2(sin(j),cos(j));vec2 l=vec2(dot(q,vec2(e.y,-e.x)),dot(q,e));float c=cos(mod(j+.5235988,1.0471976)-.5235988);float b=.80/max(c,.8)*1.+.085;float d=max(abs(l.x)-.016*(1.-smoothstep(b,b+.11,l.y)*.8),abs(l.y-b-.055)-.055);r=mn(r,vec2(max(d,abs(p.z)-.012),5.));}
 return r;}
vec3 nr(vec3 p){vec2 e=vec2(.0012,-.0012);return normalize(e.xyy*sc(p+e.xyy).x+e.yyx*sc(p+e.yyx).x+e.yxy*sc(p+e.yxy).x+e.xxx*sc(p+e.xxx).x);}
vec3 env(vec3 d,float g){float s=mix(.03,.42,g);vec3 c=mix(vec3(.05),vec3(.20),smoothstep(-.6,1.,d.y));c+=vec3(1.,.98,.94)*2.4*smoothstep(s,-s,abs(d.y-.60)-.18)*smoothstep(s,-s,abs(d.x+.12)-.55);c+=vec3(1.)*1.1*smoothstep(s,-s,abs(d.x+.78)-.13)*smoothstep(s,-s,abs(d.y)-.6);c+=vec3(1.,.88,.70)*.8*smoothstep(s,-s,abs(d.x-.80)-.10);float ba=pow(.5+.5*sin(d.x*8.-d.y*11.+.9),mix(4.,1.4,g));return c+smoothstep(.4,1.,d.z)*(.24+.62*ba);}
mat3 rot(vec2 a){float cx=cos(a.x),sx=sin(a.x),cy=cos(a.y),sy=sin(a.y);return mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy)*mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx);}
vec3 cad(){return K<.5?vec3(.50,.43,.385):K<1.5?vec3(.80,.55,.36):K<2.5?vec3(1.,.49,.17):K<3.5?vec3(1.,.63,.16):K<4.5?vec3(1.,.735,.20):vec3(1.,.92,.74);}
vec3 bas(){return K<.5?vec3(.36,.29,.25):K<1.5?vec3(.60,.34,.17):K<2.5?vec3(.82,.27,.05):K<3.5?vec3(.86,.42,.05):K<4.5?vec3(.90,.56,.08):vec3(.97,.76,.40);}
vec3 cla(){return K<.5?vec3(.62,.50,.41):K<1.5?vec3(.93,.62,.36):K<2.5?vec3(1.,.56,.22):K<3.5?vec3(1.,.72,.28):K<4.5?vec3(1.,.84,.40):vec3(1.,.96,.86);}
float E(){return pow(K/5.,1.25);}
vec4 etinc(vec2 u){if(spa<=0.)return vec4(0.);vec3 s=vec3(0.);vec2 z=u*L;float nb=3.+K*2.6;for(int i=0;i<17;i++){float k=float(i);if(k>nb)break;float a=h(vec2(k,3.)),b=h(vec2(k,8.)),v=.24+.26*b+.03*K;float f=fract(T*v+a);float m=floor(T*v+a);float x0=(h(vec2(k,m))-.5)*.62;vec2 p=vec2(x0*(1.-f*.35)+.075*sin(f*8.+a*30.),-.02+f*(1.16+.50*b));float w=(.017+.019*b)*(1.-f*.70);float d=length((z-p)*vec2(1.,.72));float li=smoothstep(0.,.10,f)*(1.-f)*spa;s+=mix(cla(),vec3(1.,.97,.86),.45*(1.-f))*li*(1.5*smoothstep(w,w*.25,d)+.0042/(d*d+.0042)*.50);}s*=smoothstep(1.,.86,length(u));return vec4(s,max(s.r,max(s.g,s.b)));}
vec4 rendu(vec2 u){mat3 m=rot(G);vec3 ro=vec3(0.,0.,5.2),rd=normalize(vec3(u*1.06*L,-4.8));vec3 o=ro*m,d=rd*m;float t=3.6;vec2 r;bool ok=false;float g=9.;for(int i=0;i<80;i++){vec3 p=o+d*t;r=sc(p);g=min(g,an(p));if(r.x<.0007){ok=true;break;}t+=r.x*.9;if(t>6.9)break;}
 vec3 ca=cad();float br=E();vec3 hal=mix(ca,cla(),.35)*br*(.52*exp(-max(g,0.)*12.)+.25*exp(-max(g,0.)*4.2))*smoothstep(1.,.80,length(u));float bord=smoothstep(1.,.74,length(u));if(Z>.5){float gx=max(g,0.);float au=atan(u.x,u.y);hal*=1.-.38*com*smoothstep(3.,5.,K);hal*=1.+res*(souffle()*1.5-.45)+fla*.30*(n(vec2(T*7.,3.))-.5);hal+=cla()*(.05+.05*br)*res*souffle()*exp(-gx*5.);
  hal+=mix(ca,cla(),.6)*com*tete(au)*(.62*exp(-gx*15.)+.15*exp(-gx*5.));for(int i=0;i<4;i++){float k=float(i);if(k>K-.5)break;float f=fract(T*.30+k*.25);float o=(gx-f*.46)*(30.+16.*(1.-f));hal+=mix(ca,cla(),.6)*ond*exp(-o*o)*(1.-f)*(1.-f)*.95*step(.004,gx);}
  float ra=length(u)*L;hal+=mix(ca,cla(),.75)*pha*rayon(au)*smoothstep(.45,.80,ra)*exp(-max(ra-.80,0.)*1.55)*(.42+.55*br);hal*=bord;}
 vec4 fond=vec4(hal,max(hal.r,max(hal.g,hal.b)));
 if(!ok)return V>.5?vec4(0.):fond+etinc(u);vec3 p=o+d*t,N=nr(p);mat3 im=mat3(m[0][0],m[1][0],m[2][0],m[0][1],m[1][1],m[2][1],m[0][2],m[1][2],m[2][2]);vec3 W=N*im,rf=reflect(rd,W);float nv=max(dot(W,-rd),0.),fr=.04+.96*pow(1.-nv,5.);vec3 c;float al=1.;float av=step(0.,p.z);
 float lu=exp(-length(p-vec3(0.,-.10,.12))*2.6)*av;
 if(r.y<1.5){float ru=mix(.50,.05,br);
  if(VERRE<.5){float tx=n(vec2(hx(p.xy,.7)*170.,atan(p.x,p.y)*4.));float gr=n(p.xy*46.)*.6+n(p.xy*110.)*.4;N=normalize(N+mix(.16,.0,smoothstep(0.,2.,K))*vec3(gr-.5,n(p.yx*52.)-.5,0.)+.03*(tx-.5)*vec3(normalize(p.xy+.001),0.));W=N*im;rf=reflect(rd,W);
   vec3 e=env(rf,ru);c=ca*(.22+.30*max(W.y*.7+W.z*.4,0.))+ca*e*mix(.34,.78,br)*(mix(.72+.5*gr,1.,smoothstep(0.,2.,K)));c+=vec3(1.)*env(rf,.03)*fr*(.2+.6*br);c+=ca*br*.24;c+=cla()*lu*.5*max(dot(N,normalize(vec3(0.,-.05,.2)-p)),0.)*(.3+br);
   float ba=fract(T*.16)*4.-1.4;c+=vec3(1.,.97,.9)*exp(-pow((p.x*.8+p.y*.6-ba)*7.,2.))*br*.85;}
  else{vec3 e=env(rf,.03);float ed=smoothstep(.55,.0,nv);c=ca*(.10+.22*br)+e*(fr*1.1+.16)+ca*ed*(.35+.9*br);c+=cla()*lu*(.40+1.1*br);float li=exp(-abs(hx(p.xy,.655))*46.)+exp(-abs(hx(p.xy,.80))*46.);c+=mix(ca,vec3(1.),.45)*li*(.22+.85*br);al=clamp(.40+.35*ed+.35*br+dot(c,vec3(.2)),0.,1.);
   float ba=fract(T*.16)*4.-1.4;c+=vec3(1.)*exp(-pow((p.x*.8+p.y*.6-ba)*7.,2.))*(.12+br*.5);}
  if(Z>.5){float ap=atan(p.x,p.y);c*=1.-.46*com*smoothstep(3.,5.,K);c+=mix(cla(),vec3(1.),.35)*com*tete(ap)*1.25;c*=1.+res*(souffle()*.75-.22);c+=mix(ca,cla(),.5)*pha*(rayon(ap)*1.3+eclair()*.35);c+=ca*fla*.22*(n(vec2(T*8.,1.))-.3)*lu*3.;}
 }else if(r.y<2.5){float l=length(p.xy-vec2(0.,-.06));vec3 f=vec3(.026,.022,.024);c=f+mix(bas(),ca,.5)*(.05+.62*br)*exp(-l*2.9)+env(rf,.12)*fr*.6;c+=vec3(1.)*.05*smoothstep(.02,.0,abs(p.x*.8+p.y*.6-.36)-.10)*step(.5,VERRE);if(N.z<0.){vec2 z=p.xy*1.12;float lo=min(lgo(z),pnt(z));vec2 e=vec2(.004,0.);vec2 gr=vec2(min(lgo(z+e),pnt(z+e))-min(lgo(z-e),pnt(z-e)),min(lgo(z+e.yx),pnt(z+e.yx))-min(lgo(z-e.yx),pnt(z-e.yx)))/.008;float bo=smoothstep(-.036,-.004,lo);vec3 n2=normalize(vec3(gr*bo*.95,-1.))*im;float li=max(dot(n2,normalize(vec3(-.45,.7,.55))),0.);vec3 cp=pnt(z)<lgo(z)?cla():ca;vec3 re=cp*(.20+.72*li+.42*br)+env(reflect(rd,n2),mix(.4,.08,br))*cp*(.18+.45*br);
   for(int i=0;i<6;i++){float k=float(i);if(k>K+.1)break;float q=hx(p.xy,.622-k*.026);c+=ca*(.16+.55*br+.25*li)*smoothstep(.0065,.0025,abs(q));}
   c=mix(c*(1.-.5*smoothstep(.05,.0,lo)),re,smoothstep(.004,-.004,lo));}al=VERRE>.5?.50+.4*br*exp(-l*2.):.90;
 if(Z>.5&&N.z>0.){float li=res*souffle()*.55+fla*(.25+.45*n(vec2(T*7.,5.)))+pha*eclair()*.8;c+=mix(ca,cla(),.4)*li*.34*exp(-l*2.6);}
 }else if(r.y<3.5){vec3 q=p-vec3(0.,.0,.045);float s=6.2831853/8.;float a=atan(q.x,q.z*1.55);vec3 fn=vec3(sin((floor(a/s)+.5)*s),(q.y>-.02?.42:-.55),cos((floor(a/s)+.5)*s));vec3 N2=normalize(mix(N,normalize(fn),.27));vec3 W2=N2*im;float nf=max(dot(W2,-rd),0.);
  float wx=q.x,wh=.44;if(fla>0.){float m=smoothstep(-.25,.25,q.y);wx+=fla*m*(.055*sin(q.y*11.-T*7.)+.035*sin(q.y*19.-T*11.));wh+=fla*.10*sin(T*6.1);}float co=go(vec2(length(vec2(wx*1.16,0.)),q.y+.185),.215,.008,wh);float ins=smoothstep(.030,-.020,co);vec3 dg=mix(bas(),ca,smoothstep(-.42,.40,q.y)*.55+.25);
  c=dg*(.30+.62*max(dot(W2,normalize(vec3(-.45,.65,.6))),0.)+.20*nf);vec3 fl=mix(cla(),vec3(1.,.985,.94),smoothstep(.10,.0,length(q.xy-vec2(0.,-.20)))*.75*(.2+br));c=mix(c,fl*(.62+.50*br+.18*nf),ins*(K<.5?.55:.94));
  c+=ca*br*.38*(1.-ins)*smoothstep(.75,.2,nv)+cla()*br*.14;c+=cla()*exp(-pow(length(q.xy-vec2(0.,-.20))*6.,2.))*(.10+.55*br)*(.92+.08*sin(T*2.));if(Z>.5)c*=1.+fla*.42*(n(vec2(T*7.,5.))-.42)+res*(souffle()*.5-.14)+pha*eclair()*.45;
  c+=env(reflect(rd,W2),.05)*(fr*.7+.05);vec2 re=mat2(.94,.34,-.34,.94)*(q.xy-vec2(-.115,.095));c+=vec3(1.)*smoothstep(1.,.55,length(re/vec2(.026,.085)))*(.42+.5*br);
 }else if(r.y<4.5){float i=floor(p.x/.125+.5)+2.;float on=step(i,NB()-.5);c=on>.5?mix(ca,cla(),.6)*(.62+.75*br)+vec3(1.)*pow(nv,6.)*.35:vec3(.07,.065,.07)+env(rf,.1)*fr;
 }else{c=mix(ca,vec3(1.),.35)*(1.05+.25*sin(T*2.4+atan(p.x,p.y)*4.));}
 c*=.98;float mx=max(c.r,max(c.g,c.b));if(mx>1.)c=mix(c/mx,vec3(1.),min(.72,(mx-1.)*.42));c=clamp(c,0.,1.);if(V>.5)c=vec3(dot(c,vec3(.3,.5,.2)))*vec3(.40,.44,.54);
 vec4 f=vec4(c*al,al);if(V<.5)f=f+fond*(1.-al)+vec4(hal*.22,0.)*step(r.y,1.5);
 if(K>3.5&&V<.5){for(int i=0;i<3;i++){float k=float(i);if(k>K-3.)break;vec2 w=k<.5?vec2(-.60,-.28):k<1.5?vec2(.52,.40):vec2(-.40,.62);vec2 z=abs(u*.90*L-w);float tw=.55+.45*sin(T*1.9+k*2.4);float st=.0011/(z.x*z.y*26.+.0011+dot(z,z)*.55);f+=vec4(vec3(1.,.97,.88)*min(st*tw*1.1,1.),min(st*tw,1.))*smoothstep(.11,.02,length(z));}}
 if(V<.5&&spa>0.)f+=etinc(u);
 f.a=min(1.,max(f.a,max(f.r,max(f.g,f.b))));return clamp(f,0.,1.);}
void main(){doser();vec4 s=vec4(0.);for(int i=0;i<AA;i++)for(int j=0;j<AA;j++){vec2 q=(gl_FragCoord.xy+(vec2(float(i),float(j))+.5)/float(AA)-.5-R*.5)/R.y*2.;s+=rendu(q);}gl_FragColor=s/float(AA*AA);}`;
  const serie = option.serie ?? window.GRADES ?? 1, FS = serie ? '#define VERRE ' + (serie === 2 ? '1.' : '0.') + '\n' + FIDELE : MEDAILLE;
  // La carte graphique peut refuser ce dessin, le préparer lentement ou le perdre en route.
  // L'image fixe posée en fond du canvas ne s'efface donc qu'une fois l'emblème vu à l'écran, et revient s'il disparaît.
  const para = gl.getExtension('KHR_parallel_shader_compile'), pixel = new Uint8Array(4); let p, U, etat = 'prépare', id, der = 0;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o };
  const monter = () => { etat = 'prépare'; p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS.replaceAll('AA', option.aa || 2))); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0) };
  const pret = () => { if (etat !== 'prépare') return etat === 'marche' || etat === 'essai'; if (para && !gl.getProgramParameter(p, para.COMPLETION_STATUS_KHR)) return false; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error('Grade emblem:', gl.getProgramInfoLog(p) || gl.getError()); etat = 'refus'; return false } U = Object.fromEntries('R T K V G Z L'.split(' ').map(k => [k, gl.getUniformLocation(p, k)])); gl.useProgram(p); etat = 'essai'; return true };
  // Au premier dessin, on regarde le centre : la flamme y est toujours, un pixel vide veut dire que rien n'est sorti
  const verifier = (x, y) => { if (etat !== 'essai') return; gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); etat = pixel[3] > 8 ? 'marche' : 'refus'; if (etat === 'refus') console.error('Grade emblem: nothing was drawn'); else if (!option.manuel) cv.dataset.vivant = '' };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); etat = 'perdu'; delete cv.dataset.vivant; option.perdu?.() }); cv.addEventListener('webglcontextrestored', monter); monter();
  const valeurs = (w, h, t, s) => { gl.viewport(0, 0, w, h); gl.uniform2f(U.R, w, h); gl.uniform1f(U.T, t / 1000 % 3600); gl.uniform1f(U.K, s.niveau); gl.uniform1f(U.V, s.verrou ? 1 : 0); gl.uniform1f(U.Z, s.anim || 0); gl.uniform1f(U.L, s.recul || 1); gl.uniform2f(U.G, s.rx * Math.PI / 180, s.ry * Math.PI / 180); gl.drawArrays(gl.TRIANGLES, 0, 3); verifier(w >> 1, h >> 1) };
  const dessiner = t => { if (!pret()) return; const k = Math.min(devicePixelRatio || 1, 2) * (option.ech || 1), w = Math.round(cv.clientWidth * k), h = Math.round(cv.clientHeight * k); if (!w || !h) return; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h } valeurs(w, h, t, lire()) };
  if (option.manuel) return { peindre(cible, niveau, rx, ry, t, anim = 0, recul = 1) { if (!pret()) return false; const w = cible.width, h = cible.height; if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w); cv.height = Math.max(cv.height, h) } valeurs(w, h, t, { niveau, rx, ry, anim, recul }); if (etat !== 'marche') return false; const x = cible.getContext('2d'); x.clearRect(0, 0, w, h); x.drawImage(cv, 0, cv.height - h, w, h, 0, 0, w, h); return true }, get perdu() { return etat === 'perdu' }, get refus() { return etat === 'refus' } };
  if (option.pose) { gl.finish(); dessiner(0); return { stop() {} } }
  const b = t => { id = requestAnimationFrame(b); if (t - der < 30 || document.hidden) return; der = t; dessiner(t) }; id = requestAnimationFrame(b); return { stop() { cancelAnimationFrame(id); if (!cv.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext() } };
};
// Tous les petits emblèmes de la page partagent une seule carte. Seuls ceux qu'on voit sont animés.
// grades.poser(canvas, niveau) renvoie de quoi le retirer. Le canvas déborde de RECUL autour de l'emblème, pour les étincelles.
window.grades = (() => {
  const RECUL = 1.62, L = new Map(), vus = new Set(), calme = matchMedia('(prefers-reduced-motion:reduce)').matches; let pas = 33, m, id = 0, der = 0, file = 0, lent = 0, ech = 1;
  const io = new IntersectionObserver(l => l.forEach(e => e.isIntersecting ? vus.add(e.target) : vus.delete(e.target)));
  const image = t => { id = L.size ? requestAnimationFrame(image) : 0; if (t - der < pas || document.hidden || !vus.size || !m || document.documentElement.dataset.theme === 'eco') return; let grand = false; for (const c of vus) if (c.clientWidth > 90) grand = true; pas = !document.hasFocus() ? 1000 : grand ? 42 : 50; const e = t - der; der = t;
    if (e < 500) { lent = lent * .95 + (e > 70 ? .05 : 0); if (lent > .6 && ech > .5) { ech *= .8; lent = 0 } }
    const V = [...vus]; for (let i = 0; i < Math.min(4, V.length); i++) { const c = V[file++ % V.length]; if (c._ok && (calme || c.clientWidth < 90 && !(c.closest('a,button') || c).matches(':hover'))) continue; /* petit, la flamme ne brûle que sous le pointeur */ const w = Math.round(c.clientWidth * (c.clientWidth < 90 ? 2.4 : Math.max(1.4, Math.min(devicePixelRatio || 1, 2)) * ech)); if (!w || !L.has(c)) continue; if (c.width !== w || c.height !== w) c.width = c.height = w; if (m.peindre(c, L.get(c), -4, 9 + 6 * Math.sin(t / 2600), calme ? 9000 : t + L.get(c) * 700, 1, RECUL) && !c._ok) { c._ok = true; c.dataset.vivant = '' } } };
  // Carte perdue : les images fixes reviennent, et on en ouvre une autre si le navigateur ne la rend pas
  const fixes = () => { for (const c of L.keys()) if (c._ok) { c._ok = false; c.width = c.width; delete c.dataset.vivant } setTimeout(() => { if (m?.perdu) m = null, ouvrir() }, 3000) };
  const ouvrir = () => m ??= embleme(document.createElement('canvas'), null, { manuel: true, serie: 1, aa: 1, perdu: fixes }) || false;
  // Dit si cette page sait dessiner l'emblème en 3D. Sinon, les images animées et la vue à 360° prennent le relais.
  let verdict; const marche = () => verdict ??= new Promise(dire => { if (!ouvrir()) return dire(false); const c = document.createElement('canvas'), fin = performance.now() + 9000; c.width = c.height = 64; const voir = () => { if (!m || m.refus || performance.now() > fin) return dire(false); if (m.peindre(c, 2, 0, 0, 0, 1, RECUL)) return dire(true); setTimeout(voir, 60) }; voir() });
  return { marche, poser(c, n) { if (!ouvrir()) return () => { }; c._ok = false; L.set(c, n); io.observe(c); if (!id) id = requestAnimationFrame(image); return () => { L.delete(c); vus.delete(c); io.unobserve(c) } } };
})();
