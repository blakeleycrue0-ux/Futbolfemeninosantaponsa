/*
  Año Nuevo en la portada, del 1 al 6 de enero de 2027. El 7 se quita solo.
  - Al entrar: campo de noche, se chuta el balón al cielo y estalla en fuegos
    artificiales; con el último chut las chispas escriben el año.
  - Debajo de la portada: una franja con fuegos y un botón para repetirlo.
  Para probarlo fuera de fecha, o para que vuelva a salir: ?fiesta=1
  El dibujo está en assets/js/fuegos.js.
*/
(function () {
  const ANIO = 2027;
  const forzado = /[?&]fiesta=1/.test(location.search);
  const hoy = new Date();
  const enFecha = hoy.getFullYear() === ANIO && hoy.getMonth() === 0 && hoy.getDate() <= 6;
  const portada = document.querySelector(".h-hero");
  if (!portada || !(enFecha || forzado)) return;

  const CLAVE = "ffsp_fiesta_vista";
  const CHUTES = 3;
  const PISTAS = ["Toca el balón", "¡Qué chut! Otra vez", "La última, ¡con todas tus fuerzas!"];
  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));

  function cargar(tipo, atributos) {
    return new Promise((ok, mal) => {
      const el = Object.assign(document.createElement(tipo), atributos);
      el.onload = ok;
      el.onerror = mal;
      document.head.appendChild(el);
    });
  }
  const estilos = cargar("link", { rel: "stylesheet", href: "assets/css/ano-nuevo.css" });
  let motor = null;
  const conMotor = () => (motor = motor || cargar("script", { src: "assets/js/fuegos.js" }));

  // Con "reducir movimiento" no hay animación: se dibuja el momento final.
  const adelantar = (f, segundos) => f.avanzar(segundos);

  /* ── La experiencia a pantalla completa ── */
  async function fiesta() {
    if (document.querySelector(".fiesta")) return false;
    await Promise.all([estilos, conMotor()]);
    const raiz = document.createElement("div");
    raiz.className = "fiesta";
    raiz.tabIndex = -1;
    raiz.setAttribute("role", "dialog");
    raiz.setAttribute("aria-modal", "true");
    raiz.setAttribute("aria-label", "Felicitación de Año Nuevo del club");
    raiz.innerHTML = `
      <canvas class="fiesta__cielo" aria-hidden="true"></canvas>
      <div class="fiesta__inicio">
        <p class="fiesta__titulo">Estrena el ${ANIO}</p>
        <p class="fiesta__pista" aria-live="polite">${PISTAS[0]}</p>
      </div>
      <button type="button" class="fiesta__balon" aria-label="Chutar el balón"></button>
      <div class="fiesta__final" hidden>
        <h2 class="fiesta__oculto">Feliz ${ANIO}</h2>
        <p class="fiesta__lema">Feliz año nuevo</p>
        <p class="fiesta__texto">Que este año te traiga salud, ilusión y muchas tardes de fútbol. Gracias por empezarlo con este club.</p>
        <button type="button" class="fiesta__entrar">Entrar en la web</button>
      </div>
      <button type="button" class="fiesta__sonido" aria-pressed="false">Poner sonido</button>
      <button type="button" class="fiesta__cerrar" aria-label="Cerrar">✕</button>`;
    const $ = (n) => raiz.querySelector(".fiesta__" + n);
    const cielo = $("cielo");
    document.body.appendChild(raiz);

    // Si el aparato no puede con ello o tarda demasiado, la web sigue como siempre.
    let f;
    try {
      const preparado = window.FFSP_Fuegos(cielo, { balon: !quieto, alMedir: () => { if (f) colocar(); } });
      f = await Promise.race([preparado, espera(9000)]);
      if (!f) { preparado.then((x) => x.cerrar(), () => {}); throw new Error("tarda demasiado"); }
    } catch (e) {
      raiz.remove();
      return false;
    }

    const html = document.documentElement;
    const anterior = document.activeElement;
    const barra = window.innerWidth - html.clientWidth;
    html.style.overflow = "hidden";
    if (barra > 0) document.body.style.paddingRight = barra + "px";

    let cerrado = false;
    let acabada = false;
    let chutes = 0;
    let conTeclado = false;
    let alCerrar;
    const fin = new Promise((r) => { alCerrar = r; });
    const balon = $("balon");
    const pista = $("pista");
    const enfocar = (el) => (conTeclado ? el : raiz).focus({ preventScroll: true });
    const pausa = async (ms) => { await espera(ms); return cerrado; };

    function cerrar() {
      if (cerrado) return;
      cerrado = true;
      document.removeEventListener("keydown", teclas, true);
      raiz.classList.remove("visible");
      html.style.overflow = "";
      document.body.style.paddingRight = "";
      setTimeout(() => { f.cerrar(); raiz.remove(); }, 480);
      if (anterior && anterior.focus) anterior.focus({ preventScroll: true });
      alCerrar(true);
    }

    function teclas(e) {
      conTeclado = true;
      if (e.key === "Escape") { e.preventDefault(); cerrar(); return; }
      if (e.key !== "Tab") return;
      const focos = [...raiz.querySelectorAll("button")].filter((b) => b.offsetParent && !b.disabled);
      const i = focos.indexOf(document.activeElement);
      e.preventDefault();
      focos[(i + (e.shiftKey ? -1 : 1) + focos.length) % focos.length].focus();
    }

    // Al final la cámara se queda algo levantada, con la portería abajo
    const ALZA = 0.2;
    const sitioAnio = (W, H) => ({ x: W / 2, y: H * (H < 480 ? 0.24 : 0.27), ancho: Math.min(W * 0.86, H * 0.95, 860) });

    function colocar() {
      const b = f.donde();
      const lado = Math.max(110, b.d * 1.5);
      Object.assign(balon.style, { width: lado + "px", height: lado + "px", left: b.x - lado / 2 + "px", top: b.y - lado / 2 + "px" });
      if (!acabada) return;
      const H = f.alto();
      const s = sitioAnio(f.ancho(), H);
      f.camara(H * ALZA);
      f.recolocar(s.x, s.y - H * ALZA, s.ancho);
    }

    function chutar() {
      if (acabada || cerrado || f.balon.estado !== "quieto") return;
      chutes++;
      balon.disabled = true;
      if (navigator.vibrate) navigator.vibrate(20);
      const W = f.ancho();
      const H = f.alto();
      if (chutes >= CHUTES) { ultimo(W, H); return; }
      const sube = H * 0.2;
      f.camara(sube);
      raiz.dataset.paso = "vuelo";
      f.chutar(W * (chutes === 1 ? 0.5 : 0.42), H * 0.27 - sube, async (x, y) => {
        if (chutes === 1) f.explotar(x, y, { tipo: "anillo", tam: 1.12, colores: [[0.82, 0.3, 1.6], [1.5, 0.95, 0.38]] });
        else {
          f.explotar(x, y, { tipo: "sauce", tam: 1.1 });
          f.lanzar(W * 0.78, H * 0.16, { tam: 0.72, tipo: "crepita" });
          f.lanzar(W * 0.16, H * 0.14, { tam: 0.6, tipo: "peonia" });
        }
        if (await pausa(650)) return;
        f.camara(0);
        if (await pausa(450)) return;
        f.balonNuevo();
        pista.textContent = PISTAS[chutes];
        raiz.dataset.paso = "chut";
        if (await pausa(850)) return;
        balon.disabled = false;
        if (conTeclado) balon.focus({ preventScroll: true });
      }, 0.95);
    }

    async function ultimo(W, H) {
      acabada = true;
      raiz.dataset.paso = "final";
      const sube = H * ALZA;
      f.automatico(null);
      const s = sitioAnio(W, H);
      f.camara(sube);
      f.chutar(s.x, s.y - sube, async (x, y) => {
        f.explotar(x, y, { tipo: "peonia", tam: 1.35, colores: [[1.1, 0.7, 1.65], [1.5, 0.95, 0.38]] });
        f.formar(String(ANIO), x, y, s.ancho);
        if (navigator.vibrate) navigator.vibrate([30, 50, 90]);
        if (await pausa(1500)) return;
        [[0.13, 0.12], [0.87, 0.1], [0.16, 0.78], [0.84, 0.76]].forEach(([a, b], i) => setTimeout(() => { if (!cerrado) f.lanzar(a * W, b * H, { tam: b < 0.5 ? 0.6 : 0.4 }); }, i * 330));
        mostrarFinal();
        if (await pausa(2600)) return;
        f.automatico({ cada: [1.3, 2.6], alto: [0.05, 0.16], tam: [0.34, 0.56], centro: false });
      }, 1.25);
    }

    function mostrarFinal() {
      const final = $("final");
      $("inicio").hidden = true;
      balon.hidden = true;
      final.hidden = false;
      void final.offsetWidth;
      final.classList.add("visible");
      enfocar($("entrar"));
    }

    $("cerrar").addEventListener("click", cerrar);
    $("entrar").addEventListener("click", cerrar);
    balon.addEventListener("click", chutar);
    // Tocar el cielo lanza un cohete justo ahí
    cielo.addEventListener("click", (e) => { if (!quieto) f.lanzar(e.clientX, Math.min(e.clientY, f.alto() * 0.62), { tam: 0.6, dura: 0.7 }); });
    const sonido = $("sonido");
    sonido.addEventListener("click", () => {
      const si = f.sonido.poner(!f.sonido.activo);
      sonido.setAttribute("aria-pressed", String(si));
      sonido.textContent = si ? "Quitar sonido" : "Poner sonido";
    });
    document.addEventListener("keydown", teclas, true);

    if (quieto) {
      acabada = true;
      sonido.hidden = true;
      const W = f.ancho();
      const H = f.alto();
      const s = sitioAnio(W, H);
      f.camara(H * ALZA);
      adelantar(f, 3);
      await f.formar(String(ANIO), s.x, s.y - H * ALZA, s.ancho);
      adelantar(f, 3);
      f.explotar(W * 0.14, H * 0.12 - H * ALZA, { tam: 0.6, tipo: "peonia" });
      f.explotar(W * 0.86, H * 0.1 - H * ALZA, { tam: 0.6, tipo: "sauce" });
      adelantar(f, 0.6);
      mostrarFinal();
    } else {
      f.arrancar();
      f.automatico({ cada: [2.2, 3.6], alto: [0.34, 0.5], tam: [0.2, 0.3] });
      colocar();
    }
    raiz.classList.add("visible");
    enfocar(quieto ? $("entrar") : balon);
    const visto = await fin;
    try { localStorage.setItem(CLAVE, String(ANIO)); } catch (e) { /* modo privado: volverá a salir */ }
    return visto;
  }

  function toca() {
    if (forzado) return true;
    try { return localStorage.getItem(CLAVE) !== String(ANIO); } catch (e) { return false; }
  }

  /* ── La franja de la portada ── */
  function franja() {
    const s = document.createElement("section");
    s.className = "ano";
    s.innerHTML = `
      <canvas class="ano__cielo" aria-hidden="true"></canvas>
      <div class="ano__texto">
        <h2 class="ano__titulo">Feliz ${ANIO}</h2>
        <p class="ano__mensaje">Gracias por un año entero a nuestro lado. Este también lo jugamos en equipo.</p>
        <button type="button" class="btn btn-ghost-light">Ver los fuegos</button>
      </div>`;
    portada.after(s);
    const cielo = s.querySelector("canvas");
    let f = null;
    let visible = false;
    let ocupado = false;
    async function encender() {
      if (ocupado || !visible || document.querySelector(".fiesta")) return;
      if (f) { f.arrancar(); return; }
      ocupado = true;
      try {
        await conMotor();
        f = await window.FFSP_Fuegos(cielo, { altoCampo: 0.46 });
        cielo.classList.add("visible");
        if (quieto) {
          f.explotar(f.ancho() * 0.2, f.alto() * 0.24, { tam: 0.8, tipo: "peonia" });
          f.explotar(f.ancho() * 0.82, f.alto() * 0.3, { tam: 0.8, tipo: "sauce" });
          adelantar(f, 0.7);
        } else {
          f.automatico({ cada: [0.8, 1.7], alto: [0.1, 0.4], tam: [0.5, 0.85], centro: false });
          if (visible) f.arrancar();
        }
      } catch (e) { /* sin fuegos: queda el fondo de noche con el texto */ }
      ocupado = false;
    }
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) encender();
      else if (f) f.parar();
    }, { rootMargin: "80px" }).observe(s);
    s.querySelector("button").addEventListener("click", async () => {
      if (f) f.parar();
      await fiesta().catch(() => false);
      if (!quieto) encender();
    });
    return encender;
  }

  const lista = estilos.then(franja);
  lista.catch(() => {});
  // La portada espera a esta promesa para no enseñar otro aviso encima.
  if (toca()) {
    window.FFSP_FIESTA = lista.then(async (encender) => {
      const vista = await fiesta();
      encender();
      return vista;
    }).catch(() => false);
  }
})();
