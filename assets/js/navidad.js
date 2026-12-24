/*
  Decoración de Navidad: nieve, luces, escena de regalos y, en la portada,
  el regalo que se abre a toques (assets/js/regalo.js).
  Se enciende el 1 de diciembre y se apaga sola el 7 de enero.
  Para verla fuera de temporada: añadir ?navidad=1 a la URL.
  Para que el regalo vuelva a salir solo: añadir ?regalo=1.
*/
(function () {
  const hoy = new Date();
  const mes = hoy.getMonth() + 1;
  const dia = hoy.getDate();
  const enTemporada = mes === 12 || (mes === 1 && dia <= 6);
  if (!enTemporada && !/[?&]navidad=1/.test(location.search)) return;

  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nuevoAnio = mes === 12 ? hoy.getFullYear() + 1 : hoy.getFullYear();

  function felicitacion() {
    if (mes === 1 && dia >= 5) {
      return {
        titulo: "Felices Reyes", mensaje: "Que Sus Majestades os traigan muchos goles. Nos vemos en el campo.",
        carta: ["Que Sus Majestades te traigan todo lo que has pedido, y algún gol también.", "Gracias por ser parte de este club. ¡Nos vemos en el campo!"],
      };
    }
    if (mes === 1 || dia >= 27) {
      return {
        titulo: "Feliz " + nuevoAnio, mensaje: "Gracias por un año entero a nuestro lado. El siguiente lo jugamos juntas.",
        carta: ["Que el año nuevo te traiga salud, ilusión y muchas tardes de fútbol.", "Gracias por ser parte de este club. ¡Nos vemos en el campo!"],
      };
    }
    return {
      titulo: "Feliz Navidad", mensaje: "A las jugadoras, a sus familias y a toda la gente que nos anima desde la grada: gracias. Este club sois vosotras.",
      carta: ["Te deseamos unos días de descanso, de risas y de estar con la gente que más quieres.", "Gracias por ser parte de este club. ¡Nos vemos en el campo!"],
    };
  }

  const azar = (a, b) => a + Math.random() * (b - a);

  /* ── Nieve y luces ── */
  function copoSprite(radio, desenfoque) {
    const lado = Math.ceil((radio + desenfoque) * 2);
    const c = document.createElement("canvas");
    c.width = c.height = lado;
    const g = c.getContext("2d");
    const r = lado / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    const nucleo = radio / (radio + desenfoque);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(nucleo * 0.55, "rgba(255,255,255,0.92)");
    grad.addColorStop(nucleo, "rgba(240,232,255,0.42)");
    grad.addColorStop(1, "rgba(240,232,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, lado, lado);
    return c;
  }

  const CAPAS = [
    { peso: 0.55, r: [0.7, 1.3], v: [14, 24], alfa: [0.35, 0.7], vaiven: 6, sprite: copoSprite(8, 5) },
    { peso: 0.36, r: [1.5, 2.8], v: [28, 46], alfa: [0.6, 0.95], vaiven: 14, sprite: copoSprite(12, 7) },
    { peso: 0.09, r: [5, 12], v: [58, 92], alfa: [0.1, 0.24], vaiven: 26, sprite: copoSprite(14, 26) },
  ];

  const escenarios = [];

  function crearEscenario(host, conLuces) {
    const canvas = document.createElement("canvas");
    canvas.className = "nav-nieve";
    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);
    const e = { canvas, ctx: canvas.getContext("2d"), conLuces, visible: false, copos: [], bombillas: [], w: 0, h: 0 };

    const medir = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h || (w === e.w && h === e.h)) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      e.w = w; e.h = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      e.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const total = Math.round(Math.min(190, (w * h) / 6200));
      e.copos = CAPAS.flatMap((capa) => Array.from({ length: Math.round(total * capa.peso) }, () => ({
        capa, x: azar(0, w), y: azar(0, h), r: azar(...capa.r), v: azar(...capa.v), a: azar(...capa.alfa),
        fase: azar(0, 6.28), ritmo: azar(0.25, 0.7),
      })));
      if (conLuces) colgarLuces(e);
      pintar(e, 0, performance.now() / 1000);
      canvas.classList.add("lista");
    };
    new ResizeObserver(medir).observe(host);
    new IntersectionObserver(([ent]) => { e.visible = ent.isIntersecting; }).observe(host);
    medir();
    escenarios.push(e);
  }

  const TONOS = [[255, 206, 128], [255, 226, 178], [205, 140, 255], [255, 206, 128], [255, 240, 214]];

  function colgarLuces(e) {
    const cab = document.getElementById("hdr");
    const techo = cab ? cab.offsetHeight - 3 : 0;
    const tramo = e.w < 700 ? 190 : 300;
    const n = Math.max(2, Math.round(e.w / tramo));
    const ancho = e.w / n;
    e.techo = techo;
    e.tramos = Array.from({ length: n }, (_, i) => ({ x: i * ancho, w: ancho, caida: 15 + ((i * 7) % 5) * 2 }));
    e.bombillas = [];
    let k = 0;
    e.tramos.forEach((t) => {
      const cuantas = e.w < 700 ? 5 : 7;
      for (let i = 0; i < cuantas; i++) {
        const u = (i + 0.5) / cuantas;
        const pendiente = (t.caida * 4 * (1 - 2 * u)) / t.w;
        e.bombillas.push({
          x: t.x + u * t.w, y: techo + t.caida * 4 * u * (1 - u), giro: Math.atan(pendiente) * 0.6,
          tono: TONOS[k++ % TONOS.length], fase: azar(0, 6.28), ritmo: azar(0.5, 1.3),
        });
      }
    });
  }

  function pintarLuces(e, t) {
    const { ctx } = e;
    ctx.strokeStyle = "rgba(20,12,30,0.95)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    e.tramos.forEach((s) => {
      ctx.moveTo(s.x, e.techo);
      ctx.quadraticCurveTo(s.x + s.w / 2, e.techo + s.caida * 2, s.x + s.w, e.techo);
    });
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 0.6;
    ctx.stroke();

    e.bombillas.forEach((b) => {
      const luz = quieto ? 0.9 : 0.72 + 0.28 * Math.sin(t * b.ritmo + b.fase);
      const [r, g, a] = b.tono;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.giro);
      ctx.globalCompositeOperation = "lighter";
      const halo = ctx.createRadialGradient(0, 9, 0, 0, 9, 34);
      halo.addColorStop(0, `rgba(${r},${g},${a},${0.5 * luz})`);
      halo.addColorStop(0.35, `rgba(${r},${g},${a},${0.14 * luz})`);
      halo.addColorStop(1, `rgba(${r},${g},${a},0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(-34, -25, 68, 68);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#1d1428";
      ctx.fillRect(-1.9, 0, 3.8, 4.6);
      const vidrio = ctx.createRadialGradient(-0.8, 8, 0.4, 0, 9, 6.4);
      vidrio.addColorStop(0, "rgba(255,255,255,1)");
      vidrio.addColorStop(0.45, `rgba(${Math.min(255, r + 20)},${Math.min(255, g + 26)},${Math.min(255, a + 40)},${0.75 + 0.25 * luz})`);
      vidrio.addColorStop(1, `rgba(${r},${g},${a},${0.55 + 0.25 * luz})`);
      ctx.fillStyle = vidrio;
      ctx.beginPath();
      ctx.moveTo(-2, 4.2);
      ctx.bezierCurveTo(-5.2, 7, -4.4, 12.4, 0, 14.6);
      ctx.bezierCurveTo(4.4, 12.4, 5.2, 7, 2, 4.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  function pintar(e, dt, t) {
    const { ctx, w, h } = e;
    ctx.clearRect(0, 0, w, h);
    const viento = Math.sin(t * 0.11) * 9 + 5;
    e.copos.forEach((c) => {
      c.y += c.v * dt;
      c.x += (viento * (c.v / 40) + Math.sin(t * c.ritmo + c.fase) * c.capa.vaiven) * dt;
      if (c.y > h + 14) { c.y = -14; c.x = azar(0, w); }
      if (c.x > w + 14) c.x = -14; else if (c.x < -14) c.x = w + 14;
      ctx.globalAlpha = c.a;
      ctx.drawImage(c.capa.sprite, c.x - c.r * 1.6, c.y - c.r * 1.6, c.r * 3.2, c.r * 3.2);
    });
    ctx.globalAlpha = 1;
    if (e.conLuces) pintarLuces(e, t);
  }

  let antes = 0;
  function bucle(ms) {
    const dt = Math.min(0.05, (ms - antes) / 1000);
    antes = ms;
    escenarios.forEach((e) => { if (e.visible) pintar(e, dt, ms / 1000); });
    requestAnimationFrame(bucle);
  }

  /* ── Nieve posada sobre las letras del título ── */
  function letras(titulo) {
    const cs = getComputedStyle(titulo);
    const mayus = cs.textTransform === "uppercase";
    const salida = [];
    const recorrido = document.createTreeWalker(titulo, NodeFilter.SHOW_TEXT);
    const rango = document.createRange();
    for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
      for (let i = 0; i < nodo.length; i++) {
        const ch = nodo.data[i];
        if (!ch.trim()) continue;
        rango.setStart(nodo, i);
        rango.setEnd(nodo, i + 1);
        const r = rango.getBoundingClientRect();
        if (r.width) salida.push({ ch: mayus ? ch.toLocaleUpperCase("es") : ch, r });
      }
    }
    return { cs, salida };
  }

  function ruido(x) {
    const f = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
    const i = Math.floor(x);
    const u = x - i;
    const s = u * u * (3 - 2 * u);
    return f(i) * (1 - s) + f(i + 1) * s;
  }

  // Media móvil: quita el escalonado de píxel en las letras curvas. Guarda
  // también la pendiente, porque en cuesta se sostiene menos nieve.
  function suavizar(tramo, radio) {
    const n = tramo.length;
    const ys = tramo.map((_, i) => {
      const k = Math.min(radio, i, n - 1 - i);
      let suma = 0;
      for (let j = i - k; j <= i + k; j++) suma += tramo[j][1];
      return suma / (2 * k + 1);
    });
    return tramo.map(([x], i) => {
      const a = Math.max(0, i - radio);
      const b = Math.min(n - 1, i + radio);
      return [x, ys[i], Math.abs(ys[b] - ys[a]) / (b - a)];
    });
  }

  // Devuelve los tramos de borde superior donde la nieve se sostendría:
  // el primer píxel sólido de cada columna, salvo en pendientes fuertes.
  function cornisas(titulo, escala, margen) {
    const { cs, salida } = letras(titulo);
    if (!salida.length) return null;
    const base = titulo.getBoundingClientRect();
    const px = parseFloat(cs.fontSize);
    const W = Math.ceil((base.width + margen * 2) * escala);
    const H = Math.ceil((base.height + margen * 2) * escala);
    const lineas = new Map();
    salida.forEach((l) => {
      const clave = Math.round(l.r.top);
      if (!lineas.has(clave)) lineas.set(clave, []);
      lineas.get(clave).push(l);
    });

    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    const tramos = [];
    lineas.forEach((linea) => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, W, H);
      g.setTransform(escala, 0, 0, escala, 0, 0);
      g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      g.textBaseline = "alphabetic";
      const m = g.measureText("H");
      linea.forEach(({ ch, r }) => {
        const asc = m.fontBoundingBoxAscent;
        const desc = m.fontBoundingBoxDescent;
        g.fillText(ch, r.left - base.left + margen, r.top - base.top + margen + asc * (r.height / (asc + desc)));
      });
      const { data } = g.getImageData(0, 0, W, H);
      let tramo = null;
      let previo = null;
      const cerrar = () => { if (tramo && tramo.length > px * escala * 0.07) tramos.push(suavizar(tramo, Math.ceil(px * escala * 0.035))); tramo = null; };
      for (let x = 0; x < W; x++) {
        let y = 0;
        while (y < H && data[(y * W + x) * 4 + 3] < 128) y++;
        if (y >= H) { cerrar(); previo = null; continue; }
        if (previo !== null && Math.abs(y - previo) > 1.25 + escala * 0.35) cerrar();
        if (!tramo) tramo = [];
        tramo.push([x, y]);
        previo = y;
      }
      cerrar();
    });
    return { tramos, W, H, px };
  }

  function nevarTitulo(titulo) {
    titulo.classList.add("nav-titulo");
    const canvas = document.createElement("canvas");
    canvas.className = "nav-cornisa";
    canvas.setAttribute("aria-hidden", "true");
    const margen = 28;
    let datos = null;
    let progreso = quieto ? 1 : 0;

    function dibujar() {
      const g = canvas.getContext("2d");
      const { tramos, W, H, px } = datos;
      const esc = W / (parseFloat(canvas.style.width) || W);
      g.clearRect(0, 0, W, H);
      const grosor = Math.min(px * 0.085, 13) * esc * progreso;
      if (grosor < 0.4) return;
      tramos.forEach((t, k) => {
        const n = t.length;
        const borde = Math.min(n / 2, px * esc * 0.09);
        const arriba = [];
        const abajo = [];
        t.forEach(([x, y, pendiente], i) => {
          const orilla = Math.min(1, Math.min(i, n - 1 - i) / borde);
          const perfil = Math.sqrt(1 - (1 - orilla) ** 2) / (1 + pendiente * 0.9);
          const u = x / (px * esc);
          const bulto = 0.62 + 0.55 * ruido(u * 3.1 + k) + 0.22 * ruido(u * 9 + k * 3);
          arriba.push([x, y - grosor * perfil * bulto]);
          abajo.push([x, y + grosor * perfil * (0.12 + 0.5 * ruido(u * 5.3 + k * 7) ** 2)]);
        });
        g.beginPath();
        arriba.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        for (let i = n - 1; i >= 0; i--) g.lineTo(abajo[i][0], abajo[i][1]);
        g.closePath();
        const yMin = Math.min(...arriba.map((p) => p[1]));
        const yMax = Math.max(...abajo.map((p) => p[1]));
        const luz = g.createLinearGradient(0, yMin, 0, yMax);
        luz.addColorStop(0, "#ffffff");
        luz.addColorStop(0.55, "#f6f1ff");
        luz.addColorStop(1, "#cdb9ea");
        g.save();
        g.shadowColor = "rgba(30,8,56,0.5)";
        g.shadowBlur = 5 * esc;
        g.shadowOffsetY = 2 * esc;
        g.fillStyle = luz;
        g.fill();
        g.restore();
      });
    }

    function preparar() {
      const escala = Math.min(window.devicePixelRatio || 1, 2);
      datos = cornisas(titulo, escala, margen);
      if (!datos) return;
      canvas.width = datos.W;
      canvas.height = datos.H;
      canvas.style.width = datos.W / escala + "px";
      canvas.style.height = datos.H / escala + "px";
      canvas.style.left = canvas.style.top = -margen + "px";
      if (!canvas.isConnected) titulo.appendChild(canvas);
      dibujar();
    }

    preparar();
    let ancho = titulo.clientWidth;
    new ResizeObserver(() => {
      if (titulo.clientWidth === ancho) return;
      ancho = titulo.clientWidth;
      preparar();
    }).observe(titulo);

    if (quieto) return;
    const inicio = performance.now() + 900;
    const DURACION = 9000;
    (function crecer(ms) {
      const u = Math.min(1, Math.max(0, (ms - inicio) / DURACION));
      progreso = 1 - (1 - u) ** 2.2;
      if (datos) dibujar();
      if (u < 1) requestAnimationFrame(crecer);
    })(performance.now());
  }

  /* ── Escena de regalos ── */
  function escena(enPortada) {
    const { titulo, mensaje } = felicitacion();
    const s = document.createElement("section");
    s.className = "nav-escena" + (enPortada ? "" : " nav-escena--pie");
    s.innerHTML = `
      <div class="nav-escena__texto">
        <h2 class="nav-escena__titulo">${titulo}</h2>
        ${enPortada ? `<p class="nav-escena__mensaje">${mensaje}</p>
        <button type="button" class="btn btn-ghost-light nav-escena__regalo">Abrir el regalo</button>` : ""}
      </div>
      <img class="nav-escena__foto" src="assets/img/navidad/regalos.webp" width="2400" height="900" alt="" loading="lazy">`;
    return s;
  }

  /* ── El regalo que se abre ── */
  // Sale solo una vez por felicitación (Navidad, Año Nuevo y Reyes) y se
  // puede repetir con el botón de la escena.
  const CLAVE = "ffsp_regalo_visto";
  function cargarUna(tipo, atributos) {
    return new Promise((ok, mal) => {
      const el = Object.assign(document.createElement(tipo), atributos);
      el.onload = ok;
      el.onerror = mal;
      document.head.appendChild(el);
    });
  }
  let piezasRegalo = null;
  async function abrirRegalo() {
    const textos = felicitacion();
    try {
      piezasRegalo = piezasRegalo || Promise.all([
        cargarUna("link", { rel: "stylesheet", href: "assets/css/regalo.css" }),
        cargarUna("script", { src: "assets/js/regalo.js" }),
      ]);
      await piezasRegalo;
      const visto = await window.FFSP_abrirRegalo(textos, (el) => crearEscenario(el, false));
      if (visto) localStorage.setItem(CLAVE, textos.titulo);
      return visto;
    } catch (e) {
      piezasRegalo = null;
      return false;
    }
  }
  function tocaRegalo() {
    if (!document.querySelector(".h-hero")) return false;
    if (/[?&]regalo=1/.test(location.search)) return true;
    try { return localStorage.getItem(CLAVE) !== felicitacion().titulo; } catch (e) { return false; }
  }

  function montar() {
    const portada = document.querySelector(".h-hero");
    const nueva = escena(!!portada);
    if (portada) portada.after(nueva);
    else document.querySelector(".site-footer").before(nueva);

    document.querySelectorAll(".h-hero, .hero--sub").forEach((el) => crearEscenario(el, true));
    crearEscenario(nueva, false);
    const boton = nueva.querySelector(".nav-escena__regalo");
    if (boton) boton.addEventListener("click", abrirRegalo);
    if (!quieto) requestAnimationFrame((ms) => { antes = ms; bucle(ms); });

    const titulos = document.querySelectorAll(".h-hero-title, .hero--sub .hero__title, .nav-escena__titulo");
    const fuentes = Array.from(titulos, (t) => {
      const cs = getComputedStyle(t);
      return document.fonts.load(`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, t.textContent);
    });
    Promise.all(fuentes).then(() => titulos.forEach(nevarTitulo));
  }

  const decorada = cargarUna("link", { rel: "stylesheet", href: "assets/css/navidad.css" }).then(montar);
  // La portada espera a esta promesa para no enseñar otro aviso encima.
  if (tocaRegalo()) window.FFSP_REGALO = decorada.then(abrirRegalo, () => false);
})();
