/*
  Motor de los fuegos artificiales de Año Nuevo (WebGL2).
  Dibuja un campo de fútbol de noche, un balón que se chuta al cielo y los
  fuegos: cada explosión deja estela, ilumina el humo y también el césped.
  Lo usa assets/js/ano-nuevo.js:  const f = await FFSP_Fuegos(canvas, {...})
*/
(function () {
  const RUTA = "assets/img/ano-nuevo/";
  const MAX = 9000;
  const azar = (a, b) => a + Math.random() * (b - a);
  const uno = (lista) => lista[Math.floor(Math.random() * lista.length)];

  // Colores de luz (pueden pasar de 1: son más brillantes que el blanco)
  const ORO = [1.5, 0.95, 0.38];
  const CHAMPAN = [1.45, 1.15, 0.8];
  const MORADO = [0.82, 0.3, 1.6];
  const LILA = [1.1, 0.7, 1.65];
  const ROSA = [1.6, 0.42, 1.05];
  const BLANCO = [1.35, 1.3, 1.45];
  const PAREJAS = [[MORADO, ORO], [LILA, BLANCO], [ROSA, CHAMPAN], [MORADO, LILA], [ORO, CHAMPAN], [LILA, ROSA]];

  /* ── Sombreadores ── */
  const V_PANTALLA = `#version 300 es
  out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
  const V_CHISPA = `#version 300 es
  layout(location=0) in vec3 a; layout(location=1) in vec3 c; uniform vec2 res; uniform float esc, cam; out vec3 col;
  void main(){ col=c; vec2 p=vec2(a.x,a.y+cam)/res*2.-1.; gl_Position=vec4(p.x,-p.y,0.,1.); gl_PointSize=max(1.5,a.z*esc); }`;
  const F_CHISPA = `#version 300 es
  precision highp float; in vec3 col; uniform float fuerza; out vec4 o;
  void main(){ vec2 d=gl_PointCoord*2.-1.; o=vec4(col*fuerza*exp(-dot(d,d)*4.5),1.); }`;
  // Estela: lo del fotograma anterior, un poco más apagado y movido con la cámara
  const F_ESTELA = `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D tex; uniform float queda, sube; out vec4 o;
  void main(){ vec2 p=uv+vec2(0.,sube); vec3 c=p.y>1.||p.y<0.?vec3(0.):texture(tex,p).rgb; o=vec4(max(c*queda-.0015,0.),1.); }`;
  const F_COPIA = `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D tex; out vec4 o; void main(){ o=vec4(texture(tex,uv).rgb,1.); }`;
  const F_BORROSO = `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D tex; uniform vec2 paso; out vec4 o;
  void main(){ vec3 c=texture(tex,uv).rgb*.2270; vec2 a=paso*1.3846, b=paso*3.2308;
    c+=(texture(tex,uv+a).rgb+texture(tex,uv-a).rgb)*.3162+(texture(tex,uv+b).rgb+texture(tex,uv-b).rgb)*.0703; o=vec4(c,1.); }`;
  const F_ESCENA = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o;
  uniform vec2 res; uniform float cam, t; uniform vec4 campo; uniform vec3 destello; uniform vec4 sombra;
  uniform vec4 foco[6]; uniform vec3 tono[6];
  uniform sampler2D luz, brillo1, brillo2, noche, dia;
  float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float ruido(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  float nube(vec2 p){ return ruido(p)*.5+ruido(p*2.1+7.)*.28+ruido(p*4.3+3.)*.15; }
  void main(){
    vec2 p=vec2(uv.x,1.-uv.y)*res;
    float horizonte=campo.y+campo.w*.55;
    float v=clamp((p.y-cam*.55)/max(horizonte-cam*.55,1.),-.6,1.);
    vec3 c=mix(vec3(.010,.006,.034),vec3(.052,.020,.125),smoothstep(-.4,.55,v));
    c=mix(c,vec3(.20,.075,.30),smoothstep(.45,1.,v)*.85); c+=vec3(.20,.07,.09)*smoothstep(.78,1.,v)*.55;
    // estrellas
    vec2 q=vec2(p.x,p.y-cam*.3)/22.; vec2 k=floor(q); float s=h(k+3.1);
    if(s>.80){ vec2 e=fract(q)-vec2(h(k+1.7),h(k+9.2))*.8-.1; float b=pow((s-.80)*5.,3.); float par=.72+.28*sin(t*(1.+2.*h(k+5.))+s*90.);
      c+=vec3(.85,.82,1.)*(b*.9+.08)*par*exp(-dot(e,e)*(190.-90.*b))*(1.-smoothstep(.55,.98,v)); }
    // humo iluminado por las últimas explosiones
    float n=nube(vec2(p.x,p.y-cam)*.0075+vec2(t*.05,-t*.02));
    for(int i=0;i<6;i++){ vec2 d=(p-vec2(foco[i].x,foco[i].y+cam))/foco[i].w; c+=tono[i]*foco[i].z*exp(-dot(d,d)*1.6)*(.05+.34*n*n); }
    // luz de los fuegos
    vec2 w=uv; vec3 l=texture(luz,w).rgb*1.15+texture(brillo1,w).rgb*.85+texture(brillo2,w).rgb*.75;
    c+=(1.-exp(-l*1.25))*1.04;
    // campo
    vec2 u=(p-campo.xy)/campo.zw;
    if(u.y>0.){
      vec2 uc=vec2(u.x,min(u.y,.999)); vec4 a=texture(noche,uc); vec3 d=texture(dia,uc).rgb; float pi=smoothstep(.56,.66,u.y);
      float som=sombra.z*exp(-pow((p.x-sombra.x)/sombra.w,2.)*2.2-pow((p.y-sombra.y)/(sombra.w*.24),2.)*2.2);
      c=c*(1.-a.a)+(a.rgb*(1.+.25*pi)+d*destello)*(1.-som);
    }
    for(int i=0;i<2;i++){ vec2 g=(u-vec2(i==0?.2136:.7864,.060))*vec2(campo.z,campo.w)/campo.w; float r=length(g); c+=vec3(1.,.86,.68)*(.018/(r*r*9.+.035)*.5+.16*exp(-r*5.))*exp(-r*1.6); }
    vec2 z=uv-.5; c*=1.-dot(z,z)*.55;
    c+=(h(p+fract(t))-.5)/170.;
    o=vec4(c,1.);
  }`;
  const V_BALON = `#version 300 es
  uniform vec2 res; uniform vec4 b; uniform float cuadro; out vec2 uv;
  void main(){ vec2 e=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 p=(b.xy+(e-.5)*b.z)/res*2.-1.; float f=mod(floor(cuadro),16.);
    uv=(vec2(mod(f,4.),floor(f/4.))+e)/4.; gl_Position=vec4(p.x,-p.y,0.,1.); }`;
  const F_BALON = `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D tex; uniform vec3 destello; uniform vec4 b; out vec4 o;
  void main(){ vec4 c=texture(tex,uv); o=vec4(c.rgb*(1.+destello*.5),c.a)*b.w; }`;

  const imagen = (n) => new Promise((ok, mal) => {
    const im = new Image();
    im.onload = () => (im.decode ? im.decode().then(() => ok(im), () => ok(im)) : ok(im));
    im.onerror = mal;
    im.src = RUTA + n + ".webp";
  });

  /* ── Sonido (sintetizado, sin archivos) ── */
  function crearSonido() {
    let ac = null;
    let salida = null;
    let ruidoBuf = null;
    function preparar() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      salida = ac.createDynamicsCompressor();
      salida.connect(ac.destination);
      ruidoBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = ruidoBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    }
    function rafaga(cuando, dura, vol, f0, f1, tipo) {
      const n = ac.createBufferSource();
      n.buffer = ruidoBuf;
      n.loop = true;
      const f = ac.createBiquadFilter();
      f.type = tipo || "lowpass";
      f.frequency.setValueAtTime(f0, cuando);
      f.frequency.exponentialRampToValueAtTime(f1, cuando + dura);
      const g = ac.createGain();
      g.gain.setValueAtTime(vol, cuando);
      g.gain.exponentialRampToValueAtTime(0.0008, cuando + dura);
      n.connect(f).connect(g).connect(salida);
      n.start(cuando, Math.random());
      n.stop(cuando + dura);
    }
    function tono(cuando, dura, vol, f0, f1) {
      const s = ac.createOscillator();
      s.frequency.setValueAtTime(f0, cuando);
      s.frequency.exponentialRampToValueAtTime(f1, cuando + dura);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0008, cuando);
      g.gain.linearRampToValueAtTime(vol, cuando + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, cuando + dura);
      s.connect(g).connect(salida);
      s.start(cuando);
      s.stop(cuando + dura);
    }
    const s = {
      activo: false,
      poner(si) {
        if (si && !ac && !preparar()) return false;
        s.activo = si;
        if (ac) (si ? ac.resume() : ac.suspend());
        return si;
      },
      chut() { if (!s.activo) return; const t = ac.currentTime; tono(t, 0.16, 0.8, 170, 48); rafaga(t, 0.07, 0.4, 2600, 500); },
      silbido(dura) { if (!s.activo) return; tono(ac.currentTime + 0.05, dura, 0.035, 700, 1900); },
      trueno(fuerza) {
        if (!s.activo) return;
        const t = ac.currentTime + 0.06;
        rafaga(t, 1.5, 0.75 * fuerza, 1100, 60);
        tono(t, 0.6, 0.7 * fuerza, 92, 34);
        for (let i = 0; i < 16; i++) rafaga(t + 0.35 + Math.random() * 1.1, 0.03, 0.07 * fuerza, 5200, 2600, "highpass");
      },
      cerrar() { s.activo = false; if (ac) ac.close(); ac = null; },
    };
    return s;
  }

  window.FFSP_Fuegos = async function (canvas, opciones) {
    const op = Object.assign({ balon: false, solo: false, altoCampo: 0.5 }, opciones);
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("sin WebGL2");
    const [imNoche, imDia, imBalon] = await Promise.all([imagen("campo-noche"), imagen("campo-destello"), op.balon ? imagen("balon") : null]);

    const coma = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
    function programa(v, f) {
      const p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([tipo, src]) => {
        const s = gl.createShader(tipo);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      });
      gl.linkProgram(p);
      const u = {};
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
        const n = gl.getActiveUniform(p, i).name.replace("[0]", "");
        u[n] = gl.getUniformLocation(p, n);
      }
      return { p, u };
    }
    const P = {
      chispa: programa(V_CHISPA, F_CHISPA), estela: programa(V_PANTALLA, F_ESTELA), copia: programa(V_PANTALLA, F_COPIA),
      borroso: programa(V_PANTALLA, F_BORROSO), escena: programa(V_PANTALLA, F_ESCENA), balon: programa(V_BALON, F_BALON),
    };
    function textura(im) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    const tNoche = textura(imNoche);
    const tDia = textura(imDia);
    const tBalon = imBalon ? textura(imBalon) : null;
    const vacio = gl.createVertexArray();
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    const datos = new Float32Array(MAX * 6);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, datos.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);

    function lienzo(w, h) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      if (coma) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return { t, f, w, h };
    }

    /* ── Medidas ── */
    let W = 0;
    let H = 0;
    let calidad = 1;
    let L = null;
    const campo = { x: 0, y: 0, w: 0, h: 0 };
    const balon = { estado: op.balon ? "quieto" : "no", x: 0, y: 0, d: 0, esc: 1, giro: 0, t: 0 };
    const sueloBalon = () => campo.y + campo.h * 0.955;
    function medir() {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.7) * calidad;
      const cw = Math.round(w * dpr);
      const ch = Math.round(h * dpr);
      if (L && cw === canvas.width && ch === canvas.height) return;
      W = w; H = h;
      canvas.width = cw;
      canvas.height = ch;
      // El campo cubre todo el ancho y, en móvil, la parte de abajo
      const prop = imNoche.width / imNoche.height;
      campo.h = Math.max(h * op.altoCampo, w / prop);
      campo.w = campo.h * prop;
      campo.x = (w - campo.w) / 2;
      campo.y = h - campo.h;
      balon.d = Math.max(78, Math.min(128, campo.w * 0.066));
      if (balon.estado === "quieto") { balon.x = w / 2; balon.y = sueloBalon() - balon.d * 0.47; }
      if (L) Object.values(L).forEach((b) => { gl.deleteTexture(b.t); gl.deleteFramebuffer(b.f); });
      const m = (n) => [Math.max(2, Math.round(cw / n)), Math.max(2, Math.round(ch / n))];
      L = { a: lienzo(cw, ch), b: lienzo(cw, ch), luz: lienzo(cw, ch), m1: lienzo(...m(4)), m2: lienzo(...m(4)), g1: lienzo(...m(14)), g2: lienzo(...m(14)) };
      if (op.alMedir) op.alMedir();
    }

    /* ── Chispas ── */
    let chispas = [];
    const cohetes = [];
    const focos = Array.from({ length: 6 }, () => ({ x: 0, y: 0, v: 0, r: 1, c: [0, 0, 0], sube: 0 }));
    let turno = 0;
    let cam = 0;
    let camMeta = 0;
    let t = 0;
    const sonido = crearSonido();

    function chispa(x, y, vx, vy, c, tam, vida, freno, peso, extra) {
      if (chispas.length >= MAX) return null;
      const p = { x, y, vx, vy, c, tam, vida, max: vida, freno, peso, brilla: 0, fase: azar(0, 6.3), tx: 0, ty: 0, forma: 0, crepita: false };
      if (extra) Object.assign(p, extra);
      chispas.push(p);
      return p;
    }
    function iluminar(x, y, c, v, r) {
      const f = focos[turno++ % focos.length];
      Object.assign(f, { x, y, c, v: 0, sube: v, r });
    }
    // Dirección al azar sobre una esfera: así la explosión se ve con volumen
    function esfera() {
      const z = azar(-1, 1);
      const a = azar(0, Math.PI * 2);
      const s = Math.sqrt(1 - z * z);
      return [Math.cos(a) * s, Math.sin(a) * s];
    }
    const radio = () => Math.min(W * 0.46, H * 0.27, 330);

    function explotar(x, y, o) {
      o = Object.assign({ tipo: uno(["peonia", "peonia", "sauce", "anillo", "crepita"]), tam: 1, colores: uno(PAREJAS) }, o);
      const R = radio() * o.tam;
      const [c1, c2] = o.colores;
      const cuantas = Math.round(Math.min(1.25, 0.62 + W / 1500) * (0.55 + 0.45 * o.tam) * 190);
      const grano = 1.9 + Math.min(1, W / 1400);
      if (o.tipo === "sauce") {
        for (let i = 0; i < cuantas * 0.9; i++) {
          const [dx, dy] = esfera();
          const v = R * 1.45 * azar(0.55, 1.05);
          chispa(x, y, dx * v, dy * v - R * 0.15, Math.random() < 0.8 ? ORO : CHAMPAN, grano, azar(2, 3.3), 1.35, 74, { brilla: 0.75 });
        }
      } else {
        for (let i = 0; i < cuantas; i++) {
          const [dx, dy] = esfera();
          const v = R * 2.3 * azar(0.93, 1.05);
          chispa(x, y, dx * v, dy * v, c1, grano, azar(1.15, 2.1), 2.3, 46, { brilla: o.tipo === "crepita" ? 0.35 : 0.1, crepita: o.tipo === "crepita" && Math.random() < 0.55 });
        }
        if (o.tipo === "anillo") {
          const giro = azar(0, 3.14);
          const aplasta = azar(0.25, 0.5);
          for (let i = 0; i < 84; i++) {
            const a = (i / 84) * Math.PI * 2;
            const ex = Math.cos(a) * 1.32;
            const ey = Math.sin(a) * 1.32 * aplasta;
            const v = R * 2.3;
            chispa(x, y, (ex * Math.cos(giro) - ey * Math.sin(giro)) * v, (ex * Math.sin(giro) + ey * Math.cos(giro)) * v, c2, grano * 1.15, azar(1.3, 1.7), 2.3, 40);
          }
        } else {
          for (let i = 0; i < cuantas * 0.45; i++) {
            const [dx, dy] = esfera();
            const v = R * 1.15 * azar(0.8, 1.05);
            chispa(x, y, dx * v, dy * v, c2, grano, azar(0.9, 1.6), 2.3, 46);
          }
        }
      }
      iluminar(x, y, c1, 0.85 * o.tam, R * 1.9);
      sonido.trueno(Math.min(1, 0.35 + 0.5 * o.tam));
    }

    function lanzar(x, y, o) {
      o = o || {};
      const dura = o.dura || azar(0.75, 1.05);
      cohetes.push({ x0: x + azar(-0.06, 0.06) * W, y0: campo.y + campo.h * 0.55, x1: x, y1: y - (o.fijo ? 0 : cam), t: 0, dura, o });
      sonido.silbido(dura);
    }

    /* ── El balón ── */
    function chutar(x, y, alLlegar, dura) {
      if (balon.estado !== "quieto") return false;
      Object.assign(balon, { estado: "vuela", t: 0, dura: dura || 0.95, x0: balon.x, y0: balon.y, x1: x, y1: y, alLlegar, curva: azar(-0.07, 0.07) * W });
      for (let i = 0; i < 26; i++) chispa(balon.x + azar(-20, 20), sueloBalon(), azar(-130, 130), azar(-210, -30), [0.25, 0.5, 0.2], 1.7, azar(0.3, 0.6), 1.5, 520);
      sonido.chut();
      sonido.silbido(balon.dura);
      return true;
    }
    function balonNuevo() {
      Object.assign(balon, { estado: "cae", x: W / 2, y: -cam - balon.d, v: 0, esc: 1, botes: 0 });
    }
    function moverBalon(dt) {
      if (balon.estado === "vuela") {
        balon.t += dt;
        const xa = balon.x;
        const ya = balon.y;
        const u = Math.min(1, balon.t / balon.dura);
        const e = 1 - (1 - u) ** 2;
        balon.x = balon.x0 + (balon.x1 - balon.x0) * e + Math.sin(u * Math.PI) * balon.curva;
        balon.y = balon.y0 + (balon.y1 - balon.y0) * e;
        balon.esc = 1 - 0.8 * e;
        balon.giro += dt * 34;
        // Repartidas por todo el tramo recorrido: la estela sale continua
        for (let i = 0; i < 14; i++) {
          const k = (i + Math.random()) / 14;
          chispa(xa + (balon.x - xa) * k + azar(-1, 1) * balon.d * 0.2 * balon.esc, ya + (balon.y - ya) * k + balon.d * 0.2 * balon.esc, azar(-34, 34), azar(10, 130), uno([ORO, CHAMPAN, LILA]), 2, azar(0.3, 0.85), 1.2, 110, { brilla: 0.6 });
        }
        if (u >= 1) { balon.estado = "fuera"; balon.alLlegar(balon.x1, balon.y1); }
      } else if (balon.estado === "cae") {
        const suelo = sueloBalon() - balon.d * 0.47;
        balon.v += 3000 * dt;
        balon.y += balon.v * dt;
        balon.giro += dt * 9;
        if (balon.y > suelo) {
          balon.y = suelo;
          balon.v *= -0.46;
          if (++balon.botes > 3 || Math.abs(balon.v) < 120) balon.estado = "quieto";
        }
      }
    }

    /* ── Las chispas dibujan un texto ── */
    let escrito = null;
    // Al girar el móvil, el texto se va a su nuevo sitio
    function recolocar(x, y, ancho) {
      if (!escrito) return;
      const k = ancho / escrito.ancho;
      chispas.forEach((p) => {
        if (!p.forma) return;
        p.tx = x + (p.tx - escrito.x) * k;
        p.ty = y + (p.ty - escrito.y) * k;
      });
      escrito = { x, y, ancho };
    }
    async function formar(texto, x, y, ancho) {
      await document.fonts.load("900 200px Unbounded", texto).catch(() => {});
      const c = document.createElement("canvas");
      const g = c.getContext("2d", { willReadFrequently: true });
      const fuente = "900 200px Unbounded, sans-serif";
      g.font = fuente;
      const letras = [...texto].map((ch) => ({ ch, w: g.measureText(ch).width * 0.95 }));
      c.width = Math.ceil(letras.reduce((s, l) => s + l.w, 0)) + 24;
      c.height = 210;
      g.font = fuente;
      g.textBaseline = "alphabetic";
      let cx = 8;
      letras.forEach((l) => { g.fillText(l.ch, cx, 178); cx += l.w; });
      const { data } = g.getImageData(0, 0, c.width, c.height);
      const puntos = [];
      const escala = ancho / c.width;
      const paso = Math.max(3.4, Math.min(5.2, 2.75 / escala));
      for (let py = 0; py < c.height; py += paso) {
        for (let px = 0; px < c.width; px += paso) {
          if (data[(Math.floor(py) * c.width + Math.floor(px)) * 4 + 3] > 128) puntos.push([px + azar(-0.3, 0.3) * paso, py + azar(-0.3, 0.3) * paso]);
        }
      }
      escrito = { x, y, ancho };
      const R = radio() * 1.5;
      puntos.forEach(([px, py]) => {
        const [dx, dy] = esfera();
        const v = R * 2.1 * azar(0.3, 1.08);
        const k = Math.min(1, Math.max(0, (py - 32) / 146));
        const col = [1.0 - 0.42 * k, 0.64 - 0.38 * k, 0.2 + 0.85 * k];
        chispa(x, y, dx * v, dy * v, col, 2.5, 1e9, 2.1, 30, { forma: azar(0.55, 1.15), tx: x + (px - c.width / 2) * escala, ty: y + (py - 105) * escala, brilla: 0.45, nace: t });
      });
    }

    /* ── Un paso de simulación ── */
    let auto = null;
    function paso(dt) {
      t += dt;
      const antes = cam;
      cam += (camMeta - cam) * (1 - Math.exp(-dt * 3.4));
      moverBalon(dt);
      for (let i = cohetes.length - 1; i >= 0; i--) {
        const c = cohetes[i];
        c.t += dt;
        const u = Math.min(1, c.t / c.dura);
        const e = 1 - (1 - u) ** 1.8;
        const x = c.x0 + (c.x1 - c.x0) * e;
        const y = c.y0 + (c.y1 - c.y0) * e;
        for (let k = 0; k < 4; k++) chispa((c.x || x) + (x - (c.x || x)) * (k / 4), (c.y || y) + (y - (c.y || y)) * (k / 4), azar(-14, 14), azar(20, 90), CHAMPAN, 1.8, azar(0.2, 0.55), 1.2, 60, { brilla: 0.5 });
        c.x = x;
        c.y = y;
        if (u >= 1) { cohetes.splice(i, 1); explotar(x, y, c.o); }
      }
      if (auto) {
        auto.falta -= dt;
        if (auto.falta <= 0) {
          auto.falta = azar(...auto.cada);
          const lado = Math.random() < 0.5 ? azar(0.1, 0.36) : azar(0.64, 0.9);
          lanzar((auto.centro ? azar(0.14, 0.86) : lado) * W, azar(...auto.alto) * H, { tam: azar(...auto.tam) });
        }
      }
      let vivas = 0;
      const nuevas = [];
      for (let i = 0; i < chispas.length; i++) {
        const p = chispas[i];
        p.vida -= dt;
        if (p.vida <= 0) {
          if (p.crepita) for (let k = 0; k < 3; k++) nuevas.push([p.x, p.y, azar(-70, 70), azar(-70, 70)]);
          continue;
        }
        if (p.forma && t - p.nace > p.forma) {
          const edad = t - p.nace - p.forma;
          const k = Math.min(60, 10 + edad * 46);
          const f = 2 * Math.sqrt(k) * 0.82;
          p.vx += ((p.tx - p.x) * k - p.vx * f) * dt;
          p.vy += ((p.ty - p.y) * k - p.vy * f) * dt;
        } else {
          const fr = Math.exp(-p.freno * dt);
          p.vx *= fr;
          p.vy = p.vy * fr + p.peso * dt;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        chispas[vivas++] = p;
      }
      chispas.length = vivas;
      nuevas.forEach(([x, y, vx, vy]) => chispa(x, y, vx, vy, BLANCO, 2.2, azar(0.1, 0.34), 3, 20, { brilla: 1 }));
      focos.forEach((f) => {
        const s = f.sube * (1 - Math.exp(-dt * 16));
        f.sube -= s;
        f.v = (f.v + s) * Math.exp(-dt * 1.7);
      });
      return cam - antes;
    }

    /* ── Dibujo ── */
    const pantalla = (prog, destino) => {
      gl.useProgram(prog.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, destino ? destino.f : null);
      gl.viewport(0, 0, destino ? destino.w : canvas.width, destino ? destino.h : canvas.height);
      gl.bindVertexArray(vacio);
    };
    const poner = (prog, nombre, tex, n) => {
      gl.activeTexture(gl.TEXTURE0 + n);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(prog.u[nombre], n);
    };
    function cargarChispas() {
      let n = 0;
      chispas.forEach((p) => {
        const queda = p.max > 1e6 ? 1 : Math.min(1, (p.vida / p.max) * 1.7);
        const b = queda * (1 - p.brilla * (0.5 + 0.5 * Math.sin(t * 27 + p.fase * 9)));
        // Nacen casi blancas y toman su color al enfriarse
        const calor = p.max > 1e6 ? 0 : Math.max(0, 1 - (p.max - p.vida) * 4.5) * 0.9;
        datos[n++] = p.x; datos[n++] = p.y; datos[n++] = p.tam * (0.75 + 0.35 * queda);
        datos[n++] = (p.c[0] + calor) * b; datos[n++] = (p.c[1] + calor) * b; datos[n++] = (p.c[2] + calor) * b;
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, datos.subarray(0, n));
    }
    function pintarChispas(destino, fuerza, tam) {
      gl.useProgram(P.chispa.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, destino.f);
      gl.viewport(0, 0, destino.w, destino.h);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform2f(P.chispa.u.res, W, H);
      gl.uniform1f(P.chispa.u.cam, cam);
      gl.uniform1f(P.chispa.u.esc, (canvas.width / W) * tam);
      gl.uniform1f(P.chispa.u.fuerza, fuerza);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.POINTS, 0, chispas.length);
      gl.disable(gl.BLEND);
    }
    function estela(dt, sube) {
      pantalla(P.estela, L.b);
      poner(P.estela, "tex", L.a.t, 0);
      gl.uniform1f(P.estela.u.queda, Math.exp(-dt * 4.6));
      gl.uniform1f(P.estela.u.sube, sube / H);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      cargarChispas();
      pintarChispas(L.b, Math.min(1, dt * 11), 1.5);
      [L.a, L.b] = [L.b, L.a];
    }
    function pintar() {
      pantalla(P.copia, L.luz);
      poner(P.copia, "tex", L.a.t, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      pintarChispas(L.luz, 1, 2.1);
      const borrar = (de, a, x, y) => {
        pantalla(P.borroso, a);
        poner(P.borroso, "tex", de.t, 0);
        gl.uniform2f(P.borroso.u.paso, x / de.w, y / de.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      borrar(L.luz, L.m2, 2, 2); borrar(L.m2, L.m1, 1, 0); borrar(L.m1, L.m2, 0, 1);
      borrar(L.m2, L.g2, 1.5, 1.5); borrar(L.g2, L.g1, 1, 0); borrar(L.g1, L.g2, 0, 1); borrar(L.g2, L.g1, 2, 0); borrar(L.g1, L.g2, 0, 2);

      const S = P.escena;
      pantalla(S, null);
      poner(S, "luz", L.luz.t, 0); poner(S, "brillo1", L.m2.t, 1); poner(S, "brillo2", L.g2.t, 2); poner(S, "noche", tNoche, 3); poner(S, "dia", tDia, 4);
      gl.uniform2f(S.u.res, W, H);
      gl.uniform1f(S.u.cam, cam);
      gl.uniform1f(S.u.t, t % 600);
      gl.uniform4f(S.u.campo, campo.x, campo.y + cam, campo.w, campo.h);
      const d = [0, 0, 0];
      const fv = new Float32Array(24);
      const fc = new Float32Array(18);
      focos.forEach((f, i) => {
        fv.set([f.x, f.y, f.v, f.r], i * 4);
        fc.set(f.c, i * 3);
        for (let k = 0; k < 3; k++) d[k] += f.c[k] * f.v * 0.62;
      });
      gl.uniform4fv(S.u.foco, fv);
      gl.uniform3fv(S.u.tono, fc);
      gl.uniform3f(S.u.destello, ...d.map((v) => Math.min(1.1, v)));
      const alto = Math.max(0, 1 - (sueloBalon() - balon.y - balon.d * 0.47) / (balon.d * 3));
      gl.uniform4f(S.u.sombra, balon.x, sueloBalon() + cam - 2, balon.estado === "quieto" || balon.estado === "cae" || balon.estado === "vuela" ? 0.85 * alto : 0, balon.d * (0.62 + 0.3 * (1 - alto)));
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (tBalon && balon.estado !== "fuera" && balon.estado !== "no") {
        gl.useProgram(P.balon.p);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        poner(P.balon, "tex", tBalon, 0);
        gl.uniform2f(P.balon.u.res, W, H);
        gl.uniform4f(P.balon.u.b, balon.x, balon.y + cam, balon.d * balon.esc * 1.13, 1);
        gl.uniform1f(P.balon.u.cuadro, balon.giro);
        gl.uniform3f(P.balon.u.destello, ...d);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disable(gl.BLEND);
      }
    }

    /* ── Bucle ── */
    let pedido = 0;
    let antes = 0;
    let cuadros = 0;
    let tiempo = 0;
    let otraTalla = false;
    function avanzar(dt) {
      const n = Math.max(1, Math.ceil(dt / 0.0334));
      for (let i = 0; i < n; i++) estela(dt / n, paso(dt / n));
      pintar();
    }
    function bucle(ms) {
      pedido = requestAnimationFrame(bucle);
      const real = (ms - antes) / 1000;
      antes = ms;
      if (gl.isContextLost()) return;
      // Si el aparato va justo, baja la resolución. Cambiar el tamaño borra el
      // lienzo: se hace siempre antes de dibujar, para que no parpadee.
      if (real < 1) { cuadros++; tiempo += real; }
      if (cuadros >= 45 || tiempo > 1.5) {
        const medio = tiempo / cuadros;
        if (medio > 0.024 && calidad > 0.42) { calidad = Math.max(0.4, calidad * (medio > 0.05 ? 0.6 : 0.8)); otraTalla = true; }
        cuadros = tiempo = 0;
      }
      if (otraTalla) { otraTalla = false; medir(); }
      avanzar(Math.min(0.1, Math.max(0.001, real)));
    }

    medir();
    const obs = new ResizeObserver(() => {
      if (pedido) otraTalla = true;
      else { medir(); pintar(); }
    });
    obs.observe(canvas);
    const api = {
      balon, sonido, lanzar, explotar, chutar, balonNuevo, formar, recolocar, avanzar,
      ancho: () => W, alto: () => H,
      camara(v) { camMeta = v; },
      // Sitio del balón en el césped
      donde: () => ({ x: W / 2, y: sueloBalon() - balon.d * 0.47, d: balon.d }),
      automatico(o) { auto = o ? Object.assign({ falta: 0.2, cada: [0.9, 1.9], alto: [0.1, 0.34], tam: [0.45, 0.8], centro: true }, o) : null; },
      arrancar() { if (!pedido) { antes = performance.now(); pedido = requestAnimationFrame(bucle); } },
      parar() { cancelAnimationFrame(pedido); pedido = 0; },
      cerrar() {
        api.parar();
        obs.disconnect();
        sonido.cerrar();
        const fuera = gl.getExtension("WEBGL_lose_context");
        if (fuera) fuera.loseContext();
      },
    };
    canvas.fuegos = api;
    return api;
  };
})();
