/* ============================================================
   SHADERS - every surface is generated in GLSL.
   ============================================================ */
const GLSL = (() => {
const noise = `
#define sq(x) ((x)*(x))

float h11(float n){return fract(sin(n*127.1)*43758.5453);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
vec4 pm(vec4 x){return mod(((x*34.)+1.)*x,289.);}
float sn(vec3 v){const vec2 C=vec2(1./6.,1./3.);vec3 i=floor(v+dot(v,C.yyy)),x0=v-i+dot(i,C.xxx),g=step(x0.yzx,x0.xyz),l=1.-g,i1=min(g,l.zxy),i2=max(g,l.zxy),x1=x0-i1+C.x,x2=x0-i2+C.y,x3=x0-.5;i=mod(i,289.);
vec4 p=pm(pm(pm(i.z+vec4(0,i1.z,i2.z,1))+i.y+vec4(0,i1.y,i2.y,1))+i.x+vec4(0,i1.x,i2.x,1));vec4 j=p-49.*floor(p/49.),x_=floor(j/7.),y_=floor(j-7.*x_),x=x_*2./7.+.5/7.-1.,y=y_*2./7.+.5/7.-1.,h=1.-abs(x)-abs(y);
vec4 b0=vec4(x.xy,y.xy),b1=vec4(x.zw,y.zw),s0=floor(b0)*2.+1.,s1=floor(b1)*2.+1.,sh=-step(h,vec4(0)),a0=b0.xzyw+s0.xzyw*sh.xxyy,a1=b1.xzyw+s1.xzyw*sh.zzww;vec3 p0=vec3(a0.xy,h.x),p1=vec3(a0.zw,h.y),p2=vec3(a1.xy,h.z),p3=vec3(a1.zw,h.w);
vec4 nn=1.79284291400159-.85373472095314*vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3));p0*=nn.x;p1*=nn.y;p2*=nn.z;p3*=nn.w;vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m*=m;return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}
float fbm(vec3 p,int o){float a=.5,s=0.;for(int i=0;i<10;i++){if(i>=o)break;s+=a*sn(p);p=p*2.03+17.1;a*=.5;}return s;}
float rdg(vec3 p,int o){float a=.5,s=0.,w=1.;for(int i=0;i<9;i++){if(i>=o)break;float n=1.-abs(sn(p));n*=n*w;w=clamp(n*1.8,0.,1.);s+=a*n;p=p*2.07+9.7;a*=.5;}return s;}`;

const crater = `
float crater(vec3 p,float f,float dens,float sd,inout float ray){vec3 q=p*f,c=floor(q);float h=0.;
for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=c+vec3(x,y,z),r=h33(g+sd);if(r.z>dens)continue;vec3 k=g+.5+(r-.5)*.8;float lk=length(k);if(abs(lk-f)>.55)continue;k*=f/lk;
float rad=mix(.12,.46,r.x*r.x*r.x),d=distance(q,k)/rad;if(d>5.)continue;float w=d*(1.+.08*sn(q*3.+r*9.));
if(d<1.7)h+=rad*(w<1.?(w*w-1.)*.75:0.)+rad*.42*exp(-sq((w-1.)/.2));if(rad>.2)h+=rad*.16*exp(-w*w*26.);
if(r.y>.9)ray+=smoothstep(5.,.6,d)*(.35+.65*smoothstep(.2,.8,sn(normalize(q-k+1e-4)*5.+r*20.)*.5+.5))*.8;}return h;}
float craters(vec3 p,float f,float dens,float sd,out float ray){ray=0.;float h=0.,a=1.;for(int i=0;i<5;i++){h+=crater(p,f,dens,sd+float(i)*7.,ray)*a/f*3.;f*=2.1;}return h;}`;

const S = {
mercury: `float r;float c=craters(p,3.,.75,uSeed,r);float n=fbm(p*3.+uSeed,8);h=c*.9+n*.16;col=mix(vec3(.36,.33,.31),vec3(.66,.6,.54),smoothstep(-.5,.5,n+h));col=mix(col,vec3(.86,.82,.77),clamp(r,0.,1.)*.55);`,
luna: `float r;float c=craters(p,2.6,.7,uSeed,r);float n=fbm(p*3.,8);float m=smoothstep(-.02,.3,fbm(p*1.05+vec3(uSeed+2.3),4)+p.x*.22+p.y*.12);h=c*(1.-m*.55)+n*.12-m*.07;col=mix(vec3(.62,.61,.59),vec3(.3,.3,.32),m*.85)*(.88+.3*n)*(1.+c*.35);col=mix(col,vec3(.9,.89,.87),clamp(r,0.,1.)*.5);`,
callisto: `float r;float c=craters(p,3.2,.85,uSeed,r);float n=fbm(p*5.,7);h=c*.8+n*.1;col=mix(vec3(.24,.2,.17),vec3(.5,.44,.38),smoothstep(-.4,.6,n));col=mix(col,vec3(.88,.86,.82),clamp(r*.9+smoothstep(.1,.3,c)*.6,0.,1.));`,
ganymede: `float r;float c=craters(p,3.4,.55,uSeed,r);float n=fbm(p*1.6+3.,6),g=rdg(p*6.,6);float d=smoothstep(-.05,.12,n);h=c*.7+g*.1*(1.-d);col=mix(vec3(.62,.58,.53),vec3(.33,.28,.24),d)*(.8+.35*g);col=mix(col,vec3(.9),clamp(r,0.,1.)*.6);col=mix(col,vec3(.86,.88,.9),smoothstep(.72,.95,abs(p.y)+n*.1)*.6);`,
icy: `float r;float c=craters(p,3.2,.75,uSeed,r);float n=fbm(p*3.,7);h=c*.75+n*.1;col=mix(vec3(.6,.58,.56),vec3(.88,.87,.86),smoothstep(-.5,.5,n+c));`,
enceladus: `float r;float c=craters(p,4.5,.3,uSeed,r);float g=rdg(p*4.+fbm(p*2.,4),6);h=c*.4+g*.12;float st=smoothstep(-.6,-.85,p.y)*smoothstep(.72,.8,rdg(vec3(p.x*7.,p.z*2.,1.),3));col=vec3(.93,.95,.97)*(.85+.2*g);col=mix(col,vec3(.45,.75,.85),st);`,
iapetus: `float r;float c=craters(p,2.8,.8,uSeed,r);float d=smoothstep(-.12,.12,p.x+fbm(p*3.,6)*.45-abs(p.y)*.35);h=c*.9+exp(-p.y*p.y*3000.)*.12;col=mix(vec3(.84,.81,.76),vec3(.17,.12,.09),d)*(1.+c*.3);`,
triton: `float n=fbm(p*2.,7),g=1.-abs(sn(p*9.+n));h=g*.05+n*.05;col=mix(vec3(.8,.72,.68),vec3(.93,.84,.8),smoothstep(.2,-.4,p.y+n*.4));col*=.85+.2*smoothstep(.7,.95,g);`,
io: `float n=fbm(p*2.+uSeed,7);vec3 a=vec3(.93,.83,.42),b=vec3(.96,.92,.72),d=vec3(.75,.42,.18);col=mix(a,b,smoothstep(-.1,.4,n));col=mix(col,d,smoothstep(.55,.95,abs(p.y)+n*.25)*.8);h=n*.06;for(int i=0;i<16;i++){vec3 k=normalize(h33(vec3(float(i)*3.7+uSeed,2.,9.))-.5);float e=distance(p,k),q=.05+.1*h11(float(i)+2.);float w=e*(1.+.25*sn(p*9.));col=mix(col,vec3(.8,.3,.12),smoothstep(q*2.2,q*1.3,w)*smoothstep(q*.7,q*1.4,w)*.75);col=mix(col,vec3(.08,.06,.05),smoothstep(q*.5,q*.3,w));col=mix(col,vec3(.62,.5,.24),smoothstep(.1,.5,sn(p*6.+float(i)))*.05);em=max(em,smoothstep(q*.22,q*.05,w)*step(.6,h11(float(i)*1.7)));}`,
europa: `float n=fbm(p*2.,6);float l=0.;vec3 q=p+fbm(p*1.5,4)*.22;for(int i=0;i<9;i++){vec3 d=normalize(h33(vec3(float(i)*5.1+uSeed,7.,3.))-.5);float o=(h11(float(i)*2.+uSeed)-.5)*1.1;float w=abs(dot(q,d)-o+.02*sn(p*7.));l+=smoothstep(.022,.002,w)*(.5+.5*sn(p*3.+float(i)));l+=.35*smoothstep(.06,.0,w);}float fi=smoothstep(.86,.98,1.-abs(sn(q*7.)))+smoothstep(.88,.98,1.-abs(sn(q*13.)))*.6;l=clamp(l+fi*.45,0.,1.);col=mix(mix(vec3(.93,.91,.86),vec3(.77,.71,.62),smoothstep(-.1,.4,n)),vec3(.5,.29,.18),l*.8);h=-l*.06+n*.04;sp=.35;`,
pluto: `float r;float c=craters(p,4.2,.4,uSeed,r);float n=fbm(p*2.,7);vec2 q=vec2(atan(-p.z,p.x)*.9,p.y*1.25)-vec2(.1,.12);q.y-=abs(q.x)*.55;float t=smoothstep(.5,.4,length(q)+n*.06);h=c*.5*(1.-t)+rdg(p*5.,6)*.16*(1.-t);col=mix(vec3(.68,.53,.41),vec3(.88,.8,.7),smoothstep(-.3,.4,n+p.y*.4));col=mix(col,vec3(.28,.15,.1),smoothstep(.22,.05,abs(p.y+.16+n*.2))*(1.-t)*.85);col=mix(col,vec3(.95,.9,.82),t);`,
asteroid: `float r;float c=craters(p,1.7,.9,uSeed,r);float n=fbm(p*4.+uSeed,8);h=c*1.2+n*.3;col=mix(vec3(.3,.27,.24),vec3(.6,.54,.47),smoothstep(-.5,.5,n+c*.5));`,
mars: `float r;float c=craters(p,4.,.5,uSeed,r);float n=fbm(p*1.7+uSeed,8),g=rdg(p*2.6,8);h=n*.35+g*.18+c*.45;float dk=smoothstep(.02,.32,fbm(p*1.3+vec3(4.1,uSeed,1.),6)-abs(p.y)*.12);col=mix(vec3(.7,.44,.3),vec3(.84,.63,.47),smoothstep(-.3,.4,n));col=mix(col,vec3(.34,.21,.16),dk*.75);vec2 v=vec2(atan(-p.z,p.x)+1.1,p.y+.12+.05*sn(p*4.));float cn=smoothstep(.55,.45,abs(v.x))*smoothstep(.055,.01,abs(v.y)+.02*sn(p*18.));h-=cn*.5;col=mix(col,vec3(.4,.19,.12),cn*.7);float ic=smoothstep(.925,.955,p.y+n*.05)+smoothstep(.95,.975,-p.y+n*.04);col=mix(col,vec3(.96,.95,.94),clamp(ic,0.,1.));`,
venus: `vec3 q=vec3(p.x,p.y*2.4,p.z);float w=fbm(q*1.3+vec3(0.,uSeed,0.),5);q+=w*.9+vec3(abs(p.y)*1.2,0.,0.);float n=fbm(q*1.6,8);h=n*.03;col=mix(vec3(.78,.6,.36),vec3(.97,.89,.7),smoothstep(-.45,.45,n+w*.3));`,
titan: `float n=fbm(vec3(p.x,p.y*3.,p.z)*1.2,6);col=mix(vec3(.82,.55,.2),vec3(.93,.69,.32),smoothstep(-.4,.4,n))*(1.-.18*smoothstep(.4,1.,p.y));h=0.;`,
earth: `vec4 t=texture(uMask,uv),t2=texture(uMask2,uv);float e=fbm(p*5.,8);float l=t.r+e*.42*(.25+t.r*(1.-t.r)*3.);float land=smoothstep(.47,.53,l);float mt=t.b;float g=rdg(p*7.,8),n=fbm(p*9.,6);float la=abs(p.y)+n*.07;
float el=land*(.05+mt*g*1.3+max(n,0.)*.12);h=el*.75;float dz=clamp(t2.r+n*.35*t2.r,0.,1.);vec3 fo=mix(vec3(.13,.24,.09),vec3(.24,.33,.13),smoothstep(-.2,.4,n)),sv=vec3(.5,.45,.24),ds=mix(vec3(.8,.64,.41),vec3(.7,.5,.3),smoothstep(-.2,.3,n)),bo=vec3(.17,.23,.14),tu=vec3(.45,.42,.34);
col=mix(fo,sv,smoothstep(.16,.3,la)*smoothstep(.5,.35,la)*.45);col=mix(col,bo,smoothstep(.68,.8,la));col=mix(col,tu,smoothstep(.86,.93,la));col=mix(col,ds,smoothstep(.25,.7,dz));col=mix(col,vec3(.42,.36,.3),clamp(mt*g*1.5,0.,.75));float sn1=smoothstep(.55,.8,mt*g*1.4+la*.25)+smoothstep(.93,.965,la)+smoothstep(.4,.7,t2.g);col=mix(col,vec3(.94,.96,.98),clamp(sn1,0.,1.));
float sh=smoothstep(.12,.47,l);vec3 oc=mix(vec3(.02,.075,.2),vec3(.05,.24,.34),sh*sh);oc*=.92+.2*fbm(p*3.,4);float si=smoothstep(.965,.985,la);oc=mix(oc,vec3(.88,.92,.95),si);col=mix(oc,col,land);sp=(1.-land)*(1.-si);
float ct=t.g;em=land*clamp(pow(ct,1.4)*smoothstep(.05,.75,fbm(p*60.,5)*.8+.35+ct*.4)*1.5,0.,1.);`,
ocean: `vec3 q=p+fbm(p*1.7+uSeed,4)*.25;float c=fbm(q*1.25+uSeed*1.7,9)+.02;float land=smoothstep(.07,.1,c),g=rdg(p*5.+uSeed,8),n=fbm(p*8.,6),la=abs(p.y)+n*.08;h=land*(.05+g*.55*smoothstep(.08,.4,c));col=mix(vec3(.16,.29,.12),vec3(.62,.52,.31),smoothstep(.15,.4,la)*smoothstep(.65,.45,la)*smoothstep(-.1,.3,n+g*.3));col=mix(col,vec3(.4,.35,.3),smoothstep(.3,.7,g)*land);float ic=smoothstep(.84,.9,la);col=mix(col,vec3(.94,.96,.98),ic);vec3 oc=mix(vec3(.02,.09,.21),vec3(.07,.36,.42),smoothstep(-.15,.07,c));col=mix(mix(oc,vec3(.88,.93,.96),ic),col,land);sp=(1.-land)*(1.-ic);`,
lava: `float n=fbm(p*2.4+uSeed,8),r=1.-abs(sn(p*3.1+n*1.4+uSeed)),r2=1.-abs(sn(p*7.3+n*2.));h=n*.4+rdg(p*4.,6)*.15;col=mix(vec3(.09,.07,.065),vec3(.26,.2,.17),smoothstep(-.3,.4,n));em=clamp(smoothstep(.86,.99,r)+smoothstep(.9,1.,r2)*.6+smoothstep(-.28,-.5,n)*.9,0.,1.);h-=em*.15;`,
rogue: `float r;float c=0.;vec3 q=vec3(p.x,p.y*4.,p.z);float w=fbm(q*1.1+uSeed,5),n=fbm(q*2.+w,7);col=mix(vec3(.2,.21,.34),vec3(.47,.5,.68),smoothstep(-.4,.5,n+w*.5));h=0.;`,
};
const gas = (a, b, c, d, k) => `vec3 q=vec3(p.x,p.y*${k[0]},p.z);float w=fbm(vec3(p.x*2.,p.y*7.,p.z*2.)+uSeed,6),w2=fbm(vec3(p.x*6.,p.y*20.,p.z*6.)+w*2.2,6);float y=p.y+w*${k[1]}+w2*${k[1]}*.6;float b1=sn(vec3(y*${k[2]},uSeed,3.)),b2=sn(vec3(y*${k[2]}*3.1,uSeed+4.,8.));float b=b1*.7+b2*.3;col=mix(vec3(${a}),vec3(${b}),smoothstep(-.35,.35,b));col=mix(col,vec3(${c}),smoothstep(.25,.75,b2)*.5);col=mix(col,vec3(${d}),smoothstep(.62,.95,abs(p.y)+w*.1)*.7);col*=.93+.16*w2;h=0.;`;
S.saturn = gas('.93,.85,.66', '.8,.67,.45', '.97,.92,.78', '.66,.6,.46', ['3.', '.018', '5.']);
S.uranus = `float w=fbm(vec3(p.x,p.y*5.,p.z)*1.4,5);col=mix(vec3(.55,.8,.84),vec3(.75,.92,.93),smoothstep(-.4,1.,p.y+w*.2));col*=.98+.05*w;h=0.;`;
S.neptune = gas('.33,.5,.86', '.43,.62,.93', '.62,.79,.98', '.27,.42,.74', ['3.', '.03', '3.5']) + `vec2 g=vec2(atan(-p.z,p.x)-.6,(p.y+.33)*2.1);float s=length(g*vec2(1.,1.6));col=mix(col,vec3(.1,.2,.55),smoothstep(.24,.1,s)*.7);col=mix(col,vec3(.95),smoothstep(.45,.8,fbm(vec3(p.x*3.,p.y*26.,p.z*3.),6)+.18*smoothstep(.4,.2,s))*.7);`;
S.gas = gas('.86,.66,.48', '.62,.38,.28', '.95,.85,.7', '.5,.4,.38', ['3.', '.035', '4.5']);
S.hotgas = gas('.45,.16,.13', '.2,.08,.1', '.8,.35,.18', '.15,.08,.12', ['3.', '.06', '3.5']) + `em=smoothstep(.2,.8,b2+w)*.35;`;
S.jupiter = `float L=asin(clamp(p.y,-1.,1.))*57.2958;vec2 g=vec2(atan(-p.z,p.x)-.4,0.);g=vec2(g.x*57.3*.93,L+22.);float gs=length(g*vec2(1.,1.75))/13.;float sw=exp(-gs*gs*.9);vec3 pp=p;float an=sw*4.;
float w=fbm(vec3(p.x*2.5,p.y*9.,p.z*2.5)+uSeed,6);float wk=smoothstep(3.6,.9,gs)*step(0.,g.x+4.);float w2=fbm(vec3(p.x*7.,p.y*22.,p.z*7.)+w*2.6+an*.7,7);float am=1.6+smoothstep(0.,8.,abs(abs(L)-13.)<6.?8.:0.)*1.3+wk*2.;float y=L+w*am*1.9+w2*am*2.-sign(L+22.)*sw*9.;
#define BD(a,b) (smoothstep(a-1.3,a+1.3,y)*smoothstep(b+1.3,b-1.3,y))
float be=BD(7.,18.)*1.+BD(-20.,-7.5)*.9+BD(24.,27.5)*.6+BD(33.,36.)*.5+BD(41.,45.)*.45+BD(-31.,-27.5)*.65+BD(-41.,-36.5)*.5+BD(-51.,-47.)*.4;
col=mix(vec3(.91,.85,.75),vec3(.66,.47,.34),be*(.74+.4*w2));col=mix(col,vec3(.83,.66,.47),BD(-3.,4.)*.45);col=mix(col,vec3(.56,.51,.48),smoothstep(48.,72.,abs(L)+w*5.)*.8);col*=.9+.27*w2;col=mix(col,vec3(.97,.93,.86),smoothstep(.25,.6,w2)*.4);
float ed=smoothstep(1.25,.95,gs);col=mix(col,vec3(.95,.88,.78),smoothstep(1.7,1.15,gs)*.65);col=mix(col,mix(vec3(.72,.42,.31),vec3(.84,.58,.44),smoothstep(-.3,.4,sn(vec3(gs*4.,atan(g.y,g.x)*.6+gs*5.,2.)))),ed);h=0.;`;

/* Surfaces that start from spacecraft maps */
const M = {
earth: `vec3 t=texture(uMap,uv).rgb;float n=fbm(p*40.,5),lum=dot(t,vec3(.3,.6,.1));float sea=smoothstep(-.01,.05,t.b-max(t.r,t.g)*1.02)*smoothstep(.55,.35,lum);col=t*(1.+n*.14*(1.-sea));h=(1.-sea)*(.04+lum*.22+n*.02);sp=sea;vec3 g=texture(uMap2,uv).rgb;em=(1.-sea*.7)*clamp(smoothstep(.32,.95,g.r)*1.25,0.,1.);`,
moon: `float e=texture(uMap2,uv).r;vec3 t=texture(uMap,uv).rgb;float n=fbm(p*60.,4);col=pow(t,vec3(1.35))*.92*(1.+n*.08);h=e*.42+t.g*.07+n*.004;`,
mars: `vec3 t=texture(uMap,uv).rgb;float n=fbm(p*30.,6),lum=dot(t,vec3(.4,.5,.1));col=mix(vec3(lum)*vec3(1.2,.95,.78),t,.52)*(1.+n*.14);col=mix(col,vec3(.95,.94,.93),smoothstep(.955,.975,abs(p.y)+n*.02));h=lum*.16+n*.02+rdg(p*6.,6)*.03;`,
jupiter: `vec3 t=texture(uMap,uv).rgb;float n=fbm(vec3(p.x*14.,p.y*44.,p.z*14.),5);float l=dot(t,vec3(.3,.6,.1));col=clamp(mix(vec3(l),t,1.22)*vec3(1.07,1.02,.95)*1.1*(1.+n*.07),0.,1.);h=0.;`,
europa: `float t=texture(uMap,uv).r;float n=fbm(p*30.,5);col=mix(vec3(.42,.25,.16),vec3(.95,.93,.88),smoothstep(.12,.82,t))*(1.+n*.06);h=t*.05+n*.01;sp=.3;`,
ganymede: `float t=texture(uMap,uv).r;float n=fbm(p*30.,5);col=mix(vec3(.2,.17,.15),vec3(.86,.83,.79),smoothstep(.05,.95,t))*(1.+n*.08);h=t*.12+n*.01;`,
io: `float n=fbm(p*30.,5);${S.io}vec3 t=texture(uMap,uv).rgb;float k=smoothstep(.06,.2,dot(t,vec3(.34)));col=mix(col,clamp(mix(vec3(dot(t,vec3(.34))),t,.8)*vec3(1.12,1.06,.95),0.,1.)*(1.+n*.05),k);`.replace('float n=fbm(p*2.+uSeed,7)', 'n=fbm(p*2.+uSeed,7)'),
pluto: `vec3 t=texture(uMap,uv).rgb;float n=fbm(p*30.,5),l=dot(t,vec3(.3,.6,.1));col=t*(1.+n*.08);h=l*.1+n*.02;`,
};
const bakeV = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const bakeF = (t, map) => `precision highp float;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;in vec2 vUv;uniform float uSeed;uniform sampler2D uMask,uMask2,uMap,uMap2;${noise}${crater}
void surf(vec3 p,out vec3 col,out float h,out float sp,out float em){vec2 uv=vec2(atan(p.z,-p.x)/6.2831853,1.-acos(clamp(p.y,-1.,1.))/3.14159265);uv.x=fract(uv.x);col=vec3(.5);h=0.;sp=0.;em=0.;${map ? M[map] : S[t]}}
void main(){float f=vUv.x*6.2831853,t=(1.-vUv.y)*3.14159265;vec3 p=vec3(-cos(f)*sin(t),cos(t),sin(f)*sin(t));vec3 T=vec3(sin(f),0.,cos(f)),B=normalize(cross(p,T));vec3 c,c2;float h,a,b,s,e,s2,e2;surf(p,c,h,s,e);float k=.0028;surf(normalize(p+T*k),c2,a,s2,e2);surf(normalize(p+B*k),c2,b,s2,e2);
vec3 n=normalize(p-(T*(a-h)+B*(b-h))/k*.062);o0=vec4(clamp(c,0.,1.),e);o1=vec4(n*.5+.5,s);}`;
const cloudF = `precision highp float;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;in vec2 vUv;uniform float uSeed;${noise}
void main(){float f=vUv.x*6.2831853,t=(1.-vUv.y)*3.14159265;vec3 p=vec3(-cos(f)*sin(t),cos(t),sin(f)*sin(t));vec3 q=p;for(int i=0;i<12;i++){vec3 c=normalize(h33(vec3(float(i)*4.3+uSeed,1.,5.))-.5);c.y=sign(c.y)*(.3+.45*abs(c.y));c=normalize(c);float d=distance(p,c),r=.07+.09*h11(float(i)+uSeed);float a=exp(-d*d/(r*r))*2.7*sign(c.y);vec3 v=q-c*dot(q,c);q=c*dot(q,c)+v*cos(a)+cross(c,v)*sin(a);}
float w=fbm(q*2.3+uSeed,6);float n=fbm(vec3(q.x,q.y*1.8,q.z)*3.4+w*1.5,10)+.1*sn(vec3(q.x,q.y*2.5,q.z)*1.6+uSeed);float la=abs(p.y);float cv=-.07+.16*exp(-sq((la-.08)/.1))+.17*smoothstep(.55,.8,la)-.2*exp(-sq((la-.4)/.14));float c=pow(smoothstep(-.04,.5,n+cv),1.25)*(.8+.5*fbm(q*22.,6));o0=vec4(vec3(clamp(c,0.,1.)),1.);o1=vec4(.5);}`;

/* Depth is written by hand: one logarithmic range from metres to light years. */
const dV = `varying float vW;`, dVe = `vW=gl_Position.w;gl_Position.z=0.;`, dF = `
#define sq(x) ((x)*(x))
varying float vW;uniform float uFC;`, dFe = `gl_FragDepth=log2(1.+max(vW,0.))*uFC;`;

const planetV = `${dV}varying vec2 vUv;varying vec3 vO,vN,vP;void main(){vUv=uv;vO=normalize(position);vN=normalize(normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;${dVe}}`;
const ringFn = `float ringD(float r,int k){float fr=fwidth(r)*110.,lf=1.-smoothstep(.15,.9,fr),hf=1.-smoothstep(.15,.9,fr*4.4);if(k==2){float s=0.;s+=smoothstep(.006,.0,abs(r-2.0))*.9;s+=smoothstep(.004,.0,abs(r-1.75))*.3+smoothstep(.004,.0,abs(r-1.67))*.3+smoothstep(.004,.0,abs(r-1.87))*.35;return s*.55;}
if(r<1.235||r>2.27)return 0.;float f=mix(.5,.5+.5*sin(r*210.+sin(r*77.)*3.),lf),g=mix(.5,h11(floor(r*420.)),hf),g2=mix(h11(floor(r*95.)),h11(floor(r*95.)+1.),smoothstep(0.,1.,fract(r*95.)));g2=mix(.5,g2,lf);float d=0.;d+=smoothstep(1.235,1.3,r)*step(r,1.525)*(.14+.14*g2);d+=step(1.525,r)*smoothstep(1.95,1.945,r)*(.72+.2*g2+.12*g*f);d+=smoothstep(2.025,2.03,r)*smoothstep(2.27,2.262,r)*(.5+.12*g2+.05*g);d+=smoothstep(1.95,1.952,r)*step(r,2.027)*.06;d*=1.-.92*smoothstep(.006,.003,abs(r-2.214));return d;}`;
const planetF = t => `precision highp float;${dF}varying vec2 vUv;varying vec3 vO,vN,vP;uniform sampler2D uA,uB,uCl;uniform mat3 uRot;uniform vec3 uLD[4],uLI[4],uAtm,uPole,uCol;uniform float uAtmK,uTime,uDis,uIce,uHeat,uDet,uCloud,uFlat,uHot,uAmb,uVol,uCity,uDust,uDry;uniform int uRing;uniform vec4 uImp[4];uniform float uImpT[4];${noise}${ringFn}
void main(){vec3 O=normalize(vO),V=normalize(-vP);vec2 uv=vUv;
#ifdef GAS
float la=O.y,sp0=(sn(vec3(la*9.,3.,1.))*.6+.7*exp(-la*la*18.))*.05,ph=uTime*.045,p1=fract(ph),p2=fract(ph+.5),bl=abs(p1*2.-1.);vec2 wob=.0035*vec2(sn(O*7.+vec3(0.,0.,uTime*.05)),sn(O*8.+vec3(uTime*.05,5.,0.)));vec4 A=mix(texture2D(uA,uv+wob*p1+vec2(sp0*(p1-.5)*.5,0.)),texture2D(uA,uv+wob*p2+vec2(sp0*(p2-.5)*.5,0.)),bl);
#else
vec4 A=texture2D(uA,uv);
#endif
vec4 B=texture2D(uB,uv);vec3 col=pow(A.rgb,vec3(2.2));float em=A.a,sea=B.a;vec3 on=normalize(vN+(B.xyz*2.-1.-O)*(1.-uFlat));
if(uDet>.01){float f=26.;vec3 q=O*f;float d0=fbm(q,5);vec3 e=vec3(.02,0.,0.);vec3 gr=vec3(fbm(q+e.xyy,5)-d0,fbm(q+e.yxy,5)-d0,fbm(q+e.yyx,5)-d0)/.02;
#ifdef GAS
col*=1.+d0*.12*uDet;
#else
col*=1.+d0*.5*uDet*(1.-sea);on=normalize(on-(gr-O*dot(gr,O))*.22*uDet*(1.-sea));
#endif
}
float ic=smoothstep(1.02-uIce*1.25,1.12-uIce*1.25,abs(O.y)+.09*sn(O*4.)+.05*sn(O*11.));ic*=step(.01,uIce);col=mix(col,vec3(.8,.87,.93)*(.8+.2*sn(O*14.)*.5),ic);sea*=1.-ic;em*=1.-smoothstep(.3,.8,uIce);
float dry=uDry;
#ifdef EARTHY
float dp=clamp(1.-dot(col,vec3(2.2,5.,2.6))+.16*sn(O*9.),0.,1.);float bed=sea*smoothstep(dp-.12,dp+.02,dry*1.25),salt=sea*exp(-sq((dry*1.25-dp-.05)/.09))*step(.01,dry);vec3 soil=mix(vec3(.33,.2,.11),vec3(.5,.33,.2),.5+.5*sn(O*5.));float gr=(1.-sea)*smoothstep(0.,.35,dry+max(uHeat*2.,0.));col=mix(col,soil*(.55+col*1.6),max(bed,gr)*.92);col=mix(col,vec3(.72,.68,.6),clamp(salt*.75+bed*.18*smoothstep(.3,.7,sn(O*13.)),0.,1.));sea*=1.-bed;float pw=.5+.5*sn(O*7.+3.)*.7+.25*sn(O*23.);em*=smoothstep(1.-uCity-.12,1.-uCity+.12,pw*.8+.1)*step(.01,uCity);
#endif
vec3 n=normalize(uRot*on),gn=normalize(uRot*O);float cl=0.;
#ifdef CLOUDS
vec2 cuv=uv+vec2(uTime*.0007,0.);cl=texture2D(uCl,cuv).r*uCloud*(1.-ic*.5);if(uCloud>1.)cl=clamp(cl+(uCloud-1.)*(.55+.35*sn(O*3.+uTime*.02)+.2*sn(O*8.-uTime*.03)),0.,1.);
#endif
vec3 lit=vec3(0.),spec=vec3(0.),day=vec3(0.);for(int i=0;i<4;i++){vec3 L=uLD[i];float I=max(uLI[i].r,max(uLI[i].g,uLI[i].b));if(I<=0.)continue;float g=dot(gn,L),nl=dot(n,L);float sh=smoothstep(-.03-.1*min(uAtmK,1.),.12,g);float df=max(mix(nl,g,cl*.8),0.)*sh;
#ifdef GAS
df=pow(max(g*.95+.05,0.),.85)*sh;
#endif
vec3 red=exp(-(uAtm*uAtmK*1.1)/(max(g,0.)*3.+.22)*.55);if(uRing==1){float dn=dot(L,uPole);if(abs(dn)>.001){float tt=-dot(gn,uPole)/dn;if(tt>0.)df*=1.-.88*ringD(length(gn+L*tt),1);}}
#ifdef CLOUDS
vec3 Lo=L*uRot;vec3 so=normalize(O+Lo*.012);float cs=texture2D(uCl,vec2(fract(atan(so.z,-so.x)/6.2831853),1.-acos(clamp(so.y,-1.,1.))/3.14159265)+vec2(uTime*.0007,0.)).r*uCloud;df*=1.-.5*cs*(1.-cl);
#endif
lit+=uLI[i]*df*mix(vec3(1.),red,step(.01,uAtmK));day+=vec3(sh)*I;vec3 H=normalize(L+V);float s=pow(max(dot(normalize(mix(gn,n,.25)),H),0.),260.)*1.1+pow(max(dot(gn,H),0.),26.)*.12;spec+=uLI[i]*s*sea*sh*(1.-cl);}
if(uDust>.01){float dv=clamp(uDust*(1.15+.35*sn(O*2.6+uTime*.03)+.2*sn(O*7.)),0.,.96);col=mix(col,vec3(.3,.23,.17),dv);cl*=1.-dv;spec*=1.-dv;em*=1.-dv;}
vec3 c=mix(col,vec3(.9,.92,.95),cl*.94)*(lit*1.55+uAmb)+spec;float nt=1.-smoothstep(.0,.35,max(day.r,max(day.g,day.b)));
#ifdef CITY
c+=vec3(1.,.66,.3)*em*nt*1.7*(1.-cl*.85);
#endif
#ifdef EMIS
c+=mix(vec3(1.,.16,.02),vec3(1.,.62,.2),em*em)*em*(1.6+.5*sn(O*8.+uTime*.15))*max(uHot,.35)*1.4;
#endif
#ifdef HOTGAS
c+=vec3(1.,.25,.08)*em*1.1;
#endif
if(uVol>.01){float a=fbm(O*3.+7.,4),v=pow(max(0.,1.-abs(sn(O*4.+a*1.6))),9.),s=smoothstep(.62-.4*uVol,.95-.35*uVol,sn(O*3.3+a*.8+11.)),k=clamp(v*uVol+s*uVol*.8,0.,1.);c=mix(c,c*vec3(.5,.36,.3),uVol*.75);c+=mix(vec3(1.,.13,.015),vec3(1.,.55,.16),k*k)*k*k*2.6;}
float gl=smoothstep(.55,1.,uHeat);if(gl>0.){float ck=smoothstep(.72,.98,1.-abs(sn(O*5.+fbm(O*3.,3))));c+=vec3(1.,.25,.05)*(gl*gl*.8+ck*gl*1.8);}
for(int i=0;i<4;i++){float T=uImpT[i];if(T<0.)continue;vec3 k=uImp[i].xyz;float z=uImp[i].w,a=acos(clamp(dot(O,k),-1.,1.)),cool=exp(-T/14.);float rg=z*(1.+.25*sn(O*6./max(z,.15)));float in0=smoothstep(rg,rg*.55,a);float cr=.5+.5*fbm(O*6.+k*7.,5);vec3 hot=mix(vec3(1.,.09,.008),vec3(1.,.36,.07),clamp(cool*1.3-.3,0.,1.));c=mix(c,vec3(.03,.025,.022),in0*.8);float vein=pow(max(0.,1.-abs(sn(O*7.+fbm(O*5.+k*3.,4)*1.5))),5.);c+=hot*in0*cool*(.1+.55*cr*cr*cool+2.4*vein);float rim=smoothstep(rg*1.35,rg,a)*(1.-in0);c+=hot*rim*cool*1.5;float wv=T*.5;c+=vec3(1.,.72,.45)*exp(-sq((a-wv)/.05))*exp(-T*.9)*(z*3.+.4)*2.2;}
if(uDis>0.){float d=fbm(O*4.,5)*.5+.5;float e=uDis*1.15;if(d<e)discard;c+=vec3(1.,.5,.18)*smoothstep(e+.07,e,d)*5.;}
gl_FragColor=vec4(max(c,0.),1.);${dFe}}`;

const atmF = `precision highp float;${dF}varying vec3 vP;uniform vec3 uC,uLD[4],uLI[4],uAtm,uPole;uniform float uR,uH,uAtmK,uAur,uTime,uFade;${noise}
vec2 sph(vec3 d,float r){float b=dot(d,-uC),c=dot(uC,uC)-r*r,q=b*b-c;return q<0.?vec2(1e9,-1e9):vec2(-b-sqrt(q),-b+sqrt(q));}
void main(){vec3 d=normalize(vP);float Ra=uR*(1.+uH);vec2 o=sph(d,Ra);if(o.y<0.||o.x>1e8)discard;vec2 g=sph(d,uR);float t0=max(o.x,0.),t1=o.y;if(g.x>0.&&g.x<1e8)t1=g.x;const int N=14;float ds=(t1-t0)/float(N),od=0.;vec3 s=vec3(0.),au=vec3(0.);vec3 be=uAtm*uAtmK;
for(int i=0;i<N;i++){vec3 p=d*(t0+ds*(float(i)+.5))-uC;float r=length(p);vec3 n=p/r;float h=(r/uR-1.)/uH,de=exp(-h*5.)*(1.-smoothstep(.8,1.,h));float st=ds/(uR*uH);od+=de*st;for(int k=0;k<4;k++){float I=max(uLI[k].r,uLI[k].b);if(I<=0.)continue;float m=dot(n,uLD[k]);float vis=smoothstep(-.2,.1,m+h*.12);float ch=de*1.1/(max(m,0.)+.09);float c=dot(d,uLD[k]);float ph=.75*(1.+c*c)+.35*pow(max(c,0.),12.);s+=uLI[k]*vis*de*st*exp(-be*(ch*1.25+od*.35))*be*ph;}
if(uAur>0.){float la=abs(dot(n,uPole));float w=.045,cz=.925+.012*sn(n*5.+uTime*.08);float cu=exp(-sq((la-cz)/w*3.));if(cu>.01){float ni=1.;for(int k=0;k<4;k++)if(max(uLI[k].r,uLI[k].b)>0.)ni*=1.-smoothstep(-.12,.2,dot(n,uLD[k]));float ra=.35+.65*smoothstep(-.1,.7,sn(vec3(n.xz*26.,uTime*.12))+.5*sn(n*9.+uTime*.2));au+=mix(vec3(.08,1.,.42),vec3(.55,.16,.8),smoothstep(.25,.85,h))*cu*ra*ni*smoothstep(0.,.12,h)*(1.-h)*st;}}}
float al=1.-exp(-od*uAtmK*.32);gl_FragColor=vec4((s*.62+au*uAur*.5)*uFade,al*.55*uFade);float z=max(o.x,0.);gl_FragDepth=log2(1.+max(z*vW/max(length(vP),1e-6),0.))*uFC;}`;
const plainV = `${dV}varying vec3 vP;varying vec2 vUv;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;${dVe}}`;
const ringV = `${dV}varying vec3 vP;varying vec2 vR;void main(){vR=position.xz;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;${dVe}}`;
const ringF = `precision highp float;${dF}varying vec3 vP;varying vec2 vR;uniform vec3 uC,uLD[4],uLI[4],uPole;uniform float uR,uFade,uAmb;uniform int uRing;${noise}${ringFn}
void main(){float r=length(vR),d=ringD(r,uRing);if(d<.003)discard;vec3 V=normalize(-vP),p=(vP-uC)/uR;vec3 c=vec3(uAmb*.5);vec3 al=uRing==2?vec3(.45,.48,.5):mix(vec3(.62,.54,.42),vec3(.9,.82,.68),smoothstep(1.4,1.9,r))*(.96+.05*sin(r*61.)+.04*sin(r*23.));
for(int i=0;i<4;i++){float I=uLI[i].r+uLI[i].b;if(I<=0.)continue;vec3 L=uLD[i];float b=dot(p,L),q=length(p-L*b);float sh=b>0.?1.:smoothstep(.985,1.02,q);float s1=dot(L,uPole),s2=dot(V,uPole);float same=s1*s2>0.?1.:.28+.5*(1.-d);float fw=pow(max(dot(-V,L),0.),8.);c+=uLI[i]*sh*(same*(.45+.55*smoothstep(0.,.25,abs(s1)))+fw*.9*(1.-d*.6));}
gl_FragColor=vec4(al*al*c*1.25,min(d*1.25,1.)*uFade);${dFe}}`;

const starF = `precision highp float;${dF}varying vec3 vO,vP;varying vec2 vUv;uniform vec3 uCol;uniform float uTime,uDis,uGran,uSpot,uPow;uniform mat3 uRot;uniform vec4 uImp[4];uniform float uImpT[4];${noise}
void main(){vec3 O=normalize(vO),V=normalize(-vP);float mu=clamp(dot(normalize(uRot*O),V),0.,1.);float t=uTime*.05;vec3 q=O*uGran;float w=sn(q*.35+t*.6);float g=0.,a=.55;vec3 k=q+w*.5;for(int i=0;i<4;i++){g+=a*(1.-abs(sn(k+vec3(0.,t*(1.+float(i)*.5),0.)))*1.6);k=k*2.07+5.;a*=.5;}
float big=fbm(O*2.2+vec3(t*.2),4);float sm=sn(O*vec3(2.6,5.,2.6)+vec3(t*.05,0.,3.))+.35*sn(O*9.+t*.1);float bl=smoothstep(.12,.5,abs(O.y))*smoothstep(.75,.45,abs(O.y));float sp=smoothstep(.78,1.02,sm+bl*.32)*uSpot;float um=smoothstep(.95,1.2,sm+bl*.32)*uSpot;float fc=smoothstep(.35,.75,rdg(O*4.+t*.3,4))*smoothstep(.75,.2,mu);
float I=(.62+.8*g+.34*big)*(1.-sp*.62)*(1.-um*.75)+fc*.7;float ld=.32+.68*pow(mu,.55);vec3 c=uCol*mix(vec3(1.,.93,.8),vec3(1.,.55,.25),(1.-mu)*.75)*I*ld*uPow;c+=uCol*vec3(1.,.5,.25)*pow(1.-mu,5.)*uPow*.45;
for(int i=0;i<4;i++){if(uImpT[i]<0.)continue;float ag=acos(clamp(dot(O,uImp[i].xyz),-1.,1.)),T=uImpT[i];c+=uCol*exp(-sq((ag-T*.35)/.09))*exp(-T*.5)*6.+vec3(1.)*exp(-ag*ag*40.)*exp(-T*.4)*5.;}
if(uDis>0.){float d=fbm(O*4.,5)*.5+.5;if(d<uDis*1.15)discard;c+=vec3(3.,1.4,.5)*smoothstep(uDis*1.15+.08,uDis*1.15,d);}gl_FragColor=vec4(max(c,0.),1.);${dFe}}`;
const billV = `${dV}varying vec2 vQ;varying vec3 vP;uniform float uSize;void main(){vQ=position.xy;vec4 c=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*uSize;vP=c.xyz;gl_Position=projectionMatrix*c;${dVe}}`;
const coronaF = `precision highp float;${dF}varying vec2 vQ;uniform vec3 uCol;uniform float uTime,uIn,uPow,uProm;${noise}
void main(){float r=length(vQ);if(r>1.)discard;float x=r/uIn;vec2 u=vQ/max(r,1e-4);float t=uTime*.03;float st=fbm(vec3(u*2.6,t+x*.22),5)*.5+.5,fi=fbm(vec3(u*11.,t*1.6-x*.35),4)*.5+.5;float e=max(x-1.,0.);float fall=1./(1.+e*e*16.+e*6.);float c=fall*(.35+.9*st*st+.35*fi*st)*smoothstep(1.,.25,r);c+=exp(-e*13.)*.9;c*=smoothstep(.93,1.01,x)*.55+.0;
float p=0.;if(uProm>0.&&x<1.5){float a=atan(u.y,u.x);float s=sn(vec3(u*2.4,t*.9+4.));float hgt=.03+.26*smoothstep(.42,.85,s);float lp=fbm(vec3(u*13.,e*16.-t*3.),5);p=smoothstep(hgt,hgt*.15,e)*smoothstep(.38,.7,s)*smoothstep(-.12,.42,lp+.12)*step(.99,x)*2.6;}
vec3 k=uCol*c*uPow+vec3(1.,.27,.09)*p*uProm;gl_FragColor=vec4(k,1.);${dFe}}`;
const flashF = `precision highp float;${dF}varying vec2 vQ;uniform vec3 uCol;uniform float uA,uRingR;${noise}
void main(){float r=length(vQ);if(r>1.)discard;float s=exp(-r*r*22.)*2.6+exp(-r*5.)*.7*smoothstep(1.,.4,r);float w=exp(-sq((r-uRingR)/.035))*.55*(1.-uRingR);float n=.75+.5*sn(vec3(normalize(vQ+1e-5)*4.,uRingR*4.));gl_FragColor=vec4(uCol*(s*(1.-uRingR*.6)+w*n)*uA,1.);${dFe}}`;
/* Gas thrown off by a dying star */
const shellF = `precision highp float;${dF}varying vec2 vQ;uniform vec3 uCol,uCol2;uniform float uA,uRingR;${noise}
void main(){float r=length(vQ);if(r>1.)discard;float R=uRingR*.82+.02,z=1./max(R,.12);float n=fbm(vec3(vQ*z*2.2,uRingR*.5+3.),6);float d=r-R*(1.+n*.2);float sh=exp(-sq(d/(.025+.1*R)))*(.5+1.7*max(n+.25,0.));float in0=smoothstep(R*1.05,R*.2,r);float fl=pow(max(0.,1.-abs(sn(vec3(vQ*z*3.+n*2.2,2.)))),2.5)*in0*smoothstep(-.1,.5,n);vec3 c=mix(uCol,uCol2,smoothstep(.25*R,R*1.02,r));gl_FragColor=vec4(c*(sh*.42+in0*(.05+.2*max(n,0.))+fl*.1)*uA*smoothstep(1.,.9,r),1.);${dFe}}`;
/* Ribbon used for pulsar beams and comet tails */
const ribV = `${dV}varying vec2 vQ;uniform vec3 uO,uD,uK;uniform float uL,uW0,uW1;void main(){float t=position.x,s=position.y;vec3 c=uO+uD*uL*t+uK*t*t,tg=normalize(uD*uL+uK*2.*t),e=normalize(c),sd=cross(tg,e);float l=length(sd);sd=l>1e-4?sd/l:vec3(0.,1.,0.);vQ=vec2(t,s);gl_Position=projectionMatrix*viewMatrix*vec4(c+sd*s*mix(uW0,uW1,pow(t,.75)),1.);${dVe}}`;
const ribF = `precision highp float;${dF}varying vec2 vQ;uniform vec3 uCol;uniform float uA,uTime;uniform int uMode;${noise}
void main(){float t=vQ.x,s=vQ.y,a;vec3 c=uCol;if(uMode==0){a=exp(-s*s*7.)*pow(1.-t,2.2)*(.8+.35*sn(vec3(t*9.-uTime*3.,s*3.,1.)));a+=exp(-s*s*60.)*pow(1.-t,3.)*1.6;}else if(uMode==1){float n=fbm(vec3(s*5.+sn(vec3(t*4.-uTime*.5,2.,0.))*.35,t*2.4-uTime*.7,3.),5);a=exp(-s*s*5.)*pow(1.-t,1.6)*(.55+1.1*max(n+.25,0.))*smoothstep(0.,.02,t);}else{float n=fbm(vec3(s*9.,t*1.3-uTime*.08,7.),4);a=exp(-s*s*3.5)*pow(1.-t,1.9)*(.75+.5*n)*smoothstep(0.,.03,t);}gl_FragColor=vec4(c*max(a,0.)*uA,1.);${dFe}}`;

const lensFn = `
uniform int uNL;uniform vec3 uLp[14],uLq[14];uniform vec4 uLr[14];uniform float uS;
vec3 lens(vec3 p){vec3 q=p;float best=1e9;for(int i=0;i<14;i++){if(i>=uNL)break;vec3 e=p-uLp[i];float d=max(length(e),1e-9);vec4 r=uLr[i];if(r.w<.5){float x=clamp(d/r.x,1.,r.z);float dc=r.y*(1.+pow(x-1.,.36));dc=exp(mix(log(dc),log(d),uS));if(dc>d&&d/r.z/r.x<best){best=d/r.z/r.x;q=uLq[i]+e/d*dc;}}else if(d<r.y*5.&&best>1e8){float a=1.2*r.y;q=uLq[i]+e/d*sqrt(sqrt(d*d*d*d+a*a*a*a));}}return q;}`;
const partV = `${dV}attribute vec3 aV,aC;attribute vec4 aX;varying vec3 vC;varying float vA;uniform vec3 uCam,uSP[4],uSL[4];uniform vec2 uTau;uniform float uPx,uClock,uU,uDim;${lensFn}
void main(){float ch=aX.y;if(aX.x<=0.){gl_Position=vec4(2.,2.,2.,1.);vW=0.;return;}vec3 p=position;if(ch<1.5){float t=ch<.5?uTau.x:uTau.y;p+=aV*t;if(ch<.5)p=lens(p);}vec3 l=vec3(.012);for(int i=0;i<4;i++){float s=max(uSL[i].r,uSL[i].b);if(s<=0.)continue;vec3 e=p-uSP[i];l+=uSL[i]*pow(s/max(dot(e,e),1e-4),.16)*.55/s;}
vec4 v=viewMatrix*vec4((p-uCam)*uU,1.);gl_Position=projectionMatrix*v;float hot=exp(-(uClock-aX.z)/7.);float s=aX.x*uPx*(1.+hot*.5)*(ch>1.5?.62:1.);float d=-v.z/uU;float sz=s*(1.+.9*smoothstep(1.6,.1,d));vA=min(sz,1.4)/1.4*uDim*(ch<.5||ch>1.5?1.:.85);gl_PointSize=max(sz,1.4);vC=aC*l+mix(vec3(1.,.2,.04),vec3(1.,.72,.42),hot)*hot*2.6;${dVe}}`;
const partF = `precision highp float;${dF}varying vec3 vC;varying float vA;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;gl_FragColor=vec4(vC,vA*(1.-r*r));${dFe}}`;

const lineV = `attribute vec3 a0,a1;attribute vec4 c0,c1;attribute float aW;varying vec4 vC;varying float vS;${dV}uniform vec2 uRes;void main(){vec4 A=projectionMatrix*viewMatrix*vec4(a0,1.),B=projectionMatrix*viewMatrix*vec4(a1,1.);const float e=.001;if(A.w<e&&B.w<e){gl_Position=vec4(2.,2.,2.,1.);vW=0.;return;}if(A.w<e)A=mix(A,B,(e-A.w)/(B.w-A.w));if(B.w<e)B=mix(B,A,(e-B.w)/(A.w-B.w));vec2 p=A.xy/A.w*uRes,q=B.xy/B.w*uRes,d=q-p;float l=length(d);d=l>1e-3?d/l:vec2(1.,0.);vec4 P=position.x<.5?A:B;vec2 n=vec2(-d.y,d.x);float w=aW+1.2;vS=position.y*w;P.xy+=(n*position.y*w+d*(position.x<.5?-1.:1.)*.25)/uRes*P.w;vC=position.x<.5?c0:c1;vC.a*=1.;gl_Position=P;${dVe}}`;
const lineF = `precision highp float;varying vec4 vC;varying float vS;${dF}uniform float uHalf;void main(){float a=smoothstep(1.7,.2,abs(vS));gl_FragColor=vec4(vC.rgb,vC.a*a);${dFe}}`;

const glintV = `${dV}attribute vec3 aC;attribute float aS;varying vec3 vC;void main(){vC=aC;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);gl_PointSize=aS;${dVe}}`;
const glintF = `precision highp float;${dF}varying vec3 vC;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);gl_FragColor=vec4(vC*(exp(-r*r*9.)*1.4+exp(-r*3.5)*.25*smoothstep(1.,.5,r)),1.);${dFe}}`;

const gridV = `${dV}varying vec2 vG;varying float vD;uniform vec3 uOf;uniform vec4 uM[24];uniform int uNM;uniform float uExt;void main(){vec2 g=position.xz*uExt;float y=0.;for(int i=0;i<24;i++){if(i>=uNM)break;vec2 e=g-uM[i].xy;float s=uM[i].w;y-=uM[i].z*s/sqrt(dot(e,e)+s*s);}vG=g;vD=-y;vec4 v=viewMatrix*vec4(uOf+vec3(g.x,y,g.y),1.);gl_Position=projectionMatrix*v;${dVe}}`;
const gridF = `precision highp float;${dF}varying vec2 vG;varying float vD;uniform vec2 uGo;uniform float uExt,uCell,uDep;float ln(vec2 p,float c){vec2 q=p/c,f=abs(fract(q-.5)-.5)/fwidth(q);return 1.-min(min(f.x,f.y),1.);}void main(){float r=length(vG)/uExt;vec2 p=vG+uGo;float a=ln(p,uCell)*.32+ln(p,uCell*5.)*.4;float dp=clamp(vD/uDep,0.,1.);vec3 c=mix(vec3(.42,.47,.55),vec3(1.,.66,.33),smoothstep(.03,.6,dp));gl_FragColor=vec4(c*(1.+dp*1.4),a*smoothstep(1.,.35,r)*(.5+dp));${dFe}}`;
const hzF = `precision highp float;${dF}varying vec2 vR;varying vec3 vP;uniform float uI,uOu;void main(){float r=length(vR);float e=smoothstep(uI,uI*1.06,r)*smoothstep(uOu,uOu*.94,r);float b=smoothstep(.012,.0,abs(r-uI)/uOu)+smoothstep(.012,.0,abs(r-uOu)/uOu);gl_FragColor=vec4(vec3(.24,.62,.42),e*.065+b*.2);${dFe}}`;
const hillF = `precision highp float;${dF}varying vec3 vO,vP;varying vec2 vUv;uniform mat3 uRot;uniform vec3 uCol;void main(){float m=abs(dot(normalize(vO),normalize(-vP)));gl_FragColor=vec4(uCol,pow(1.-m,3.)*.4+.018);${dFe}}`;

const skyF = `precision highp float;varying vec3 vP;uniform mat3 uGal;${noise}
void main(){vec3 d=normalize(vP),g=d*uGal;float b=g.y,l=atan(g.z,g.x);float cz=exp(-l*l*.55);float w=.1+.1*cz;float n=fbm(g*3.,8),n2=fbm(g*7.+n,8);float band=exp(-pow(abs(b+n*.035)/w,1.55));float core=exp(-(l*l*3.2+b*b*36.));float du=smoothstep(-.02,.42,fbm(vec3(g.x*2.4,g.y*7.5,g.z*2.4)+5.,8)+.23*exp(-b*b*260.))*exp(-b*b*70.)*(.55+.45*cz);
vec3 c=mix(vec3(.3,.36,.5),vec3(.78,.62,.46),cz*.75)*band*(.6+.8*max(n2+.25,0.))*(.35+.8*cz);c+=vec3(1.,.8,.58)*core*.95;c*=1.-du*.9;float hii=smoothstep(.38,.72,fbm(g*9.+20.,5)+.1)*band*(1.-du);c+=vec3(.85,.24,.3)*hii*.18;float ne=smoothstep(.1,.75,fbm(g*1.5+9.,6));c+=vec3(.06,.09,.17)*ne*.16+vec3(.13,.05,.11)*smoothstep(.2,.8,fbm(g*1.9-7.,6))*.12;float s=pow(h33(floor(g*420.)).x,60.);c+=vec3(.8,.85,1.)*s*band*.5;gl_FragColor=vec4(c*.085+vec3(.0011,.0013,.0019),1.);}`;
const bgV = `varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=0.;}`;
const bgF = `precision highp float;varying vec3 vP;uniform samplerCube uSky;uniform float uK;void main(){gl_FragColor=vec4(textureCube(uSky,vP).rgb*uK,1.);gl_FragDepth=1.;}`;
const starPV = `attribute vec3 aC;attribute float aS;varying vec3 vC;varying float vA;uniform float uPx;void main(){float s=aS*uPx;vA=min(s/1.5,1.);vC=aC;gl_PointSize=max(s,1.5)*1.9;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=0.;}`;
const starPF = `precision highp float;varying vec3 vC;varying float vA;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);gl_FragColor=vec4(vC*exp(-r*5.)*vA*vA,1.);gl_FragDepth=1.;}`;

/* Black holes: photon paths are integrated through the Schwarzschild field for each pixel near the hole. */
const lensF = `precision highp float;varying vec2 vUv;uniform sampler2D uT,uZ;uniform samplerCube uSky;uniform int uN,uSteps;uniform vec3 uP[3],uAx[3],uDisk[3];uniform vec2 uTan;uniform mat3 uCamM;uniform float uTime,uLF;${noise}
vec3 bg(vec3 d){vec3 v=d*uCamM;vec3 sk=textureCube(uSky,d).rgb;if(v.z>-.02)return sk;vec2 u=v.xy/-v.z/uTan*.5+.5;vec2 e=smoothstep(vec2(0.),vec2(.04),u)*smoothstep(vec2(1.),vec2(.96),u);return mix(sk,texture2D(uT,clamp(u,0.,1.)).rgb,e.x*e.y);}
vec4 disk(vec3 h,vec3 ax,vec3 dir,float glow){float r=length(h);float inn=smoothstep(2.4,3.1,r),ou=smoothstep(11.5,6.,r);if(inn*ou<=0.)return vec4(0.);vec3 u=normalize(abs(ax.y)>.95?cross(ax,vec3(1.,0.,0.)):cross(ax,vec3(0.,1.,0.))),w=cross(ax,u);float a=atan(dot(h,w),dot(h,u));float om=2.6/pow(r,1.5);float s=0.;for(int k=0;k<2;k++){float ph=fract(uTime*.05+float(k)*.5);float an=a-om*(ph-.5)*20.;vec2 c=vec2(cos(an),sin(an));float n=fbm(vec3(c*r*.55,r*2.3+float(k)*9.),5)+.6*fbm(vec3(c*1.6,r*7.),4);s+=n*(1.-abs(ph*2.-1.));}
float den=inn*ou*clamp(.62+s*.95,0.,1.5);vec3 vel=normalize(cross(ax,h));float be=sqrt(.5/max(r-1.,.6));float D=sqrt(1.-be*be)/(1.+be*dot(vel,dir));D*=sqrt(max(1.-1./r,.05));float T=pow(3./r,.8)*D;vec3 c=mix(vec3(1.,.2,.04),vec3(1.,.62,.3),smoothstep(.25,.75,T));c=mix(c,vec3(1.,.93,.85),smoothstep(.7,1.25,T));c=mix(c,vec3(.75,.86,1.),smoothstep(1.2,1.7,T));return vec4(c*den*pow(D,3.)*pow(3./r,1.5)*3.7*glow,clamp(den*1.1,0.,.96)*min(glow*2.,1.));}
void main(){vec3 vd=vec3((vUv*2.-1.)*uTan,-1.);float vl=length(vd);vec3 d=uCamM*(vd/vl);vec3 col=texture2D(uT,vUv).rgb;float z=(exp2(texture2D(uZ,vUv).r*uLF)-1.)*vl;int hit=-1;float bb=1e9;for(int i=0;i<3;i++){if(i>=uN)break;float rs=uDisk[i].x,t=dot(uP[i],d);float D=length(uP[i]);if(t<0.&&D>24.*rs)continue;if(z<D-13.*rs)continue;float b=length(uP[i]-d*max(t,0.))/rs;if(b<24.&&b<bb){bb=b;hit=i;}}
if(hit>=0){vec3 C=uP[0],ax=uAx[0],pr=uDisk[0];if(hit==1){C=uP[1];ax=uAx[1];pr=uDisk[1];}if(hit==2){C=uP[2];ax=uAx[2];pr=uDisk[2];}float rs=pr.x;vec3 x=-C/rs;float R=25.;float b0=dot(x,d),q=b0*b0-dot(x,x)+R*R;if(dot(x,x)>R*R)x+=d*(-b0-sqrt(max(q,0.)));vec3 v=d,x0=x;float h2=dot(cross(x,v),cross(x,v));vec3 acc=vec3(0.);float tr=1.;bool cap=false;float zz=z/rs;float gone=0.;gone=length(x+C/rs);
for(int i=0;i<160;i++){if(i>=uSteps)break;float r=length(x);if(r<1.02){cap=true;break;}if(r>R+.5&&dot(x,v)>0.)break;float st=clamp(r*.11,.03,2.2);if(r<4.)st*=.75;vec3 a=-1.5*h2*x/pow(r,5.);vec3 v1=v+a*st*.5,x1=x+v1*st;float r1=length(x1);vec3 a1=-1.5*h2*x1/pow(max(r1,.7),5.);vec3 vn=v1+a1*st*.5;float s0=dot(x,ax),s1=dot(x1,ax);if(s0*s1<0.){vec3 h=mix(x,x1,s0/(s0-s1));if(gone<zz){vec4 k=disk(h,ax,normalize(vn),pr.y);acc+=k.rgb*tr;tr*=1.-k.a;}}gone+=st;x=x1;v=vn;if(tr<.02)break;}
float fd=smoothstep(24.,15.,bb);vec3 o=normalize(mix(d,normalize(v),fd));bool front=z<length(C)-1.2*rs;vec3 back=(cap&&!front)?vec3(0.):front?col:bg(o);col=acc+back*tr;}
gl_FragColor=vec4(col,1.);}`;
const outF = `precision highp float;
#define sq(x) ((x)*(x))
varying vec2 vUv;uniform sampler2D uT;uniform float uExp,uTime,uVig,uFade,uAsp;uniform vec4 uGW;vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}void main(){vec2 uv=vUv;float gw=0.;if(uGW.z>0.||uGW.w>=0.){vec2 d=(vUv-uGW.xy)*vec2(uAsp,1.);float r=length(d)+1e-4;gw=uGW.z*sin(r*70.-uTime*11.)*exp(-r*2.2)*smoothstep(.0,.05,r);if(uGW.w>=0.)gw+=.016*sin(r*46.-uGW.w*26.)*exp(-sq((r-uGW.w*.42)/.2))*exp(-uGW.w*.45);uv+=d/r*gw/vec2(uAsp,1.);}vec3 c=texture2D(uT,uv).rgb*uExp*(1.+gw*26.)+vec3(.35,.5,.8)*max(gw,0.)*1.1;vec2 q=vUv-.5;c*=1.-dot(q,q)*uVig;c=aces(c*.82)*uFade;c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*60.,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(c,1.);}`;
return { S, M, noise, shellF, bakeV, bakeF, cloudF, planetV, planetF, atmF, plainV, ringV, ringF, starF, billV, coronaF, flashF, ribV, ribF, partV, partF, lineV, lineF, glintV, glintF, gridV, gridF, hzF, hillF, skyF, bgV, bgF, starPV, starPF, lensF, outF };
})();
