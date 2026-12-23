/*
 * The programs of the tank (tank.ts), as GLSL ES 3.00.
 *
 * The water lives on a three-dimensional grid whose slices are laid out side by
 * side in one two-dimensional texture. gridAccess() writes the few functions
 * that read such a texture by cell or by position.
 *
 * No colour is written down here. The last pass, `finish`, gets water, thin and
 * core as uniforms, from the design tokens (src/background/inkColours.ts).
 */

export type Vec3 = [number, number, number]

/** A grid in the tank and where its slices lie in the texture. */
export interface Grid {
  /** Cells along x, y and z. */
  n: Vec3
  /** Slices per row of the texture. */
  tx: number
  /** Size of the texture. */
  w: number
  h: number
  /** Size of one cell, in screen heights. */
  d: Vec3
}

export interface Layout {
  water: Grid
  /** The same cells, four along x packed into the channels of one texel. */
  pressure: Grid
  origin: Vec3
  size: Vec3
  /** How many drops can be in the water at once. */
  slots: number
  /** In how many parts a settled drop is renewed. */
  shares: number
  /** Seconds until a drop's last traces are rinsed out. */
  life: number
  /** Specks per drop: columns, rows, and their product. */
  specksWide: number
  specksHigh: number
  specks: number
  /** Points of one layer, around and along the drop, and the layers stored. */
  around: number
  along: number
  layers: number
  /** Layers side by side in the texture, and the texture rows of one drop. */
  layersWide: number
  layerRows: number
  /** The motion map of one drop. */
  mapWide: number
  mapHigh: number
  /** Whether 32-bit textures can be read with interpolation. */
  smooth: boolean
}

export interface Source {
  fragment: string
  /** Left out for a pass that covers its whole target. */
  vertex?: string
}

export const VERSION = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`

/** One triangle that covers the whole target. */
export const COVER =
  'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'

const vec3 = (v: Vec3) => `vec3(${v.map((x) => x.toFixed(7)).join(',')})`
const ivec3 = (v: Vec3) => `ivec3(${v.join(',')})`

/** `V` becomes Vn, Vd, Vat(), Vfetch() and Vread() for that grid. */
const gridAccess = (name: string, grid: Grid, origin: Vec3) => `
  const ivec3 ${name}n=${ivec3(grid.n)}; const vec3 ${name}d=${vec3(grid.d)}; const int ${name}t=${grid.tx};
  ivec2 ${name}at(ivec3 c){
    c=clamp(c,ivec3(0),${name}n-1);
    return ivec2(c.x+(c.z%${name}t)*${name}n.x,c.y+(c.z/${name}t)*${name}n.y);
  }
  vec4 ${name}fetch(sampler2D s,ivec3 c){ return texelFetch(s,${name}at(c),0); }
  vec4 ${name}read(sampler2D s,vec3 x){
    vec3 p=(x-${vec3(origin)})/${name}d;
    p.xy=clamp(p.xy,vec2(.5),vec2(${name}n.xy)-.5);
    float z=clamp(p.z-.5,0.,float(${name}n.z-1));
    int k=int(z); int l=min(k+1,${name}n.z-1);
    vec2 S=vec2(${grid.w}.,${grid.h}.);
    return mix(textureLod(s,(p.xy+vec2((k%${name}t)*${name}n.x,(k/${name}t)*${name}n.y))/S,0.),
               textureLod(s,(p.xy+vec2((l%${name}t)*${name}n.x,(l/${name}t)*${name}n.y))/S,0.),z-float(k));
  }
  vec3 ${name}pos(ivec3 c){ return ${vec3(origin)}+(vec3(c)+.5)*${name}d; }
`

/** The cell a fragment stands for. Fragment shaders only. */
const gridCell = (name: string) => `
  ivec3 ${name}cell(){
    ivec2 f=ivec2(gl_FragCoord.xy); ivec2 t=f/${name}n.xy;
    return ivec3(f-t*${name}n.xy,t.y*${name}t+t.x);
  }
`

/*
 * How a drop arrives: up to three pieces, each stretched or squashed, tilted,
 * bent and uneven. body() turns a direction and a depth inside piece k into a
 * place in the tank.
 */
const BODY = `
  uniform vec4 uC[3],uE[3],uS[3]; uniform vec3 uCut;
  vec3 body(int k,float a,float c,float l){
    float s=sqrt(max(1.-c*c,0.)); vec4 q=uS[k],e=uE[k];
    float g=1.+s*q.x*(sin(2.*a+q.y)+.8*sin(3.*a+q.z+c*2.)+.6*s*sin(5.*a+q.w)+.7*sin(c*3.+2.*a+q.w))+q.x*.5*sin(c*4.+q.y);
    vec3 p=vec3(cos(a)*s,c,sin(a)*s)*g*l*vec3(e.x,e.x*e.y,e.x);
    p.x+=q.x*1.5*sin(p.y/e.x*1.6+q.z)*e.x; p.z+=q.x*1.5*sin(p.y/e.x*1.4+q.w)*e.x;
    float A=cos(e.z),B=sin(e.z); p.xy=vec2(A*p.x-B*p.y,B*p.x+A*p.y);
    A=cos(e.w);B=sin(e.w); p.xz=vec2(A*p.x-B*p.z,B*p.x+A*p.z);
    return uC[k].xyz+p;
  }
`

export function tankShaders(layout: Layout) {
  const { water, pressure, origin, size, slots, shares, smooth } = layout
  const { specksWide, specksHigh, specks, around, along, layers, layersWide, layerRows } =
    layout
  const life = layout.life.toFixed(2)
  const map = `${layout.mapWide},${layout.mapHigh}`

  const access = gridAccess('V', water, origin)
  const packed = gridAccess('D', pressure, origin) + gridCell('D')

  /** A pass that covers its whole target and knows the water. */
  const pass = (body: string): Source => ({
    fragment: `${access}${gridCell('V')}uniform float dt; out vec4 o;\n${body}`,
  })

  /* MacCormack: carry forward, carry back, take half the error off, and never
     leave the range of the cells it came from. */
  const back =
    'vec3 x=Vpos(Vcell()); vec3 a=Vread(uV,x).xyz; vec3 y=x-dt*Vread(uV,x-.5*dt*a).xyz;'

  /* The first and last stored layer of the piece that layer l belongs to. */
  const pieceOf = `
    float F=(float(l)+.5)/${layers}.; int k=F<uCut.x?0:F<uCut.y?1:2;
    int lo=k==0?0:int(ceil(uCut[k-1]*${layers}.-.5)), hi=int(ceil(uCut[k]*${layers}.-.5))-1;`

  /* The texture may hold a few places more than there are layers. */
  const spare = layers % layersWide
  const skipSpare = spare
    ? `if(f.y%${layerRows}>=${layerRows - along} && f.x>=${spare * around}){ o=vec4(0,-9,0,0); return; }`
    : ''

  return {
    /* --- the water ------------------------------------------------------- */

    advect: pass(`
      uniform sampler2D uV,uQ;
      void main(){ ${back} o=Vread(uQ,y); }`),

    correct: pass(`
      uniform sampler2D uV,uQ,uF,uB;
      void main(){
        ivec3 c=Vcell(); ${back}
        vec4 r=Vfetch(uF,c)+.5*(Vfetch(uQ,c)-Vfetch(uB,c));
        ivec3 b=ivec3(floor((y-${vec3(origin)})/Vd-.5));
        vec4 lo=vec4(1e9),hi=vec4(-1e9);
        for(int i=0;i<8;i++){ vec4 q=Vfetch(uQ,b+ivec3(i&1,(i>>1)&1,i>>2)); lo=min(lo,q); hi=max(hi,q); }
        o=clamp(r,lo,hi);
      }`),

    /* Viscosity, and the weight of the ink. */
    force: pass(`
      uniform sampler2D uV,uD; uniform float uNu,uG;
      void main(){
        ivec3 c=Vcell(); vec3 v=Vfetch(uV,c).xyz; vec3 l=-6.*v;
        for(int i=0;i<3;i++){ ivec3 e=ivec3(i==0,i==1,i==2); l+=Vfetch(uV,c+e).xyz+Vfetch(uV,c-e).xyz; }
        vec3 weight=vec3(0.); weight.y=uG*min(Vfetch(uD,c).x,1.);
        v+=dt*(uNu*l/(Vd.x*Vd.x)-weight); o=vec4(v,0);
      }`),

    divergence: pass(`
      uniform sampler2D uV;
      float f(ivec3 c,ivec3 e,int a){
        ivec3 n=c+e;
        if(any(lessThan(n,ivec3(0)))||any(greaterThanEqual(n,Vn))) return -Vfetch(uV,c)[a];
        return Vfetch(uV,n)[a];
      }
      void main(){
        ivec3 c=Vcell(); float s=0.;
        for(int i=0;i<3;i++){ ivec3 e=ivec3(i==0,i==1,i==2); s+=f(c,e,i)-f(c,-e,i); }
        o=vec4(.5*s*Vd.x);
      }`),

    /* The four channels are four neighbouring cells along x: a quarter of the
       fragments for the same sums. */
    pack: pass(`
      ${packed} uniform sampler2D uR;
      void main(){
        ivec3 c=Dcell(); c.x*=4;
        o=vec4(Vfetch(uR,c).x,Vfetch(uR,c+ivec3(1,0,0)).x,
               Vfetch(uR,c+ivec3(2,0,0)).x,Vfetch(uR,c+ivec3(3,0,0)).x);
      }`),

    /* One Jacobi iteration towards the pressure that keeps the water together. */
    jacobi: pass(`
      ${packed} uniform sampler2D uP,uR;
      void main(){
        ivec3 c=Dcell(), X=ivec3(1,0,0), Y=ivec3(0,1,0), Z=ivec3(0,0,1);
        vec4 m=Dfetch(uP,c);
        vec4 minusX=vec4(Dfetch(uP,c-X).w,m.xyz);
        vec4 plusX=vec4(m.yzw,Dfetch(uP,c+X).x);
        if(c.x==0) minusX.x=m.x;
        if(c.x==Dn.x-1) plusX[${(water.n[0] - 1) % 4}]=m[${(water.n[0] - 1) % 4}];
        vec4 s=-Dfetch(uR,c);
        s+=plusX+minusX;
        s+=Dfetch(uP,c+Y)+Dfetch(uP,c-Y);
        s+=Dfetch(uP,c+Z)+Dfetch(uP,c-Z);
        o=s/6.;
      }`),

    project: pass(`
      ${packed} uniform sampler2D uP,uV;
      float pressure(ivec3 c){
        c=clamp(c,ivec3(0),Vn-1);
        return Dfetch(uP,ivec3(c.x/4,c.yz))[c.x%4];
      }
      void main(){
        ivec3 c=Vcell(); vec3 g;
        for(int i=0;i<3;i++){ ivec3 e=ivec3(i==0,i==1,i==2); g[i]=pressure(c+e)-pressure(c-e); }
        o=vec4(Vfetch(uV,c).xyz-.5*g/Vd.x,0);
      }`),

    /* A little unrest where a drop goes in, so that no two unfold alike. */
    stir: pass(`
      uniform sampler2D uV; uniform vec4 uS; uniform float uA;
      vec3 roll(vec3 p,vec3 s){
        return vec3(sin(p.z+s.x)+cos(p.y+s.y),sin(p.x+s.y)+cos(p.z+s.z),sin(p.y+s.z)+cos(p.x+s.x));
      }
      void main(){
        ivec3 c=Vcell(); vec3 x=Vpos(c);
        o=vec4(Vfetch(uV,c).xyz+uA*(roll(x*9.,uS.yzw)+.7*roll(x.yzx*21.,uS.wyz).zxy),0);
      }`),

    /* The water a drop arrives in moves with it; not perfectly even. */
    pour: pass(`
      uniform sampler2D uV,uD; uniform vec3 uU,uW,uO;
      void main(){
        ivec3 c=Vcell(); float m=0.;
        for(int z=-1;z<2;z++) for(int y=-1;y<2;y++) for(int x=-1;x<2;x++) m+=Vfetch(uD,c+ivec3(x,y,z)).x;
        m=smoothstep(.05,.7,m/27.);
        o=vec4(mix(Vfetch(uV,c).xyz,uU+cross(uW,Vpos(c)-uO),m),0);
      }`),

    /* --- the ink --------------------------------------------------------- */

    /* A new drop's specks fill its body evenly ... */
    fill: pass(`
      uniform int uRow; uniform float uSeed; ${BODY}
      vec4 even(uint i,uvec4 a){ return vec4((i*a+uvec4(uSeed*65537.))>>8u)/16777216.; }
      void main(){
        uvec2 q=uvec2(gl_FragCoord.xy)-uvec2(0,uRow); uint n=q.y*${specksWide}u+q.x;
        vec4 r=even(n,uvec4(3518319153u,2882110345u,2360945575u,1u));
        float f=(float(n)+.5)/${specks}.; int k=f<uCut.x?0:f<uCut.y?1:2;
        o=vec4(body(k,6.2831853*r.x,2.*r.y-1.,pow(r.z,1./3.)),0);
      }`),

    /* ... and its layers are nested in it, rows packed towards the tip, which
       the flow pulls apart most. w is the share of the drop's ink that belongs
       to this point. */
    wrap: pass(`
      uniform int uRow; ${BODY}
      float at(float j){
        float t=clamp(j/${along - 1}.,0.,1.);
        return t<=0.?0.:t>=1.?3.1415927:t<.36?.8*exp((t/.36-1.)*5.5):mix(.8,3.1415927,(t-.36)/.64);
      }
      void main(){
        ivec2 q=ivec2(gl_FragCoord.xy)-ivec2(0,uRow); int l=q.x/${around}+q.y/${along}*${layersWide};
        if(l>=${layers}){ o=vec4(0,-9,0,0); return; }
        float j=float(q.y%${along}), F=(float(l)+.5)/${layers}.; int k=F<uCut.x?0:F<uCut.y?1:2;
        float lo=k==0?0.:k==1?uCut.x:uCut.y;
        o=vec4(body(k,6.2831853*float(q.x%${around})/${around}.,-cos(at(j)),pow((F-lo)/(uCut[k]-lo),1./3.)),
               (cos(at(j-.5))-cos(at(j+.5)))/${(2 * around * layers).toFixed(1)});
      }`),

    /* Both are simply carried by the water. */
    carrySpecks: pass(`
      uniform sampler2D uV,uQ; uniform float uT[${slots}];
      void main(){
        ivec2 f=ivec2(gl_FragCoord.xy); vec4 p=texelFetch(uQ,f,0); float t=uT[f.y/${specksHigh}];
        if(t>${life}||p.y<-.13){ o=p; return; }
        vec3 a=Vread(uV,p.xyz).xyz; o=vec4(p.xyz+dt*Vread(uV,p.xyz+.5*dt*a).xyz,p.w);
      }`),

    carryLayers: pass(`
      uniform sampler2D uV,uQ; uniform float uT[${slots}];
      void main(){
        ivec2 f=ivec2(gl_FragCoord.xy); ${skipSpare}
        vec4 p=texelFetch(uQ,f,0); float t=uT[f.y/${layerRows}];
        if(t>${life}){ o=p; return; }
        vec3 a=Vread(uV,p.xyz).xyz; o=vec4(p.xyz+dt*Vread(uV,p.xyz+.5*dt*a).xyz,p.w);
      }`),

    /* How much ink sits in each cell of water. */
    weigh: {
      vertex: `
        uniform sampler2D uQ; uniform float uT[${slots}],uM[${slots}]; out float vM; ${access}
        void main(){
          int s=gl_VertexID/${specks};
          vec4 p=texelFetch(uQ,ivec2(gl_VertexID%${specksWide},gl_VertexID/${specksWide}),0);
          ivec3 c=ivec3(floor((p.xyz-${vec3(origin)})/Vd)); gl_PointSize=1.; vM=uM[s];
          if(uT[s]<p.w||vM<=0.||any(lessThan(c,ivec3(0)))||any(greaterThanEqual(c,Vn))){ gl_Position=vec4(9,9,9,1); return; }
          gl_Position=vec4((vec2(Vat(c))+.5)/vec2(${water.w}.,${water.h}.)*2.-1.,0,1);
        }`,
      fragment: 'in float vM; out vec4 o; void main(){ o=vec4(vM,0,0,1); }',
    },

    /* --- the picture ----------------------------------------------------- */

    /* Between the stored layers more are drawn, smoothly interpolated, so that
       no single one shows. */
    interpolate: pass(`
      uniform sampler2D uQ; uniform int uRow,uSub,uStart,uSkip,uPhase; uniform vec3 uCut;
      vec4 L(int l,int i,int j){
        return texelFetch(uQ,ivec2(l%${layersWide}*${around}+i,uRow+l/${layersWide}*${along}+j),0);
      }
      void main(){
        ivec2 c=ivec2(gl_FragCoord.xy);
        int i=c.x%${around}, j=c.y%${along}, g=(uStart+c.x/${around}+(c.y/${along})*${layersWide})*uSkip+uPhase, l=g/uSub;
        ${pieceOf}
        float x=(float(g)+.5)/float(uSub)-.5; int b=int(floor(x)); float f=x-float(b);
        ivec4 N=clamp(ivec4(b-1,b,b+1,b+2),ivec4(lo),ivec4(hi));
        vec4 W=vec4(f*(-.5+f*(1.-.5*f)),1.+f*f*(-2.5+1.5*f),f*(.5+f*(2.-1.5*f)),f*f*(-.5+.5*f));
        o=W.x*L(N.x,i,j)+W.y*L(N.y,i,j)+W.z*L(N.z,i,j)+W.w*L(N.w,i,j);
      }`),

    /* Ink per area as seen from the front: the ink of a piece over the area it
       covers. A layer seen edge-on covers little and is dark, but never thinner
       than the layer itself. One value per triangle, from its own three
       corners, so ink is neither lost nor invented. */
    layer: {
      vertex: `
        uniform sampler2D uQ; uniform vec2 uRes; uniform int uStart,uSub,uRow,uSkip,uPhase,uDirect;
        uniform vec3 uCut; uniform float uK; flat out float vD;
        vec4 P(ivec2 base,int v){ return texelFetch(uQ,base+ivec2((v>>1)%${around},v&1),0); }
        void main(){
          int h=gl_InstanceID/${along - 1}, j=gl_InstanceID%${along - 1}, v=gl_VertexID, g=(uStart+h)*uSkip+uPhase;
          if(uDirect==1){
            // a drawn layer that is a stored one: read it where it lies
            int l=g/uSub; ${pieceOf}
            h=clamp(l,lo,hi); j+=uRow;
          }
          ivec2 base=ivec2(h%${layersWide}*${around}, h/${layersWide}*${along}+j);
          vec4 p=P(base,v); vD=0.;
          if(v>1){
            vec4 q=P(base,v-1), r=P(base,v-2); vec3 n=.5*cross(q.xyz-p.xyz,r.xyz-p.xyz); float A=length(n)+1e-13;
            vD=min(uK*(p.w+q.w+r.w)/6./sqrt(n.z*n.z+.03*A*A),1./float(uSub));
          }
          // every layer a fraction of a pixel aside, so their edges do not line up
          vec2 e=fract(float(g)*vec2(.7548777,.5698403))-.5;
          gl_Position=vec4(p.x*2.*uRes.y/uRes.x+e.x*2./uRes.x,p.y*2.-1.+e.y*2./uRes.y,0,1);
        }`,
      fragment: 'flat in float vD; out vec4 o; void main(){ o=vec4(vD,0,0,1); }',
    },

    /* How each drop moves across the screen, for carrying its older parts along
       between redraws (temporal reprojection, as clouds in games do it). One
       small map per drop: a pale drop must not be towed by a dense one in front
       of it. Every eighth speck tells where the water takes it; a few cast a
       wide, faint net for thin veils that have no speck nearby. */
    motion: {
      vertex: `
        uniform sampler2D uQ,uV; uniform int uS; out vec3 vV; flat out ivec2 vT; ${access}
        void main(){
          int n=gl_VertexID*8+gl_VertexID%8; bool wide=gl_VertexID%16==0;
          vec3 p=texelFetch(uQ,ivec2(n%${specksWide},uS*${specksHigh}+n/${specksWide}),0).xyz;
          vV=vec3(Vread(uV,p).xy,wide?.004:1.); gl_PointSize=wide?17.:3.; vT=ivec2(uS%2,uS/2);
          vec2 q=(p.xy-${vec3(origin)}.xy)/${vec3(size)}.xy;
          gl_Position=any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.)))?vec4(9,9,9,1):vec4(q+vec2(vT)-1.,0,1);
        }`,
      fragment: `
        in vec3 vV; flat in ivec2 vT; out vec4 o;
        void main(){
          if(ivec2(gl_FragCoord.xy)/ivec2(${map})!=vT) discard;
          vec2 d=gl_PointCoord-.5; o=vec4(vV.xy,1,0)*vV.z*exp(-9.*dot(d,d));
        }`,
    },

    /* All drops together: ink along the line of sight, and what it lets through. */
    absorb: pass(`
      precision highp sampler2DArray;
      uniform sampler2DArray uT; uniform sampler2D uM; uniform vec2 uRes; uniform vec4 uF;
      uniform ivec4 uCount; uniform int uN; uniform float uG[${slots * shares}],uZ[${slots * shares}];
      float older(vec2 p,int l){
        ${
          smooth
            ? 'return textureLod(uT,vec3((p+.5)/uRes,float(l)),0.).x;'
            : `ivec2 b=ivec2(p); vec2 q=p-vec2(b);
        return mix(mix(texelFetch(uT,ivec3(b,l),0).x,texelFetch(uT,ivec3(b+ivec2(1,0),l),0).x,q.x),
                   mix(texelFetch(uT,ivec3(b+ivec2(0,1),l),0).x,texelFetch(uT,ivec3(b+1,l),0).x,q.x),q.y);`
        }
      }
      void main(){
        ivec2 f=ivec2(gl_FragCoord.xy); float d=0.;
        vec2 x=(vec2(f)+.5)/uRes.y-vec2(.5*uRes.x/uRes.y,0.);
        vec2 h=clamp((x-${vec3(origin)}.xy)/${vec3(size)}.xy,.5/vec2(${map}),1.-.5/vec2(${map}));
        for(int i=0;i<${slots};i++) if(uF[i]>0.){
          vec3 M=textureLod(uM,(h+vec2(i%2,i/2))*.5,0.).xyz; vec2 m=M.z>1e-6?M.xy/M.z*uRes.y:vec2(0.);
          for(int k=0;k<uCount[i];k++){
            int l=i*uN+k; float z=uZ[l]; vec2 g=m*uG[l];
            if(z>.99&&dot(g,g)<.01) d+=uF[i]*texelFetch(uT,ivec3(f,l),0).x;
            else d+=uF[i]*older(clamp((vec2(f)+.5-g)*z-.5,vec2(0.),floor(uRes*z)-1.),l);
          }
        }
        o=vec4(1.-exp(-max(d,0.)),0,0,1);
      }`),

    /* A speck of ink smaller than a pixel is hit or missed by chance. A pixel
       darker or lighter than everything around it is such a hit; it gets the
       value of its nearest neighbour in darkness. */
    calm: pass(`
      uniform sampler2D uL;
      void main(){
        ivec2 M=textureSize(uL,0)-1, f=ivec2(gl_FragCoord.xy); float lo=1.,hi=0.;
        for(int i=0;i<9;i++) if(i!=4){
          float v=texelFetch(uL,clamp(f+ivec2(i%3-1,i/3-1),ivec2(0),M),0).x; lo=min(lo,v); hi=max(hi,v);
        }
        o=vec4(clamp(texelFetch(uL,f,0).x,lo,hi),0,0,1);
      }`),

    /* Edges smoothed by less than a pixel, and the colours. */
    finish: pass(`
      uniform sampler2D uL; uniform vec3 uWater,uThin,uCore; uniform float uSoft;
      void main(){
        ivec2 M=textureSize(uL,0)-1, f=ivec2(gl_FragCoord.xy); float a=0.;
        for(int y=1;y<4;y++) for(int x=1;x<4;x++){
          float v=texelFetch(uL,clamp(f+ivec2(x-2,y-2),ivec2(0),M),0).x;
          a+=v*(x==2?1.-2.*uSoft:uSoft)*(y==2?1.-2.*uSoft:uSoft);
        }
        o=vec4(mix(uWater,mix(uThin,uCore,smoothstep(.05,.7,a)),a),1);
      }`),
  } satisfies Record<string, Source>
}

export type ProgramName = keyof ReturnType<typeof tankShaders>
