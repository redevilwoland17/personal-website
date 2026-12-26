// world.js: one plain, one horizon, one walk. Raw WebGL2, no libraries.
// Every scene stands on the same mirror-like plain; scrolling walks the camera across it
// while the hour changes. The physics behind each scene is noted where it is computed.

const COMMON = `
uniform vec2 res; uniform float hy, S, T, cam, cx, ox; uniform vec3 k0, k1, k2, ks, kg; uniform vec4 kp; uniform vec3 wind;
float part(float X,float Z,float h){vec2 d=vec2(X/Z,(h*.75-1.5)/Z)-wind.xy;return wind.z*sign(d.x+1e-4)*exp(-dot(d,d)*22.)*h*.20;}
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
vec3 sky(vec2 q){float y=max(q.y,0.);vec3 c=mix(k2,k1,1.-exp(-y*7.5));c=mix(c,k0,1.-exp(-y*2.1));vec2 d=q-kp.yz;d.y*=1.25;float r=length(d);
 return c+ks*kp.w*(exp(-r*9.)*.30+exp(-r*2.6)*.10+smoothstep(.0265,.0245,r)*2.6);}
vec4 clip(vec2 s,float z){return vec4((s+vec2(res.x*.5+ox,hy))/res*2.-1.,clamp(z/400.,0.,1.)*2.-1.,1);}`;

const FULL = 'out vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0,1);}';

// Entangled pairs from a crystal (type-II down-conversion). Even vertices are one photon, the next odd
// vertex is its twin at exactly minus its transverse momentum, carrying the missing energy (colour -m).
const PHOTON_V = `uniform vec2 res,eve;uniform float seed,S,hy,R,C,px,evr,ox;out vec3 col;out float a;
uint h(uint x){x^=x>>16;x*=0x7feb352dU;x^=x>>15;x*=0x846ca68bU;x^=x>>16;return x;}
float r(inout uint s){s=h(s+0x9e3779b9U);return float(s>>8)/16777216.;}
vec3 hue(float m){vec3 g=vec3(1.,.50,.13),w=vec3(1.,.82,.58),b=vec3(.20,.40,1.);
 if(m<=0.)return mix(g,vec3(.86,.05,.03),smoothstep(0.,4.5,-m));
 vec3 c=mix(g,w,smoothstep(0.,2.2,m));c=mix(c,b,smoothstep(2.,6.,m));return mix(c,vec3(.05,.10,.72),smoothstep(7.,10.,m));}
void main(){uint id=uint(gl_VertexID);bool twin=(id&1U)==1U;uint s=h((id>>1)*1973U+uint(seed)*9277U+7U);
 float f=6.2831853*r(s);
 // A comb of colours: each tooth is its own circle, r^2 = R^2(1 + m D). Within a tooth: sinc^2 phase matching.
 float g1=r(s),g2=r(s),z=sqrt(-2.*log(max(g1,1e-5)))*cos(6.2831853*g2);
 float m=r(s)<.34?0.:clamp(round(z*3.1+1.15),-6.,11.);float x0=m*.062+(m>0.?m*m*.0012:0.);
 float jit=fract(sin(m*12.9898+4.1)*43758.5453),w=m==0.?1.5:mix(.35,1.,jit*jit),kap=mix(170.,300.,jit),x=0.;
 for(int i=0;i<8;i++){float t=tan(3.14159*(r(s)-.5))*.016,y=kap*t,g=abs(y)<1e-4?1.:sin(y)/y;x=t;if(r(s)<pow(g*g,.45)*(1.+pow(t/.016,2.))*.40)break;}
 if(r(s)>.988)x=(r(s)-.5)*6.;
 float r2=R*R*(1.+x0+x);vec2 q=vec2(sin(f),cos(f))*sqrt(max(r2,0.))+vec2(0,C);if(r2<=0.)q=vec2(9);
 // An eavesdropper touching either photon marks both, and spoils their agreement.
 float d=min(length(q-eve),length(q+eve)),hit=evr>0.?smoothstep(evr,evr*.35,d):0.;
 uint s2=h(s+(twin?77U:0U));vec2 kick=vec2(r(s2)-.5,r(s2)-.5)*hit*evr*.9;
 col=mix(hue(twin?-m:m)*w,vec3(.75,.90,1.)*1.7,hit*.8);a=.35+.8*r(s);
 if(twin)q=-q;q+=kick;
 gl_Position=vec4((q.x*S+ox)/res.x*2.,(q.y*S+hy)/res.y*2.-1.,0,1);gl_PointSize=px*(.8+1.1*pow(r(s),6.));}`;

const BG_F = `in vec2 v;uniform sampler2D ph,g1,g2,g3,g4;uniform float ring,pump,rp;uniform vec2 pup;out vec4 o;${COMMON}
void main(){vec2 fc=v*res,q=(fc-vec2(res.x*.5+ox,hy))/S;float d=max(-q.y,0.),below=step(q.y,0.);vec2 uv=v;vec3 c;
 if(q.y>=0.)c=sky(q);
 else{float z=1.5/max(d,.0015);vec2 w=vec2(q.x*z+cx,z+cam);float a=smoothstep(0.,.09,d);
  float n=ns(w*vec2(.55,1.5)+vec2(0,T*.10))-.5,n2=ns(w*vec2(1.5,5.)-vec2(0,T*.16))-.5,n3=ns(w*vec2(3.,17.))-.5;
  vec2 r=vec2(q.x+(n*.5+n2*.3)*.030*a,d+(n*.055+n2*.040+n3*.022)*a*(.3+d));
  uv+=vec2((n*.5+n2*.25)*.012,(n*.034+n2*.020+n3*.010))*a*(.35+d)*vec2(res.y/res.x,1.);
  float f=mix(kp.x,1.,pow(1.-min(d*1.15,1.),5.));float gr=.86+.22*ns(w*vec2(9.,26.))+.12*n;
  vec3 g=kg*gr*(1.+.7*exp(-length(q-vec2(kp.y,0.))*2.2)*step(.1,kp.w-1.));
  c=mix(mix(g,sky(r),f),sky(vec2(q.x,.004)),exp(-d*42.)*.9);}
 if(ring>.003){vec3 p=texture(ph,uv).rgb;float edge=smoothstep(-.002,.03,uv.y);
  if(below>.5){vec2 k=vec2(0,1./res.y)*(1.+9.*d);p=(p*2.+texture(ph,uv+k).rgb+texture(ph,uv-k).rgb+(texture(ph,uv+k*2.2).rgb+texture(ph,uv-k*2.2).rgb)*.6)/5.2;}
  vec3 gl=texture(g1,uv).rgb*.30+texture(g2,uv).rgb*.34+texture(g3,uv).rgb*.36+texture(g4,uv).rgb*.50;
  float fr=mix(1.,.40+.42*exp(-d*3.),below);c+=(p*.78+gl*.50)*fr*ring*edge;
  float pr=length(q-pup);
  c+=(vec3(.30,.16,1.)*exp(-max(pr-rp,0.)*30.)*.34+vec3(.75,.62,1.)*exp(-max(pr-rp,0.)*210.)*.9+vec3(.16,.08,.7)*exp(-pr*pr*46.)*.10)*mix(1.,.62,below)*pump;
  c*=1.-(1.-smoothstep(rp-.0022,rp+.0006,pr))*min(pump*1.4,1.);}
 o=vec4(c,1);}`;

// A stalk: a thin leg with two knees, drawn standing (0), mirrored in the plain (1) or lying down as its shadow (2).
const STALK_V = `${COMMON}layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec2 dy;uniform int kind;uniform float px;out float al,t,dep,day,ed,hf;
void main(){int i=gl_VertexID,seg=i>>1;float side=(i&1)==0?-1.:1.,Z=a.y-cam,h=dy.x;day=step(.5,a.z)*step(a.z,1.5);
 float ts[5]=float[5](0.,.36,.70,.985,1.);float kx[5]=float[5](0.,b.x,b.y,0.,0.);float t0=ts[seg],lean=b.z*sin(dy.y);
 vec2 p=vec2(a.x-cx+h*(kx[seg]+lean*t0*t0)+part(a.x-cx,Z,h)*t0*t0,h*t0);int nx=min(seg+1,4),pv=max(seg-1,0);
 vec2 dir=normalize(vec2(h*(kx[nx]-kx[pv]+lean*(ts[nx]*ts[nx]-ts[pv]*ts[pv])),h*(ts[nx]-ts[pv]))+1e-5);
 float th=(.010+.0040*min(h,9.))*mix(1.15,.55,t0);if(seg==1||seg==2)th*=1.55;
 vec3 P=vec3(p,Z);if(kind==2){vec2 sd=normalize(vec2(-kp.y,-1.));float L=p.y/max(kp.z*1.05,.05);P=vec3(p.x+sd.x*L,0.,max(Z+sd.y*L,.6));}
 if(kind==1)P.y=-P.y;vec2 s=vec2(P.x,P.y-1.5)/P.z*S;vec2 n=kind==2?vec2(1,0):vec2(dir.y,-dir.x*(kind==1?-1.:1.));
 float wd=th/P.z*S;al=min(wd/px,1.)*smoothstep(1.2,3.4,Z)*smoothstep(150.,110.,Z);hf=max(wd,px)*.5;ed=side*(hf+1.);s+=n*ed;t=t0;dep=Z;gl_Position=Z<.8||h<.01?vec4(9,9,9,1):clip(s,P.z);}`;
const STALK_F = `in float al,t,dep,day,ed,hf;out vec4 o;uniform int kind;${COMMON}
void main(){float fog=1.-exp(-dep*.010);vec3 ink=mix(vec3(.006,.006,.012),vec3(.055,.036,.026),day);vec3 c=mix(ink,k2*.62,fog*.8);float A=al*clamp(hf+.5-abs(ed),0.,1.);
 if(kind==1)A*=.55*(1.-t*.55);if(kind==2){c=kg*vec3(.30,.30,.42);A*=.62*(1.-.62*t)*smoothstep(1.2,2.2,kp.w);}o=vec4(c*A,A);}`;

// What the stalks carry: lamps that flash (kinds 0, 2 and 3) or stones too heavy for their legs (kind 1).
const HEAD_V = `${COMMON}layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec2 dy;uniform int kind;uniform float want,wake;out vec3 col;out float g,dep,fade,sd;
void main(){float h=dy.x,Z=a.y-cam,r=a.w,stone=step(.5,a.z)*step(a.z,1.5);vec3 P=vec3(a.x-cx+h*b.z*sin(dy.y)+part(a.x-cx,max(Z,.8),h),h+r*.72*stone,Z);if(kind==1)P.y=-P.y;
 vec2 s=vec2(P.x,P.y-1.5)/P.z*S;g=exp(5.*(cos(dy.y)-1.));sd=b.w;dep=Z;fade=smoothstep(1.2,3.4,Z)*smoothstep(150.,110.,Z)*(a.z<.5?wake:1.);
 col=a.z<.5?vec3(1.,.55+.14*b.w,.20):a.z<2.5?vec3(1.,.60,.24):vec3(.42,.62,1.);
 gl_PointSize=min(stone>.5?r*2.6/P.z*S:max(.125/P.z*S,1.7)*(4.6+4.2*g),900.);
 gl_Position=(Z<.8||h<.01||abs(want-stone)>.5)?vec4(9,9,9,1):clip(s,P.z);}`;
const HEAD_F = `in vec3 col;in float g,dep,fade,sd;out vec4 o;uniform int kind;uniform float want;uniform vec4 hush;${COMMON}
void main(){vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;
 if(want>.5){if(kind==1)p.y=-p.y;p*=1.3;float a=atan(p.y,p.x),R=.86+.07*sin(a*3.+sd*40.)+.05*sin(a*5.+sd*70.);vec2 e=p*vec2(1.,1.22);float d=length(e),m=smoothstep(R,R-.05,d);if(m<=.02)discard;
  vec3 n=normalize(vec3(e/R,sqrt(max(1.-d*d/(R*R),0.))));float df=max(dot(n,normalize(vec3(kp.y*2.6,.55,-.35))),0.),rim=pow(1.-n.z,3.);
  float t=ns(e*5.+sd*90.)*.5+ns(e*14.+sd*50.)*.3;vec3 c=vec3(.36,.29,.22)*(.55+.6*t);
  c=c*(df*ks*2.3*min(kp.w/3.2,1.)+mix(kg*.55,k0*1.1,n.y*.5+.5)*.9)+ks*rim*max(dot(n,normalize(vec3(kp.y,.1,-1.)))*.5+.5,0.)*.30*min(kp.w/3.2,1.);
  c=mix(c,k2*.7,(1.-exp(-dep*.010))*.7);float A=m*(kind==1?.42:1.)*fade;o=vec4(c*A,A);return;}
 float d=length(p),k=(exp(-d*d*42.)*(.9+10.*g)+exp(-d*5.2)*(.02+.72*g))*smoothstep(1.,.6,d);
 vec2 b=max(hush.xy-gl_FragCoord.xy,gl_FragCoord.xy-hush.zw);k*=mix(.16,1.,smoothstep(0.,hush.z*.10+1.,max(b.x,b.y))); // lamps behind words burn low
 o=vec4(col*k*(kind==1?.42:1.)*fade,0.);}`;

const LEG_V = 'layout(location=0)in vec3 p;layout(location=1)in vec4 q;uniform vec2 res;out vec4 k;void main(){k=q;gl_Position=vec4(p.xy/res*2.-1.,clamp(p.z/400.,0.,1.)*2.-1.,1);}';
const LEG_F = 'in vec4 k;out vec4 o;void main(){float aa=clamp((1.-abs(k.x))*k.y,0.,1.),rim=clamp(k.x*sign(k.w),0.,1.);vec3 c=mix(vec3(.014,.013,.018),vec3(1.,.52,.20)*.85,pow(rim,3.)*abs(k.w));o=vec4(c*k.z*aa,aa*k.z);}';
const LETTER_F = `in vec4 k;uniform sampler2D t;uniform float tx;out vec4 o;void main(){vec2 u=k.xy;float A=smoothstep(.35,.65,texture(t,u).a),side=0.,dep=0.;
 for(int i=1;i<=14;i++){float s=smoothstep(.4,.6,texture(t,u+vec2(k.w*.9,.55)*tx*float(i)*1.35).a);if(s>side){side=s;dep=float(i)/14.;}}
 vec2 g=vec2(texture(t,u+vec2(tx*5.,0)).r-texture(t,u-vec2(tx*5.,0)).r,texture(t,u+vec2(0,tx*5.)).r-texture(t,u-vec2(0,tx*5.)).r);
 float lit=clamp(dot(normalize(g+1e-5),normalize(vec2(k.w,-.9))),0.,1.)*clamp(length(g)*1.2,0.,1.);
 vec3 f=mix(vec3(1.,.80,.55),vec3(.30,.33,.47),smoothstep(.10,.95,fract(u.y*4.)))*.92+vec3(1.,.55,.20)*lit*.5;
 vec3 sd=mix(vec3(.62,.23,.06),vec3(.030,.012,.022),smoothstep(0.,.8,dep));float al=max(A,side);o=vec4(mix(sd,f,A)*al*k.z,al*k.z);}`;

// Bridges: one arc per piece of work, from the warm shore to the cool one.
const ARC_V = `${COMMON}layout(location=0)in vec4 a;uniform float px,lock;uniform int kind;out vec3 col;out float e,al;
void main(){int i=gl_VertexID,j=i>>1;float side=(i&1)==0?-1.:1.,t=float(j)/72.,x=mix(-a.x,a.x,t),Z=a.y-cam,y=.9+a.z*(1.-pow(abs(t*2.-1.),2.2));float dx=1./72.;
 float y2=.9+a.z*(1.-pow(abs((t+dx)*2.-1.),2.2));vec2 dir=normalize(vec2(2.*a.x*dx,y2-y));if(kind==1){y=-y;dir.y=-dir.y;}
 vec2 s=vec2(x-cx,y-1.5)/Z*S;float w=max(.045/Z*S,px);s+=vec2(-dir.y,dir.x)*side*w*2.4;e=side;
 vec3 cw=vec3(1.,.55,.20),cc=vec3(.35,.55,1.);col=mix(mix(cw,cc,smoothstep(.15,.85,t)),vec3(1.,.86,.62),lock*.75);
 float grow=smoothstep(abs(t*2.-1.)-.02,abs(t*2.-1.)+.02,1.-(1.-a.w)*1.04)*0.+step(1.-a.w,abs(t*2.-1.)+.0001);
 al=grow*step(.001,a.w)*smoothstep(1.,4.,Z)*smoothstep(130.,90.,Z)*(kind==1?.4:1.)*(.75+.35*sin(t*22.-T*2.6*(1.-lock*.6)+a.y));gl_Position=Z<.8?vec4(9,9,9,1):clip(s,Z);}`;
const ARC_F = 'in vec3 col;in float e,al;out vec4 o;void main(){float c=exp(-e*e*16.)*1.9+exp(-e*e*3.)*.22;o=vec4(col*c*al*smoothstep(1.,.8,abs(e)),0.);}';

const BLUR_F = 'in vec2 v;uniform sampler2D t;uniform vec2 px;out vec4 o;void main(){vec3 s=vec3(0);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float w=(i==0?2.:1.)*(j==0?2.:1.);s+=texture(t,v+vec2(i,j)*px).rgb*w;}o=vec4(s/16.,1);}';
const FINAL_F = `in vec2 v;uniform sampler2D a,g1,g2,g3,g4,g5;uniform vec2 res;uniform float T,blm;out vec4 o;float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 tone(vec3 x){float l=max(max(x.r,x.g),x.b),m=l/(1.+l*.66);return mix(x*(m/max(l,1e-4)),vec3(m),smoothstep(.9,4.,l)*.72);}
void main(){vec3 c=texture(a,v).rgb,g=texture(g1,v).rgb*.25+texture(g2,v).rgb*.22+texture(g3,v).rgb*.2+texture(g4,v).rgb*.18+texture(g5,v).rgb*.15;c=mix(c,g,blm);
 vec2 e=(v-.5)*vec2(1.5,1.1);c*=1.-.28*smoothstep(.25,1.1,dot(e,e)*1.6);c=pow(clamp(tone(c*1.12),0.,1.),vec3(1./2.2));c+=(hs(v*res+T)-.5)*.017;o=vec4(c,1);}`;

// The hours along the walk: zenith, middle, horizon, sun colour, ground, [mirror, sun x, sun y, sun strength], bloom.
export const HOURS = [
  [[.0002, .0004, .0012], [.0026, .0040, .0105], [.050, .017, .014], [1, .42, .12], [.004, .004, .008], [.60, 0, -.2, 0], [.10]],
  [[.0008, .0024, .0130], [.0050, .0095, .0420], [.26, .070, .034], [1, .42, .12], [.006, .006, .012], [.86, 0, -.3, 0], [.32]],
  [[.060, .190, .300], [.40, .50, .45], [1.28, .86, .41], [1, .78, .43], [.52, .29, .105], [.24, -.36, .085, 3.2], [.15]],
  [[.0050, .0130, .0720], [.042, .070, .260], [.90, .33, .19], [1, .50, .30], [.014, .019, .052], [.90, .02, .0, .42], [.28]],
  [[.0002, .0004, .0012], [.0026, .0040, .0105], [.050, .017, .014], [1, .42, .12], [.004, .004, .008], [.60, 0, -.2, 0], [.10]],
];

// Ring geometry in units of S for a beta-barium borate crystal pumped at 351 nm (pairs at 702 nm):
// both cones keep their offset C; R^2 grows linearly with the crystal angle above 48.33 degrees.
export const ring = deg => ({ R: Math.sqrt(Math.max(0, 12.8 * (deg - 48.33))) * .0715, C: 3.36 * .0715 });

export async function createWorld(canvas, { name = ['MARCEL', 'MORDARSKI'], still = false, light = false, maxScale = 2 } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: still });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp int;\n' + src); gl.compileShader(s); return s; };
  const program = (v, f) => {
    const p = gl.createProgram(), a = compile(gl.VERTEX_SHADER, v), b = compile(gl.FRAGMENT_SHADER, f);
    gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error([gl.getProgramInfoLog(p), gl.getShaderInfoLog(a), gl.getShaderInfoLog(b)].join('\n'));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const q = gl.getActiveUniform(p, i); u[q.name] = [gl.getUniformLocation(p, q.name), q.type]; }
    return { p, u };
  };
  const use = (pr, vals) => {
    gl.useProgram(pr.p); let unit = 0;
    for (const k in vals) { const e = pr.u[k]; if (!e) continue; const [l, t] = e, x = vals[k];
      if (t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(l, unit++); }
      else if (t === gl.INT) gl.uniform1i(l, x); else if (t === gl.FLOAT) gl.uniform1f(l, x);
      else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, x); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, x); else gl.uniform4fv(l, x); }
  };
  const P = {
    photon: program(PHOTON_V, 'in vec3 col;in float a;out vec4 o;void main(){vec2 d=gl_PointCoord*2.-1.;o=vec4(col*a*exp(-dot(d,d)*2.6),1);}'),
    fade: program(FULL, 'uniform float k;out vec4 o;void main(){o=vec4(0,0,0,k);}'), bg: program(FULL, BG_F), blur: program(FULL, BLUR_F), final: program(FULL, FINAL_F),
    ...(light ? {} : { stalk: program(STALK_V, STALK_F), head: program(HEAD_V, HEAD_F), leg: program(LEG_V, LEG_F), letter: program(LEG_V, LETTER_F), arc: program(ARC_V, ARC_F) }),
  };
  const texture = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x); return t; };
  const target = (w, h, depth) => { const t = texture(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let r = null;
    if (depth) { r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); }
    return { t, f, w, h, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); if (r) gl.deleteRenderbuffer(r); } }; };
  const chain = (w, h, n) => Array.from({ length: n }, (_, i) => { const a = Math.max(2, w >> (i + 1)), b = Math.max(2, h >> (i + 1)); return [target(a, b), target(a, b)]; });
  const blur = (src, ch) => { for (const [x, y] of ch) { for (const [t, s] of [[x, src], [y, x]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, t.w, t.h); use(P.blur, { t: s.t, px: [1 / s.w, 1 / s.h] }); gl.drawArrays(gl.TRIANGLES, 0, 3); } src = y; } };

  // ---- size -------------------------------------------------------------------------------------------------
  let built = null, W, H, scale = Math.min(devicePixelRatio || 1, maxScale), photons, scene, pch, sch, all = [], land = true, unit = 1, wide = 1;
  const resize = () => {
    scale = Math.min(scale, Math.sqrt(3e6 / Math.max(1, canvas.clientWidth * canvas.clientHeight))); // about three million pixels are plenty
    all.forEach(x => x.free()); W = canvas.width = Math.max(2, Math.round(canvas.clientWidth * scale)); H = canvas.height = Math.max(2, Math.round(canvas.clientHeight * scale));
    photons = target(W, H); scene = target(W, H, !light); pch = chain(W, H, 5); sch = chain(W, H, 5); all = [photons, scene, ...pch.flat(), ...sch.flat()];
    gl.bindFramebuffer(gl.FRAMEBUFFER, photons.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    land = W / H > 1; unit = land ? H * .98 : Math.min(W * 1.16, H * .62); wide = W / 2 / unit; if (!light) { if (built !== land) { field(); built = land; } herd(); }
  };

  // ---- the name, standing on its legs ------------------------------------------------------------------------
  const empty = gl.createVertexArray(); let letters = [], atlas, info = {}, vaoL, bufL;
  let sd = 5; const rnd = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const CZ = 512, FS = CZ * .8;
  if (!light) {
    const uniq = [...new Set(name.join(''))], c = document.createElement('canvas'); c.width = c.height = CZ * 4; const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.font = `400 ${FS}px Gloock, serif`; const base = CZ * .8;
    uniq.forEach((ch, i) => { const m = x.measureText(ch), X = (i % 4) * CZ, Y = (i >> 2) * CZ; x.fillText(ch, X + CZ / 2 - m.width / 2, Y + base); info[ch] = { adv: m.width / FS, at: [i % 4, i >> 2], cap: m.actualBoundingBoxAscent / FS }; });
    const im = x.getImageData(0, 0, CZ * 4, CZ * 4).data, c2 = document.createElement('canvas'); c2.width = c2.height = CZ * 4; const y = c2.getContext('2d', { willReadFrequently: true }); y.filter = 'blur(9px)'; y.drawImage(c, 0, 0);
    const ib = y.getImageData(0, 0, CZ * 4, CZ * 4).data, px = new Uint8Array(im.length); for (let i = 0; i < px.length; i += 4) { px[i] = ib[i + 3]; px[i + 3] = im[i + 3]; }
    // legs grow from the places where a letter touches its baseline
    uniq.forEach((ch, i) => { const row = ((i >> 2) * CZ + Math.round(base) - 4) * CZ * 4 + (i % 4) * CZ, runs = []; let st = -1; for (let k = 0; k <= CZ; k++) { const on = k < CZ && im[(row + k) * 4 + 3] > 120; if (on && st < 0) st = k; if (!on && st >= 0) { runs.push([(st - CZ / 2) / FS, (k - CZ / 2) / FS]); st = -1; } }
      const f = runs[0], l = runs[runs.length - 1], w = f[1] - f[0]; info[ch].hips = runs.length > 1 ? [(f[0] + f[1]) / 2, (l[0] + l[1]) / 2] : w < .34 ? [f[0] + w * .3, f[1] - w * .3] : [f[0] + w * .14, f[1] - w * .14]; });
    atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, CZ * 4, CZ * 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    vaoL = gl.createVertexArray(); bufL = gl.createBuffer(); gl.bindVertexArray(vaoL); gl.bindBuffer(gl.ARRAY_BUFFER, bufL); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
  }
  function herd() {
    letters = []; sd = 11; const cap = info.M.cap, gapL = 1.07;
    const row = (s, z, base, ch, gap) => { const em = ch / cap; let w = 0; for (const c of s) w += c === ' ' ? gap * em : info[c].adv * em * gapL; let x = -w / 2;
      for (const c of s) { if (c === ' ') { x += gap * em; continue; } const a = info[c].adv * em * gapL, way = rnd() < .5 ? -1 : 1, dz = (rnd() - .5) * .45, L = { c, x: (x + a / 2) * (1 + dz / z), z: z + dz, y: base + (rnd() - .5) * base * .024, em, tilt: (rnd() - .5) * .035, ph: rnd() * 6.28, legs: [], vx: 0, dx: 0, vy: 0, dy: 0 };
        for (const hx of info[c].hips) for (const back of [0, 1]) L.legs.push({ hx: hx + (back ? .05 * way : 0), back, foot: hx * 1.02 + (back ? .13 * way : 0) + (rnd() - .5) * .07, k: way * (back ? .036 : .022) * (1 + rnd() * .5) });
        letters.push(L); x += a; } return w; };
    if (land) { const z = 17.2, w = row(name.join(' '), z, 5.3, 1.75, .36), fit = Math.min(1.12, (wide * 2 * z * .90) / w); letters.forEach(l => { l.x *= fit; l.em *= fit; }); }
    else { const z1 = 23, z2 = 17.6, w1 = row(name[0], z1, 9.4, 2.5, 0), n = letters.length, w2 = row(name[1], z2, 4.4, 1.62, 0), f1 = wide * 2 * z1 * .74 / w1, f2 = wide * 2 * z2 * .92 / w2; letters.forEach((l, i) => { const f = i < n ? f1 : f2; l.x *= f; l.em *= f; }); }
    letters.sort((a, b) => b.z - a.z);
  }
  const project = (x, y, z, hy) => [W / 2 + (x - state.sway) / z * unit, hy + (y - 1.5) / z * unit, z];
  function drawLetters(st, t, hy) {
    const vis = letters.filter(l => l.z - st.cam > .9); if (!vis.length || st.cam > 24) return; gl.bindVertexArray(vaoL); gl.bindBuffer(gl.ARRAY_BUFFER, bufL);
    const pos = l => [l.x + Math.sin(t * .5 + l.ph * 1.7) * .05 + l.dx, l.y + Math.sin(t * .9 + l.ph) * .05 + l.dy];
    for (const l of letters) { let gx = 0, gy = 0; if (st.poke) { const p = project(l.x, l.y + .9, l.z - st.cam, hy), dx = (p[0] - st.poke[0] * scale) / unit, dy = (p[1] - st.poke[1] * scale) / unit, k = Math.exp(-(dx * dx + dy * dy) / .016); gx = Math.sign(dx || 1) * k * .75; gy = k * .5; } l.vx += ((gx - l.dx) * 60 - l.vx * 8) * st.dt; l.dx += l.vx * st.dt; l.vy += ((gy - l.dy) * 60 - l.vy * 8) * st.dt; l.dy += l.vy * st.dt; }
    for (const mir of [1, 0]) { const v = [], q = [], sg = mir ? -1 : 1;
      for (const l of vis) { const [bx, by] = pos(l), Z = l.z - st.cam, fade = Math.min(1, (Z - .9) / 2.2), side = bx < 0 ? 1 : -1;
        for (const e of l.legs) { const hx = bx + e.hx * l.em, fx = l.x + e.foot * l.em, z = Z + (e.back ? .5 : 0), pz = unit / z, pts = [], ss = [0, .30, .345, .64, .68, .975, 1], kk = [0, .9, 1, -.55, -.62, -.05, 0], th = [.120, .066, .100, .050, .082, .036, .09];
          for (let i = 0; i < 7; i++) { const s = ss[i], y = (by + .05) * (1 - s), p = project(hx + (fx - hx) * s + e.k * kk[i] * by * .55, sg * y, z, hy); if (mir) p[0] += Math.sin(y * 3 + t * 1.6 + l.ph) * .012 * pz * (1.5 + y * .3); pts.push(p); }
          for (let i = 0; i < 6; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, g = e.back ? .7 : 1, w1 = Math.max(th[i] * g * pz, 1.2 * scale) * .5 + .6, w2 = Math.max(th[i + 1] * g * pz, 1.2 * scale) * .5 + .6;
            const al = s => (mir ? .5 * (.15 + .85 * s * s) : 1) * (e.back ? .72 : 1) * fade, r = side * (nx > 0 ? 1 : -1) * .9, A = [a[0] + nx * w1, a[1] + ny * w1, z, 1, w1, al(ss[i]), r], B = [a[0] - nx * w1, a[1] - ny * w1, z, -1, w1, al(ss[i]), r], C = [b[0] + nx * w2, b[1] + ny * w2, z, 1, w2, al(ss[i + 1]), r], D = [b[0] - nx * w2, b[1] - ny * w2, z, -1, w2, al(ss[i + 1]), r]; v.push(...A, ...B, ...C, ...B, ...D, ...C); } }
        const h2 = .5 * CZ / FS * l.em, cy = by + .3 * CZ / FS * l.em, [ix, iy] = info[l.c].at, cs = Math.cos(l.tilt), sn = Math.sin(l.tilt), kx = Math.max(-1, Math.min(1, -l.x / 7));
        const c = (sx, sy) => { const X = sx * h2, Y = sy * h2; return [...project(bx + X * cs - Y * sn, sg * (cy + X * sn + Y * cs), Z, hy), (ix + (sx + 1) / 2) / 4, 1 - (iy + (1 - sy) / 2) / 4, (mir ? .055 : 1) * fade, kx]; };
        q.push(...c(-1, -1), ...c(1, -1), ...c(-1, 1), ...c(1, -1), ...c(1, 1), ...c(-1, 1)); }
      use(P.leg, { res: [W, H] }); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, v.length / 7);
      use(P.letter, { res: [W, H], t: atlas, tx: 1 / (CZ * 4) }); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, q.length / 7); }
  }

  // ---- the field: fireflies, a fund, two shores ----------------------------------------------------------------
  // Venture outcomes follow more than 21,000 US financings, 2004 to 2013 (Correlation Ventures): 65% return less than was put in,
  // 4% return ten times or more, 0.4% fifty times or more. Leg height is the multiple returned.
  const outcome = () => { const u = Math.random(), v = Math.random(); return u < .648 ? Math.pow(v, 1.4) : u < .901 ? Math.exp(v * Math.log(5)) : u < .96 ? 5 + 5 * v : u < .985 ? 10 * Math.pow(2, v) : u < .996 ? 20 * Math.pow(2.5, v) : 50 * Math.pow(1 - v * .96, -.5); };
  const FUND = 40, tall = m => .14 + m * .62, heavy = m => .11 + .17 * Math.cbrt(m);
  let N = 0, st0, st1, dyn, zs, vaoF, bufA, bufD, lamps = [], fundIx = [], goal, vel, omega, theta, shore = [0, 2.2], fund = { multiple: 0, top: 0, best: 0 };
  const shoreAt = z => .5 + (z - 397) * .46 * Math.min(wide, 1.05);
  function field() {
    const it = [], half = z => Math.max(6, (land ? 1.0 : .62) * z);
    for (let i = 0; i < (land ? 1300 : 620); i++) { const f = i / (land ? 1300 : 620), z = 31 + Math.pow(f, 1.5) * 118; let x = (rnd() * 2 - 1) * (land ? 9 + (z - 24) * .95 : 4 + (z - 24) * .55); if (z < 62 && Math.abs(x) < 1.1) x += Math.sign(x || 1) * 1.3; it.push({ z, x, k: 0, h: .8 + Math.pow(rnd(), 3) * 5, r: .1 }); }
    for (let i = 0; i < 420; i++) { const z = 236 + Math.pow(i / 420, 1.3) * 125, m = outcome(); it.push({ z, x: (rnd() * 2 - 1) * half(z - 205), k: 1, h: tall(m), r: heavy(m) }); }
    const w = land ? .86 : .40; for (let i = 0; i < FUND; i++) { const z = 212 + (i + rnd()) / FUND * 22, x = ((i * .61803 % 1) * 2 - 1) * w * (z - 200) * Math.min(wide, 1.1); it.push({ z, x, k: 1, h: .2, r: .1, fund: i }); }
    for (let i = 0; i < (land ? 760 : 420); i++) { const z = 404 + Math.pow(rnd(), 1.3) * 118, g = shoreAt(z), left = rnd() < .5; it.push({ z, x: (left ? -1 : 1) * (g + Math.pow(rnd(), .9) * (z - 394) * (land ? .75 : .42)), k: left ? 2 : 3, h: .7 + Math.pow(rnd(), 2) * 3.6, r: .1 }); }
    it.sort((a, b) => b.z - a.z); N = it.length; st0 = new Float32Array(N * 4); st1 = new Float32Array(N * 4); dyn = new Float32Array(N * 2); zs = it.map(q => q.z); goal = new Float32Array(N); vel = new Float32Array(N); omega = new Float32Array(N); theta = new Float32Array(N); lamps = []; fundIx = [];
    it.forEach((q, i) => { const kn = (rnd() < .5 ? -1 : 1) * (.015 + .035 * rnd()); st0.set([q.x, q.z, q.k, q.r], i * 4); st1.set([kn, -kn * (.6 + .5 * rnd()), q.k === 1 ? 0 : .035, rnd()], i * 4); dyn[i * 2] = goal[i] = q.h; theta[i] = rnd() * 6.283; if (q.k === 0) lamps.push(i); if (q.fund !== undefined) fundIx[q.fund] = i; if (q.k > 1) omega[i] = (rnd() - .5) * .7; });
    // natural paces: a Lorentzian of width 1 (critical coupling 2), by even quantiles so that a small field still behaves
    lamps.forEach((i, k) => { omega[i] = Math.max(-9, Math.min(9, Math.tan(Math.PI * ((k * .61803398875 % 1) - .5)))); });
    vaoF ??= gl.createVertexArray(); bufA = [gl.createBuffer(), gl.createBuffer()]; bufD = gl.createBuffer(); [st0, st1].forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, bufA[i]); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); }); gl.bindBuffer(gl.ARRAY_BUFFER, bufD); gl.bufferData(gl.ARRAY_BUFFER, dyn, gl.DYNAMIC_DRAW); draw(true);
  }
  function draw(now) { const m = Array.from({ length: FUND }, outcome), sum = m.reduce((a, b) => a + b, 0), best = Math.max(...m); fund = { multiple: sum / FUND, best, top: best / sum, under: m.filter(x => x < 1).length }; m.forEach((x, i) => { const k = fundIx[i]; goal[k] = tall(x); st0[k * 4 + 3] = heavy(x); if (now) dyn[k * 2] = goal[k]; }); gl.bindBuffer(gl.ARRAY_BUFFER, bufA[0]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, st0); return fund; }
  let order = 0, gap = 2.2, lock = 0;
  function step(st, dt) {
    if (st.flash) { for (const i of lamps) { const Z = st0[i * 4 + 1] - st.cam; if (Z > .8) theta[i] = -2.6 * Math.hypot((st0[i * 4] - st.sway) / Z - st.flash[0], (dyn[i * 2] - 1.5) / Z - st.flash[1]); } st.flash = null; }
    if (st.hour > .3 && st.hour < 1.75) { // Kuramoto: d(theta)/dt = omega + K r sin(psi - theta), critical at K = 2 for a unit Lorentzian
      const n = lamps.length, K = 2 * st.coupling; for (let h = 0; h < 2; h++) { let c = 0, s = 0; for (const i of lamps) { c += Math.cos(theta[i]); s += Math.sin(theta[i]); } c /= n; s /= n; order = Math.hypot(c, s); const psi = Math.atan2(s, c); for (const i of lamps) theta[i] += (2.4 + 1.8 * (omega[i] + K * order * Math.sin(psi - theta[i]))) * dt * .5; } for (const i of lamps) dyn[i * 2 + 1] = theta[i]; }
    if (st.hour > 1.4 && st.hour < 2.7) for (const i of fundIx) { vel[i] += ((goal[i] - dyn[i * 2]) * 26 - vel[i] * 7.5) * dt; dyn[i * 2] += vel[i] * dt; }
    if (st.hour > 2.3 && st.hour < 3.8) { // two shores as two oscillators; every bridge adds coupling. Adler: gap' = dw - 2 m e sin(gap), locks once 2 m e > dw
      const m = st.bridges.reduce((a, b) => a + b, 0), e = .9 * 1.06 / 8, s = Math.sin(shore[1] - shore[0]); const d0 = shore[1] - shore[0]; shore[0] += (2.6 + 1.8 * m * e * s) * dt; shore[1] += (2.6 + 1.8 * (.9 - m * e * s)) * dt; const rate = Math.abs(shore[1] - shore[0] - d0) / Math.max(dt, 1e-3); gap = Math.abs(Math.atan2(Math.sin(shore[1] - shore[0]), Math.cos(shore[1] - shore[0]))); lock += ((2 * m * e > .9 && rate < .16 ? 1 : 0) - lock) * Math.min(1, dt * 1.6);
      for (let i = 0; i < N; i++) { const k = st0[i * 4 + 2]; if (k > 1) dyn[i * 2 + 1] = shore[k - 2] + omega[i]; } }
  }
  function drawField(U, st) {
    const lo = zs.findIndex(z => z - st.cam < 150), hi = zs.findIndex(z => z - st.cam < .8), a = lo < 0 ? N : lo, n = (hi < 0 ? N : hi) - a; if (n <= 0) return;
    gl.bindVertexArray(vaoF); [bufA[0], bufA[1], bufD].forEach((b, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); const c = i < 2 ? 4 : 2; gl.vertexAttribPointer(i, c, gl.FLOAT, false, 0, a * c * 4); gl.vertexAttribDivisor(i, 1); }); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dyn);
    const legs = kind => { use(P.stalk, { ...U, kind, px: 1.1 * scale }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 10, n); }, heads = (kind, want) => { use(P.head, { ...U, kind, want, hush: st.hush.map(x => x * scale), wake: .06 + .94 * Math.min(1, st.hour / .8) }); gl.drawArraysInstanced(gl.POINTS, 0, 1, n); };
    gl.disable(gl.DEPTH_TEST); if (U.kp[3] > 1.2) legs(2); legs(1); heads(1, 1); heads(1, 0); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); legs(0); heads(0, 1); gl.depthMask(false); heads(0, 0); gl.depthMask(true);
  }

  // ---- bridges -------------------------------------------------------------------------------------------------
  const vaoB = gl.createVertexArray(), bufB = gl.createBuffer(); const arcs = () => [413, 420, 428, 437, 447, 458].map((z, i) => ({ z, x: shoreAt(z), h: [3.0, 4.6, 3.8, 6.2, 5.0, 8.2][i] }));
  function drawArcs(U, st) { if (st.hour < 2.3 || st.hour > 3.8) return; const d = new Float32Array(24); arcs().forEach((q, i) => d.set([q.x + .6, q.z, q.h, st.bridges[i] || 0], (5 - i) * 4)); gl.bindVertexArray(vaoB); gl.bindBuffer(gl.ARRAY_BUFFER, bufB); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.depthMask(false);
    for (const kind of [1, 0]) { use(P.arc, { ...U, kind, lock, px: 1.2 * scale }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 146, 6); } gl.depthMask(true); }

  // ---- one frame -------------------------------------------------------------------------------------------------
  const lerp = (a, b, t) => a + (b - a) * t, hyOf = h => { const v = land ? [.47, .40, .37, .42, .47] : [.535, .42, .40, .44, .755], i = Math.min(3, Math.floor(h)), f = h - i; return H * lerp(v[i], v[i + 1], f * f * (3 - 2 * f)); };
  const state = { cam: 0, hour: 0, ring: 1, pump: 1, angle: 50.9, eve: null, coupling: .4, bridges: [0, 0, 0, 0, 0, 0], horizon: null, zoom: 1, pupil: .034, shift: 0, sway: 0, look: [0, 0], poke: null, wind: [0, 0, 0], flash: null, hush: [-9, -9, -8, -8] };
  let frameNo = 0, clock = 0, eveR = 0, warm = 0, lit = 0, was = 0;
  const count = () => Math.round((land ? 12000 : 6500) * Math.min(1, W * H / (land ? 1.3e6 : 6e5) * .5 + .5));
  function render(dt = 1 / 60, extra = 0) {
    clock += dt; const st = state; st.dt = Math.min(dt, .033); const i = Math.min(HOURS.length - 2, Math.floor(st.hour)), f = st.hour - i, sm = f * f * (3 - 2 * f), sky = HOURS[i].map((a, k) => a.map((x, j) => lerp(x, HOURS[i + 1][k][j], sm))), hy = st.horizon == null ? hyOf(st.hour) : H * st.horizon;
    const U = { res: [W, H], hy, S: unit, T: clock, cam: st.cam, cx: st.sway, ox: W * st.shift, wind: st.wind, k0: sky[0], k1: sky[1], k2: sky[2], ks: sky[3], kg: sky[4], kp: sky[5] }; const g = ring(st.angle); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(empty);
    if (st.ring > .003 && (lit <= .003 || Math.abs(st.angle - was) > 1.2)) { gl.bindFramebuffer(gl.FRAMEBUFFER, photons.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); warm = 12; } lit = st.ring; was = st.angle;
    if (st.ring > .003) { eveR += ((st.eve ? .085 : 0) - eveR) * Math.min(1, dt * 8); for (let k = 0; k <= extra + warm; k++) { frameNo++; gl.bindFramebuffer(gl.FRAMEBUFFER, photons.f); gl.viewport(0, 0, W, H); gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); use(P.fade, { k: .93 }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.blendFunc(gl.ONE, gl.ONE);
        if (g.R > .004) { use(P.photon, { res: [W, H], seed: frameNo % 60000, S: unit, hy, R: g.R * st.zoom, C: g.C * st.zoom, px: 1.35 * scale, ox: W * st.shift, eve: st.eve || [9, 9], evr: eveR }); gl.drawArrays(gl.POINTS, 0, count() * 2); } } gl.disable(gl.BLEND); blur(photons, pch); warm = 0; }
    if (!light) step(st, Math.min(dt, .05));
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.f); gl.viewport(0, 0, W, H); if (!light) { gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); }
    use(P.bg, { ...U, rp: st.pupil * st.zoom, pup: [st.look[0] * .020, st.look[1] * .013], ring: st.ring, pump: st.ring * st.pump, ph: photons.t, g1: pch[0][1].t, g2: pch[1][1].t, g3: pch[2][1].t, g4: pch[4][1].t }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!light) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); drawField(U, st); gl.enable(gl.DEPTH_TEST); drawArcs(U, st); drawLetters(st, clock, hy); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); }
    gl.bindVertexArray(empty); blur(scene, sch); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    use(P.final, { a: scene.t, g1: sch[0][1].t, g2: sch[1][1].t, g3: sch[2][1].t, g4: sch[3][1].t, g5: sch[4][1].t, res: [W, H], T: clock % 60, blm: sky[6][0] }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  resize();
  return { state, render, resize, draw: () => draw(still), get letters() { return letters; }, get order() { return order; }, get fund() { return fund; }, get gap() { return gap; }, get lock() { return lock; }, get unit() { return unit / scale; }, get wide() { return wide; }, hy: h => hyOf(h) / scale,
    get scale() { return scale; }, set scale(x) { scale = x; resize(); warm = 16; }, settle(n = 240) { for (let i = 0; i < n; i++) step(state, 1 / 30); } };
}
