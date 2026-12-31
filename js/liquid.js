// The pool of paint behind every page: a small GPU fluid simulation.
//   velocity - where the liquid is moving
//   map      - where each point of the drawing has been dragged to (keeps the ink crisp while it swirls)
//   dye      - paint added by hand; stored as absorbance so colours mix like pigment, not light
//   noise    - every random texture, baked once at start so each frame stays cheap
//   painting - the home artwork with the name marbled into it, painted once in high resolution

window.Liquid = (canvas, LAYERS = 5) => {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
  const f32 = gl.getExtension("EXT_color_buffer_float") && gl.getExtension("OES_texture_float_linear");

  const VS = `#version 300 es
  out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,0,1); }`;
  const HEAD = `#version 300 es
  precision highp float; precision highp sampler2DArray; in vec2 uv; out vec4 o; uniform float asp;
  `;
  const compile = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = (src) => {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, HEAD + src));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const name = gl.getActiveUniform(p, i).name; u[name.replace("[0]", "")] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  };

  // smooth (B-spline) read of the drag map, so strokes bend in curves and not in little steps
  const DRAG = `uniform sampler2D map; uniform vec2 mapSize;
      vec2 drag(vec2 u){ vec2 q=u*mapSize-.5,i=floor(q),f=q-i,g=1.-f;
        vec2 w0=g*g*g/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,a=w0+w1,b=w2+w3;
        vec2 p0=(i-.5+w1/a)/mapSize,p1=(i+1.5+w3/b)/mapSize;
        return a.y*(a.x*texture(map,p0).xy+b.x*texture(map,vec2(p1.x,p0.y)).xy)+b.y*(a.x*texture(map,vec2(p0.x,p1.y)).xy+b.x*texture(map,p1).xy); }`;

  const P = {
    // the artwork: poured acrylic in the four paint colours. It reaches past the screen edges, leaving room to drift
    painting: program(`uniform sampler2D txt; uniform vec2 px; uniform vec3 deep,ink[4];
      // whole-number hash: every chip agrees on it exactly, so the marbling has no seams
      float h(vec2 p){ uvec2 q=uvec2(ivec2(p)+40000)*uvec2(1597334677u,3812015801u); uint m=(q.x^q.y)*1597334677u; m^=m>>15; m*=2246822519u; m^=m>>13; return float(m>>8)/16777216.; }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
      vec3 pick(float x){ return x<.31?ink[1]:x<.52?ink[0]:x<.72?ink[2]:x<.88?ink[3]:deep; }
      // the fourth value is how far each spot lies from the cream swirls: the order in which cream takes over the page
      vec4 at(vec2 u){
        vec2 p=(u-.5)*vec2(asp,1)*1.25,tu=(u-.5)*1.25+.5; float halo=texture(txt,tu).g;
        vec2 q=mat2(.86,-.5,.5,.86)*p*vec2(1.,1.)+vec2(4.3,1.7); q*=vec2(1.05,2.1);
        q+=(vec2(fbm(q*.9),fbm(q*.9+7.3))-.48)*2.1; q+=(vec2(fbm(q*1.9+2.),fbm(q*1.9+11.))-.48)*.7;
        q+=(vec2(n(q*8.),n(q*8.+5.))-.5)*.05;
        float f=fbm(q*1.1)+halo*.17, g=fbm(q*.75+21.)-halo*.07, e=fbm(q*2.6+40.);
        #define S(a,x) smoothstep(a-.0025,a+.0025,x)
        // only the four paint colours and blends between them, never a tint from outside. ink: 0 light, 1 main, 2 second, 3 accent
        vec3 c=mix(mix(ink[2],ink[0],smoothstep(.45,.7,e)*.5),mix(ink[1],ink[2],smoothstep(.42,.66,e)*.6),S(.485,g)); c=mix(c,ink[0],S(.58,e)*(1.-S(.485,g)));
        c=mix(c,ink[0],S(.53,f)*(1.-S(.6,f))); c=mix(c,ink[3],S(.6,f)*(1.-S(.632,f))); c=mix(c,deep,S(.632,f)*(1.-S(.638,f)));
        c=mix(c,ink[3],S(.352,f)*(1.-S(.375,f))); c=mix(c,ink[0],S(.375,f)*(1.-S(.392,f)));
        // strata: many thin pulled lines where the paint was dragged
        float k=f*95., k2=g*46.;
        c=mix(c,pick(h(vec2(floor(k),3.))),step(.53,fbm(q*.7+60.))*step(fwidth(k),1.)*step(.28,h(vec2(floor(k),9.))));
        float l2=1.-smoothstep(.03,.05+fwidth(k2),abs(fract(k2)-.5));
        c=mix(c,h(vec2(floor(k2),1.))<.5?ink[0]:deep,l2*.85*smoothstep(.42,.5,fbm(q*1.3+80.))*(1.-smoothstep(.4,1.,fwidth(k2))));
        // the darkest colour: fine veins all through the marbling, still the smallest share of the paint
        // a vein keeps to a pen's width even where the pattern flattens out, and tapers to a point instead of fading
        float v=fbm(q*1.5+130.)-halo*.03,vw=fwidth(v)+1e-6,cap=.0032*.8/px.y,taper=smoothstep(.44,.47,e);
        float w1=min(.0045/vw,cap)*taper,w2=min(.003/vw,cap)*taper;
        c=mix(c,deep,(1.-smoothstep(w1-.6,w1+.6,abs(v-.5015)/vw))*step(.3,w1)); c=mix(c,deep,(1.-smoothstep(w2-.6,w2+.6,abs(v-.403)/vw))*step(.3,w2));
        // small cells and spatter
        vec2 b=p*34.+q*3.,bi=floor(b),bf=fract(b)-.5; float r=h(bi+3.),bd=length(bf-(vec2(h(bi),h(bi+8.))-.5)*.5);
        c=mix(c,r>.93?ink[0]:ink[2],step(bd-(r-.86)*1.7,.02)*step(.87,r)*step(.5,e));
        // the name belongs to the paint: the same dark ink, its edge pulled a little by the pour, the colours bending round it
        vec2 wob=(vec2(fbm(p*6.),fbm(p*6.+9.))-.48)*.012; vec3 N=texture(txt,tu+wob/vec2(asp,1)).rgb; float T=N.r,rw=fwidth(T)*.75+.004;
        float skin=N.g+(fbm(p*5.+30.)-.47)*.7+(g-.47)*.4; // the light outline swells and thins like poured paint
        c=mix(c,ink[0],max(S(.74,skin),smoothstep(.16,.22,N.b)));
        c=mix(c,deep,smoothstep(.5-rw,.5+rw,T));
        return vec4(c,clamp((1.-exp(-abs(f-.565)*9.))*(1.-.3*smoothstep(.3,.9,halo))+.06*T,0.,1.)); }
      void main(){ vec4 c=vec4(0); for(int i=0;i<4;i++) c+=at(uv+(vec2(i&1,i>>1)-.5)*.5*px); o=c*.25; }`),
    // home: the painting, dragged by the liquid. pour: it floods in and mixes. form: it settles into the name. lift: cream spreads through it until the page is clear
    hero: program(`uniform sampler2D dye,noi,art; uniform vec3 wash; uniform float t,flow,lift,pour,form; 
      ${DRAG}
      vec4 Z(vec2 p){ return texture(noi,p); }
      vec4 at(vec2 s){ return texture(art,s/(vec2(asp,1)*1.25)+.5); }
      void main(){
        vec2 S=vec2(asp,1),p=(uv-.5)*S,m=drag(uv),s=p+m; float un=1.-form;
        // before it settles, slow folds carry every colour through every other
        if(un>0.){ float a=un*un*(3.-2.*un); vec2 q=s;
          q+=a*.5*vec2(sin(q.y*3.1+t*.5+1.),cos(q.x*2.7-t*.4)); q+=a*.3*vec2(sin(q.y*6.3-t*.6),cos(q.x*5.7+t*.5+2.)); q+=a*.15*vec2(sin(q.y*11.+t*.7),cos(q.x*10.-t*.6)); s=q; }
        // leaving: the whole pour turns over slowly while its cream swirls spread
        if(lift>0.){ float l=lift*lift*(3.-2.*lift);
          s+=l*vec2(.17*sin(s.y*3.2+1.3)+.07*sin(s.y*7.1-s.x*3.),.13*cos(s.x*2.9+.4)+.06*cos(s.x*6.3+s.y*2.)); }
        // the paint never quite stands still: slow folds toward the edges of the screen, almost nothing around the name
        float w=flow; vec2 a=abs(s/S),b=s; float k=mix(.07,1.,smoothstep(.2,.56,max(a.x,a.y)));
        b+=k*(.03*vec2(sin(s.y*2.6+w*.2+1.),cos(s.x*2.2-w*.17))+.014*vec2(sin(s.y*5.7-w*.27),cos(s.x*5.1+w*.23+2.)));
        vec4 A=at(b); vec3 c=A.rgb;
        // fresh paint: plain mixing with what is already in the pool, no added light or tint
        vec4 d=texture(dye,uv); float cover=1.;
        if(d.a>.004) c=mix(c,exp(-d.rgb/max(d.a,.02)),smoothstep(.12,.3,d.a)*(pour<1.?.6*smoothstep(.95,.5,pour):.92));
        if(pour<1.){ float fill=smoothstep(.34,.72,pour)*1.5-Z(s*.35).r-.25*Z(s*1.1).g; cover=smoothstep(.1,.13,max(d.a,fill+.1)); }
        if(lift>0.){ // cream floods outward along the marbling, from the middle first. Its edge is a line of light purple.
          // FEATHER: 0. is a crisp edge, .055 fades softly into the page
          const float FEATHER=0.;
          float left=A.a*.62+.44*smoothstep(.08,.62,length(uv-.5))-(lift*1.14-.06), on=smoothstep(0.,.15,lift), aa=max(fwidth(left),.004), soft=max(aa,FEATHER*on), line=max(.034*(1.-lift*.6),soft);
          c=mix(c,wash,(1.-smoothstep(line-soft*.7,line+soft*.7,left))*mix(1.,.8,step(.01,FEATHER))*on); cover*=smoothstep(0.,soft,left); }
        o=vec4(c*cover,cover); }`),
    // tiling noise. r,g: soft clouds  b: lace between oil cells  a: fine bristle
    noise: program(`
      float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*19.19+p.y); }
      float n(vec2 p,float w,float s){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
        #define H(a,b) h(mod(i+vec2(a,b),w)+s)
        return mix(mix(H(0,0),H(1,0),f.x),mix(H(0,1),H(1,1),f.x),f.y); }
      float fbm(vec2 p,float w,float s){ float a=.5,r=0.; for(int i=0;i<6;i++){ r+=a*n(p*w,w,s); w*=2.; s+=17.; a*=.5; } return r; }
      void main(){
        float w=20.; vec2 q=uv*w+1.6*vec2(n(uv*10.,10.,50.),n(uv*10.,10.,70.)),c=floor(q),f=fract(q); float d1=9.,d2=9.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),k=mod(c+g,w); float d=length(g+vec2(h(k+2.),h(k+90.))-f); if(d<d1){d2=d1;d1=d;}else d2=min(d2,d); }
        o=vec4(fbm(uv,4.,3.),fbm(uv,4.,140.),d2-d1,.65*n(uv*256.,256.,9.)+.35*n(uv*128.,128.,31.)); }`),
    advect: program(`uniform sampler2D v,q; uniform float dt,fade;
      void main(){ o=texture(q,uv-texture(v,uv).xy*dt/vec2(asp,1))*fade; }`),
    // slow stirring
    force: program(`uniform sampler2D v; uniform float t,dt,amb; uniform vec2 px;
      void main(){ vec2 p=(uv-.5)*vec2(asp,1); vec2 w=texture(v,uv).xy;
        vec2 f=vec2(cos(p.y*5.1+t*.23)+.7*cos(p.y*9.+p.x*4.-t*.31)+.4*cos(p.y*17.-p.x*11.+t*.4),
                    -(cos(p.x*4.3-t*.19)+.31*cos(p.y*9.+p.x*4.-t*.31)-.26*cos(p.y*17.-p.x*11.+t*.4)));
        w+=f*amb*dt;
        // vorticity: keeps small curls alive
        #define C(a,b) (texture(v,uv+vec2(a+1.,b)*px).y-texture(v,uv+vec2(a-1.,b)*px).y-texture(v,uv+vec2(a,b+1.)*px).x+texture(v,uv+vec2(a,b-1.)*px).x)
        float c=C(0.,0.); vec2 g=vec2(abs(C(0.,1.))-abs(C(0.,-1.)),abs(C(-1.,0.))-abs(C(1.,0.)));
        w+=g/(length(g)+1e-4)*c*dt*2.; o=vec4(clamp(w,-4.,4.),0,1); }`),
    // a stroke between two points
    stroke: program(`uniform sampler2D q; uniform vec2 a,b; uniform float r; uniform vec4 val; uniform bool paint;
      void main(){ vec2 s=vec2(asp,1),p=uv*s-a*s,d=b*s-a*s; float h=clamp(dot(p,d)/max(dot(d,d),1e-7),0.,1.);
        vec2 e=p-d*h; float k=exp(-dot(e,e)/(r*r)); vec4 c=texture(q,uv);
        o=paint?mix(c,vec4(val.rgb,1),k*val.a):c+vec4(val.xy*k,0,0); }`),
    // a drop landing: everything already there is pushed outward by exactly the drop's area
    drop: program(`uniform sampler2D q; uniform vec2 a; uniform float area; uniform vec4 val; uniform bool isMap;
      void main(){ vec2 s=vec2(asp,1),d=(uv-a)*s; float d2=dot(d,d); vec2 src=d*sqrt(max(0.,1.-area/max(d2,1e-9)));
        vec4 c=texture(q,a+src/s); float th=atan(d.y,d.x+1e-6);
        if(isMap) o=vec4(c.xy+src-d,0,1);
        else { float R=sqrt(area)*(1.+.16*sin(th*3.+a.x*40.)+.1*sin(th*5.+a.y*60.)+.05*sin(th*11.)),w=max(fwidth(uv.y)*2.,R*.25); o=mix(c,vec4(val.rgb,1),1.-smoothstep(R-w,R+w,sqrt(d2))); } }`),
    div: program(`uniform sampler2D v; uniform vec2 px;
      void main(){ float l=texture(v,uv-vec2(px.x,0)).x,r=texture(v,uv+vec2(px.x,0)).x,b=texture(v,uv-vec2(0,px.y)).y,t=texture(v,uv+vec2(0,px.y)).y;
        vec2 c=texture(v,uv).xy; if(uv.x<px.x)l=-c.x; if(uv.x>1.-px.x)r=-c.x; if(uv.y<px.y)b=-c.y; if(uv.y>1.-px.y)t=-c.y;
        o=vec4(.5*(r-l+t-b),0,0,1); }`),
    press: program(`uniform sampler2D q,d; uniform vec2 px;
      void main(){ o=vec4((texture(q,uv-vec2(px.x,0)).x+texture(q,uv+vec2(px.x,0)).x+texture(q,uv-vec2(0,px.y)).x+texture(q,uv+vec2(0,px.y)).x-texture(d,uv).x)*.25,0,0,1); }`),
    grad: program(`uniform sampler2D v,q; uniform vec2 px;
      void main(){ vec2 g=vec2(texture(q,uv+vec2(px.x,0)).x-texture(q,uv-vec2(px.x,0)).x,texture(q,uv+vec2(0,px.y)).x-texture(q,uv-vec2(0,px.y)).x);
        o=vec4(texture(v,uv).xy-.5*g,0,1); }`),
    map: program(`uniform sampler2D v,q; uniform float dt,fade;
      void main(){ vec2 m=texture(v,uv).xy*dt; o=vec4((texture(q,uv-m/vec2(asp,1)).xy-m)*fade,0,1); }`),
    show: program(`
      #define N 8
      uniform sampler2D dye,noi; uniform sampler2DArray art;
      uniform float t; uniform bool bare; uniform int mode,count; uniform vec2 px; uniform vec4 me;
      uniform vec3 pal[5],paper,deep,page;
      uniform vec4 rect[N]; uniform vec4 info[N]; uniform vec3 inkA[N],inkB[N],inkC[N];
      vec4 Z(vec2 p){ return texture(noi,p); }
      vec3 ink(float x){ x=clamp(x,0.,.999)*4.; int i=int(x); return mix(pal[i],pal[i+1],smoothstep(.38,.62,fract(x))); }
      float A(vec2 p,float l){ return texture(art,vec3(p*vec2(1,-1)+.5,l)).r; }
      float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
      ${DRAG}
      void main(){
        vec2 S=vec2(asp,1),p=(uv-.5)*S,m=drag(uv),s0=p+m; vec4 d=texture(dye,uv); vec3 col=page;
        float body=0.; vec3 dc=deep;
        if(mode==1){
          vec2 s=s0; float W=max(asp,1.);
          // bristles: noise smeared along the direction the paint was pulled
          vec2 dir=normalize(Z(s*.21).rg-.47+vec2(.02,.03)); float fil=0.;
          for(int i=-3;i<=3;i++) { vec2 u=s+dir*(float(i)+.5*sin(float(i)*7.))*.008; fil+=Z(mat2(.83,.56,-.56,.83)*u*1.31).a+Z(mat2(.42,-.91,.91,.42)*u*.83+.3).a; } fil=clamp((fil/14.-.5)*3.4+.5,0.,1.);
          vec4 z=Z(s*.31+.07),y=Z(s*1.37+.4);
          vec2 wick=dir*(fil-.5)*.016; // pigment creeping along the paper fibres
          float a=A((s+wick)/W,0.),a2=A((s+wick*2.4+dir*.006)/W,0.),b=A((s+wick)/W*.86+vec2(.04,-.03),2.);
          float D=1.-mix(a,a2,.4), region=clamp((z.r-.31)*2.05+(y.r-.5)*.24+(fil-.5)*.05,0.,1.);
          vec3 pig=ink(region)*mix(.86,1.1,fil);
          // washes: a thin tint soaks outward first, then full pigment, then the darkest pooled ink
          float gap=smoothstep(.53,.57,z.g+(y.g-.5)*.16+(fil-.5)*.05);
          vec3 dry=mix(paper*mix(.965,1.,fil),pal[2]*mix(.93,1.06,fil),gap*smoothstep(.6,.2,D));
          dry=mix(dry,mix(dry,pig,.55),smoothstep(.04,.42,D+(fil-.5)*.3));
          dry=mix(dry,pig,smoothstep(.26,.66,D+(fil-.5)*.34));
          dry=mix(dry,mix(pig*.4,deep,.72),smoothstep(.72,1.02,D+(fil-.5)*.22)*.86);
          // marbling from the video: lace between cells, contour veins, dust
          float where=smoothstep(.47,.6,z.r), lace=smoothstep(.1,.02,y.b)*smoothstep(.5,.58,Z(s*.23+.6).g)*D;
          float v=abs(fract((z.g+y.r*.12)*13.)-.5), vw=fwidth(z.g*13.)+.02, vein=smoothstep(.06+vw,.01,v)*(1.-where)*smoothstep(.2,.5,D);
          dry=mix(dry,dry*.42,lace*.6); dry=mix(dry,mix(paper,pig,.35),vein*.28);
          dry=mix(dry,mix(paper,pal[4],.3),smoothstep(.79,.86,Z(s*2.3+.2).a)*where*smoothstep(.3,.7,D)*.75);
          // poured paint: its edge creeps along the fibres, and the drawings marble through its body
          
          dc=exp(-d.rgb/max(d.a,.02)); body=smoothstep(.03,.7,d.a+(fil-.5)*.7*d.a*(1.-d.a)*2.+(b-.5)*.35*(1.-d.a)*step(.01,d.a));
          if(d.a>.01){
            float e=A((s0.yx+wick)/W*.8+.1,1.), tone=b*.5+e*.36+fil*.14, st=(z.r+y.g*.1+e*.07)*12., sv=abs(fract(st)-.5), sw=fwidth(st);
            vec3 dark=mix(dc*dc*.62,deep,.16), pale=mix(dc,paper,.78);
            dc=tone<.5?mix(dark,dc,smoothstep(.02,.32,tone)):mix(dc,pale,smoothstep(.56,.86,tone));
            float ln=(1.-smoothstep(.02,.07+sw,sv))*(1.-smoothstep(.4,.9,sw)); dc=mix(dc,mix(dark,pale,step(.5,fract(st*.5))),ln*.55);
          }
          {
            // about: contour lines that begin on the shirt run out across the page
            vec2 c=p-me.xy; float R=length((s0-me.xy-vec2(-.03,me.w*.42))*vec2(1.,.92));
            float keep=mix(1.,.0,smoothstep(me.z*1.12,me.z*1.38,c.x)*step(1.,asp)); float pool=keep*smoothstep(.41,.4,R*(.42/max(me.w*.86,.01))+(y.r-.5)*.16+(z.r-.5)*.3+(fil-.5)*.02);
            float f=Z(s0*.17+vec2(t*.0022,.3)).r+.13*Z(s0*.4-vec2(0,t*.003)).g; body*=mix(1.,.16,smoothstep(me.z*.95,me.z*1.3,c.x)*step(1.,asp)); float k=f*88.,kw=fwidth(k);
            float band=smoothstep(.0,.04,abs(fract(f*5.2)-.5)-.22), line=(1.-smoothstep(.16,.16+kw*1.3+.05,abs(fract(k)-.5)))*band*(1.-smoothstep(.5,1.1,kw));
            float quiet=mix(.5,.17,smoothstep(me.x+me.z*.7,me.x+me.z*1.15,p.x)*step(1.,asp));
            col=mix(page,pal[0],line*quiet); col=mix(col,dc,body*.92); col=mix(col,mix(dry,dc,body),pool);
          }
        } else if(!bare&&d.a>.01){ dc=exp(-d.rgb/max(d.a,.02)); body=smoothstep(.03,.7,d.a); col=mix(col,dc,body*.85); }

        // portrait: all of it swirls when stirred. At rest only the shirt drifts
        if(mode==1&&me.z>0.){
          vec2 q=(p-me.xy)/(2.*me.zw); 
          if(all(lessThan(abs(q),vec2(1.1)))){
            vec2 g=q*vec2(1,-1)+.5; float hold=texture(art,vec3(clamp(g,0.,1.),4.)).r;
            vec2 sway=(Z(p*.33+vec2(t*.006,-t*.004)).rg-.47)*.05+(Z(p*.9-vec2(t*.008,0.)).rg-.47)*.016;
            vec2 g2=g+(m*.95+sway*(1.-smoothstep(.0,.3,hold)))/(2.*me.zw)*vec2(1,-1);
            if(all(greaterThan(g2,vec2(0.)))&&all(lessThan(g2,vec2(1.)))){
              vec4 x=texture(art,vec3(g2,3.)); float safe=texture(art,vec3(g2,4.)).r;
              vec3 c=x.rgb/max(x.a,.02); float shirt=1.-safe; c=mix(c,mix(c*.6,deep,.55)+c*.4*dot(c,vec3(.33)),shirt*.4);
              c=mix(c,dc*mix(.55,1.25,dot(c,vec3(.33))),body*mix(.4,.85,shirt)); col=mix(col,c,x.a);
            }
          }
        }
        // pictures live in the same liquid, so their edges smear too
        for(int i=0;i<count;i++){
          vec2 q=p+m*.9-rect[i].xy; float e=box(q,rect[i].zw,info[i].z);
          if(e<.004){
            float ra=rect[i].z/rect[i].w; vec2 f=q/(2.*rect[i].zw); float ia=info[i].y;
            f*=ra>ia?vec2(1.,ia/ra):vec2(ra/ia,1.);
            vec3 x=texture(art,vec3(f*vec2(1,-1)+.5,info[i].x)).rgb;
            if(info[i].w>.5){ float L=x.r+(Z(q*2.).a-.5)*.12,z=smoothstep(.44,.6,Z(q*.5+float(i)*.3).r); vec3 M=mix(inkB[i],inkC[i],z*.85);
              x=L<.5?mix(inkA[i],M,smoothstep(.08,.5,L)):mix(M,mix(inkC[i],inkB[i],z*.6),smoothstep(.5,.95,L)); }
            x=mix(x,dc,body*.5);
            col=mix(col,x,smoothstep(.0015,-.0015,e));
          }
        }
        if(body>0.){ // wet light on ridges of paint
          vec4 l=texture(dye,uv+vec2(-2,2)*px),r=texture(dye,uv+vec2(2,-2)*px);
          float g=dot(l.rgb-r.rgb,vec3(.2))+(l.a-r.a)*.5; col+=clamp(-g,-.2,.35)*.3*(mode==1?.3:1.);
        }
        o=vec4(col+(Z(gl_FragCoord.xy/1024.*1.7).a-.5)*.018,1); }`)
  };

  const params = (target, filter, wrap) => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(target, k, v); };
  const makeTex = (w, h, int, levels = 1) => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, levels, int, w, h);
    params(gl.TEXTURE_2D, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, levels > 1 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h };
  };
  const pair = (w, h, int) => ({ a: makeTex(w, h, int), b: makeTex(w, h, int) });
  const free = (p) => { for (const t of [p.a, p.b]) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } };

  gl.bindVertexArray(gl.createVertexArray());
  let asp = 1, scale = 1, F = null;

  const run = (prog, target, set) => {
    gl.useProgram(prog.p);
    gl.uniform1f(prog.u.asp, asp);
    let unit = 0;
    for (const k in set) {
      const v = set[k], l = prog.u[k];
      if (!l) continue;
      if (v && v.tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(v.array ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, v.tex); gl.uniform1i(l, unit++); }
      else if (typeof v === "boolean") gl.uniform1i(l, v ? 1 : 0);
      else if (typeof v === "number") (k === "mode" || k === "count") ? gl.uniform1i(l, v) : gl.uniform1f(l, v);
      else if (v.v3) gl.uniform3fv(l, v.v3);
      else if (v.v4) gl.uniform4fv(l, v.v4);
      else gl["uniform" + v.length + "fv"](l, v);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, target ? target.w : canvas.width, target ? target.h : canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const step = (prog, p, set) => { run(prog, p.b, set); [p.a, p.b] = [p.b, p.a]; };

  const noi = makeTex(1024, 1024, gl.RGBA16F, 11);
  run(P.noise, noi, {}); gl.bindTexture(gl.TEXTURE_2D, noi.tex); gl.generateMipmap(gl.TEXTURE_2D);

  // pictures: one square layer each. 0-2 ink drawings, 3 portrait, 4 its protection mask, then the rest
  let stale = false; const art = { tex: gl.createTexture(), array: true };
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, art.tex);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.RGBA8, 1024, 1024, LAYERS);
  params(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR, gl.MIRRORED_REPEAT);
  const scratch = document.createElement("canvas"); scratch.width = scratch.height = 1024;
  const sctx = scratch.getContext("2d", { willReadFrequently: true });

  const txt = { tex: gl.createTexture() }; let art0 = null;
  const absorb = (c) => c.map((x) => -Math.log(Math.max(x, 0.02)));

  const api = {
    // page state, set by site.js
    mode: 0, flow: 0, lift: 0, pour: 1, form: 1, budget: 1.35e6, me: [0, 0, 0, 0], ambient: 0.05, drag: 0.9, relax: 0.12, dyeFade: 0.25,
    pal: null, inks: null, paper: null, deep: null, page: null, cards: [], maxLayers: LAYERS, maxCards: 8,

    resize(w, h, dpr) {
      // never draw more pixels than an integrated graphics chip can keep up with
      const k = Math.min(dpr, Math.sqrt(api.budget / (w * h))) * scale, cw = Math.round(w * k), ch = Math.round(h * k);
      if (F && canvas.width === cw && canvas.height === ch) return;
      const newAsp = w / h, keep = F && Math.abs(newAsp - asp) < 0.01;
      canvas.width = cw; canvas.height = ch; asp = newAsp;
      if (keep) return;
      if (F) for (const k of ["vel", "prs", "map", "dye", "dvg"]) free(F[k]);
      const size = (n) => asp > 1 ? [Math.round(n * asp), n] : [n, Math.round(n / asp)];
      const [sw, sh] = size(128), [mw, mh] = size(400), [dw, dh] = size(900);
      F = {
        vel: pair(sw, sh, gl.RG16F), prs: pair(sw, sh, gl.R16F), dvg: pair(sw, sh, gl.R16F),
        map: pair(mw, mh, f32 ? gl.RG32F : gl.RG16F), dye: pair(dw, dh, gl.RGBA16F), px: [1 / sw, 1 / sh], dpx: [1 / dw, 1 / dh], ms: [mw, mh]
      };
    },
    quality(q) { scale = q; },
    get scale() { return scale; },

    setLayer(i, img) {
      sctx.clearRect(0, 0, 1024, 1024); sctx.drawImage(img, 0, 0, 1024, 1024);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, art.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 1024, 1024, 1, gl.RGBA, gl.UNSIGNED_BYTE, scratch);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      stale = true; // small versions are rebuilt once, on the next frame, however many pictures arrived
    },
    setText(cv) {
      gl.bindTexture(gl.TEXTURE_2D, txt.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      params(gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE);
    },

    // paint the artwork once, a little larger than the screen needs
    bake(w, h, dpr) {
      const k = Math.min(dpr * 1.25, 2880 / w, 1800 / h), bw = Math.round(w * k), bh = Math.round(h * k);
      if (!art0 || art0.w !== bw || art0.h !== bh) {
        if (art0) { gl.deleteTexture(art0.tex); gl.deleteFramebuffer(art0.fb); }
        art0 = makeTex(bw, bh, gl.RGBA8, Math.floor(Math.log2(Math.max(bw, bh))) + 1);
        params(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.MIRRORED_REPEAT);
      }
      run(P.painting, art0, { txt, deep: api.deep, ink: { v3: new Float32Array(api.inks.flat()) }, px: [1 / bw, 1 / bh] }); gl.bindTexture(gl.TEXTURE_2D, art0.tex); gl.generateMipmap(gl.TEXTURE_2D);
    },

    // a, b: 0..1 with y up. v: screen heights per second
    push(a, b, v, r) { step(P.stroke, F.vel, { q: F.vel.a, a, b, r, val: [v[0], v[1], 0, 0], paint: false }); },
    paint(a, b, color, r, amount) { step(P.stroke, F.dye, { q: F.dye.a, a, b, r, val: [...absorb(color), amount], paint: true }); },
    drop(a, area, color, bend = true) {
      step(P.drop, F.dye, { q: F.dye.a, a, area, val: [...absorb(color), 1], isMap: false });
      if (bend) step(P.drop, F.map, { q: F.map.a, a, area, val: [0, 0, 0, 0], isMap: true });
    },
    clear() {
      gl.clearColor(0, 0, 0, 0);
      for (const k of ["vel", "map", "dye", "prs"]) for (const t of [F[k].a, F[k].b]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.clear(gl.COLOR_BUFFER_BIT); }
    },

    frame(t, dt) {
      if (stale) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, art.tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); stale = false; }
      const { vel, prs, dvg, map, dye, px } = F;
      step(P.advect, vel, { v: vel.a, q: vel.a, dt, fade: Math.exp(-dt * api.drag) });
      step(P.force, vel, { v: vel.a, t, dt, amb: api.ambient, px });
      run(P.div, dvg.a, { v: vel.a, px });
      for (let i = 0; i < 14; i++) step(P.press, prs, { q: prs.a, d: dvg.a, px });
      step(P.grad, vel, { v: vel.a, q: prs.a, px });
      step(P.map, map, { v: vel.a, q: map.a, dt, fade: Math.exp(-dt * api.relax) });
      step(P.advect, dye, { v: vel.a, q: dye.a, dt, fade: Math.exp(-dt * api.dyeFade) });

      const n = Math.min(api.cards.length, api.maxCards), flat = (k, size) => { const out = new Float32Array(size * 8); api.cards.slice(0, n).forEach((c, i) => out.set(c[k], i * size)); return out; };
      const hero = api.mode === 0 && api.lift < 1, over = hero && (n > 0 || api.lift > 0 || api.pour < 1);
      if (!hero || over) run(P.show, null, {
        map: map.a, dye: dye.a, noi, art, t, mode: api.mode, me: api.me, px: F.dpx, mapSize: F.ms,
        pal: { v3: new Float32Array(api.pal.flat()) }, paper: api.paper, deep: api.deep, page: api.page, count: n,
        rect: { v4: flat("rect", 4) }, info: { v4: flat("info", 4) }, inkA: { v3: flat("a", 3) }, inkB: { v3: flat("b", 3) }, inkC: { v3: flat("c", 3) }, bare: hero
      });
      if (!hero) return;
      if (over) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
      run(P.hero, null, { map: map.a, dye: dye.a, noi, art: art0, t, wash: api.inks[2], flow: api.flow, lift: api.lift, pour: api.pour, form: api.form, mapSize: F.ms });
      gl.disable(gl.BLEND);
    }
  };
  return api;
};
