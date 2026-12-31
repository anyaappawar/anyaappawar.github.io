// The marbled ink between pages. Its detail comes from two of the ink drawings, bent by slow currents.
// pour: 0..1 ink bleeds in from several points until it covers the page.
// lift: 0..1 it thins and opens again, palest ink first, to show the next page.
window.Flood = (canvas) => {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, `#version 300 es
    out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,0,1); }`));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float; in vec2 uv; out vec4 o;
    uniform float asp,pour,lift,t,seed; uniform vec3 ink[5]; uniform sampler2D art0,art1;
    float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*19.19+p.y); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
    vec3 ramp(float x){ x=clamp(x,0.,.999)*3.; int i=int(x); return mix(ink[i],ink[i+1],smoothstep(.15,.85,fract(x))); }
    void main(){
      vec2 p=(uv-.5)*vec2(asp,1),s=p*.95+seed; float go=pour*.35+lift*.45;
      // currents: two passes of bending, the second fine enough to fray the edges
      vec2 w=vec2(fbm(s*1.3+vec2(go,t*.03)),fbm(s*1.3+vec2(8.,-go)))-.47; s+=w*1.05;
      vec2 v=vec2(fbm(s*3.1+3.),fbm(s*3.1+17.))-.47; vec2 q=s+v*.2;
      float a=texture(art0,q*.5).r, b=texture(art1,q.yx*.43+v*.05).r;
      float f=fbm(q*1.25+5.), e=f*1.25+(a-.5)*.42+(b-.5)*.3;
      vec3 c=ramp((e-.26)*1.25);
      // pooled pigment, pale washes, and fine strata lines that follow the current
      c=mix(c*c*.75,c,smoothstep(.02,.42,a*.7+b*.35)); c=mix(c,ink[3],smoothstep(.62,1.,b*.75+f*.4)*.62);
      float k=(f+a*.07)*15.,kw=fwidth(k),l=(1.-smoothstep(.03,.1+kw,abs(fract(k)-.5)))*(1.-smoothstep(.35,.9,kw));
      c=mix(c,mix(ink[0],ink[3],step(.5,fract(k*.5))),l*.42*smoothstep(.25,.7,b));
      float g=(f+v.x*.3)*5.,gw=fwidth(g); c=mix(c,ink[4],(1.-smoothstep(.012,.035+gw,abs(fract(g)-.5)))*smoothstep(.5,.62,fbm(q*.9+30.))*.8);
      c=mix(c,ink[4]*.9,smoothstep(.8,.86,n(q*46.))*smoothstep(.45,.75,a)*.55);
      c+=(h(gl_FragCoord.xy)-.5)*.035;
      // where the ink has reached
      float d=9.; for(int i=0;i<5;i++){ float j=float(i)+floor(seed); d=min(d,length(p-vec2((h(vec2(j,2.))-.5)*asp,h(vec2(j,7.))-.5))+float(i)*.05); }
      float edge=d*.62+(f-.45)*.75+(.5-a)*.2+v.y*.22;
      float x=pour*1.75-.42-edge+smoothstep(.82,1.,pour), y=lift*2.-.45-(1.-b)*.42-(f-.3)*1.1-(1.-a)*.18+smoothstep(.85,1.,lift);
      float inside=smoothstep(0.,.03,x)*mix(.6,1.,smoothstep(0.,.17,x)); inside*=(1.-smoothstep(0.,.05,y))*mix(1.,.62,smoothstep(-.2,0.,y));
      c=mix(c,c*c*.8,(smoothstep(.05,.0,abs(x-.035))*.5+smoothstep(.05,0.,abs(y+.04))*.4));
      o=vec4(clamp(c,0.,1.)*inside,inside); }`));
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray());
  const u = Object.fromEntries(["asp", "pour", "lift", "t", "seed", "ink", "art0", "art1"].map((n) => [n, gl.getUniformLocation(p, n)]));
  gl.uniform1i(u.art0, 0); gl.uniform1i(u.art1, 1);
  return {
    setArt(i, img) {
      const unit = [0, 1][i]; if (unit === undefined) return; // the first two drawings are enough here
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    },
    draw(s) {
      const on = s.pour > 0 && s.lift < 1;
      canvas.style.visibility = on ? "visible" : "hidden";
      if (!on) return;
      const k = Math.min(devicePixelRatio, Math.sqrt(1.2e6 / (innerWidth * innerHeight))), w = Math.round(innerWidth * k), H = Math.round(innerHeight * k);
      if (canvas.width !== w || canvas.height !== H) { canvas.width = w; canvas.height = H; }
      gl.viewport(0, 0, w, H);
      gl.uniform1f(u.asp, w / H); gl.uniform1f(u.pour, s.pour); gl.uniform1f(u.lift, s.lift); gl.uniform1f(u.t, s.t); gl.uniform1f(u.seed, s.seed);
      gl.uniform3fv(u.ink, s.inks.flat());
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
};
