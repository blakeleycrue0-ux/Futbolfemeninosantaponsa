/*
  El regalo de Navidad de la portada: se toca la caja hasta que se abre,
  sale un sobre y dentro va la felicitación del club.
  Lo carga y lo lanza assets/js/navidad.js con window.FFSP_abrirRegalo().
*/
(function () {
  const RUTA = "assets/img/navidad/regalo/";
  const PIEZAS = ["cerrado", "abierto", "tapa", "fondo", "frente", "solapa", "forro", "sello", "carta"];
  const TOQUES = 4;
  const PISTAS = ["¡Otra vez!", "¡Más fuerte!", "¡Ya casi está!"];
  // Borde de la caja abierta en % de la imagen: por detrás de él sale el sobre.
  const BORDE = "polygon(-200% -400%, 300% -400%, 300% 50%, 90% 50%, 36.6% 61.7%, 11.7% 43.8%, -200% 43.8%)";

  const azar = (a, b) => a + Math.random() * (b - a);
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));

  function cargar(nombre) {
    return new Promise((ok, mal) => {
      const im = new Image();
      im.onload = ok;
      im.onerror = mal;
      im.src = RUTA + nombre + ".webp";
    });
  }

  /* ── Confeti ── */
  const COLORES = ["#f3cd84", "#ffe7b3", "#c084fc", "#8f2fe6", "#ffffff", "#e9d5ff"];
  function crearFiesta(canvas) {
    const ctx = canvas.getContext("2d");
    let piezas = [];
    let antes = 0;
    let vivo = false;
    function medir() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function paso(ms) {
      const dt = Math.min(0.033, (ms - antes) / 1000);
      antes = ms;
      const alto = canvas.clientHeight;
      ctx.clearRect(0, 0, canvas.clientWidth, alto);
      piezas = piezas.filter((p) => p.y < alto + 30 && p.vida > 0);
      piezas.forEach((p) => {
        const freno = Math.exp(-p.freno * dt);
        p.vx *= freno;
        p.vy = p.vy * freno + p.peso * dt;
        p.x += (p.vx + Math.sin(ms / 1000 * p.ritmo + p.fase) * p.vaiven) * dt;
        p.y += p.vy * dt;
        p.giro += p.vgiro * dt;
        p.vuelta += p.vvuelta * dt;
        p.vida -= dt;
        const cara = Math.cos(p.vuelta);
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.vida * 2);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.giro);
        ctx.scale(1, Math.max(0.08, Math.abs(cara)));
        ctx.fillStyle = p.color;
        if (p.redondo) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, 6.3); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        if (cara < 0) { ctx.fillStyle = "rgba(30,6,56,0.24)"; if (!p.redondo) ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
        ctx.restore();
      });
      if (piezas.length) requestAnimationFrame(paso);
      else { vivo = false; ctx.clearRect(0, 0, canvas.clientWidth, alto); }
    }
    return {
      medir,
      lanzar(x, y, cuantas, fuerza, abanico) {
        for (let i = 0; i < cuantas; i++) {
          const a = -Math.PI / 2 + azar(-abanico, abanico);
          const v = fuerza * azar(0.35, 1);
          const redondo = Math.random() < 0.22;
          const w = redondo ? azar(4, 8) : azar(6, 11);
          piezas.push({
            x: x + azar(-24, 24), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w, h: azar(9, 17), redondo,
            color: COLORES[Math.floor(Math.random() * COLORES.length)],
            giro: azar(0, 6.3), vgiro: azar(-5, 5), vuelta: azar(0, 6.3), vvuelta: azar(4, 13),
            freno: azar(1.3, 2.3), peso: azar(380, 620), vaiven: azar(10, 46), ritmo: azar(1.4, 3.4), fase: azar(0, 6.3), vida: 7,
          });
        }
        if (!vivo) { vivo = true; antes = performance.now(); requestAnimationFrame(paso); }
      },
    };
  }

  // Temblor que se va apagando: la fuerza crece con cada toque.
  function temblor(fuerza) {
    const n = 14;
    const pasos = [{ transform: "none" }, { transform: `scale(${1 + fuerza * 0.012}, ${1 - fuerza * 0.022})`, offset: 0.09 }];
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const lado = i % 2 ? -1 : 1;
      const f = fuerza * (1 - u) ** 1.4 * lado;
      pasos.push({
        transform: `translate(${f * 0.75}%, ${-Math.abs(f) * 0.5}%) rotate(${f * 1.15}deg) scale(${1 - fuerza * 0.004 * (1 - u)}, ${1 + fuerza * 0.008 * (1 - u)})`,
        offset: 0.16 + 0.8 * u,
      });
    }
    pasos.push({ transform: "none" });
    return pasos;
  }

  window.FFSP_abrirRegalo = async function (textos, nevar) {
    if (document.querySelector(".regalo")) return false;
    // Sin todas las piezas no se enseña nada: la web sigue como siempre.
    try {
      await Promise.race([Promise.all(PIEZAS.map(cargar)), espera(9000).then(() => Promise.reject())]);
    } catch (e) {
      return false;
    }

    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const img = (n, clase) => `<img class="regalo__${clase || n}" src="${RUTA}${n}.webp" alt="" draggable="false">`;
    const raiz = document.createElement("div");
    raiz.className = "regalo";
    raiz.dataset.paso = "caja";
    raiz.tabIndex = -1;
    raiz.setAttribute("role", "dialog");
    raiz.setAttribute("aria-modal", "true");
    raiz.setAttribute("aria-label", "Un regalo del club");
    raiz.innerHTML = `
      <button type="button" class="regalo__cerrar" aria-label="Cerrar">✕</button>
      <p class="regalo__titulo">Tienes un regalo</p>
      <div class="regalo__luz"></div>
      <button type="button" class="regalo__caja" aria-label="Abrir el regalo">
        <span class="regalo__sombra"></span>
        <span class="regalo__cuerpo">${img("cerrado")}${img("abierto")}${img("tapa")}</span>
      </button>
      <div class="regalo__salida" hidden>
        <button type="button" class="regalo__sobre" aria-label="Abrir la carta">
          ${img("fondo")}${img("forro")}
          <span class="regalo__hueco"></span>
          ${img("frente")}${img("solapa")}${img("sello")}
        </button>
      </div>
      <p class="regalo__pista" aria-live="polite">${quieto ? "Toca la caja para abrirlo" : "Toca la caja varias veces"}</p>
      <div class="regalo__final" hidden>
        <button type="button" class="regalo__entrar">Entrar en la web</button>
      </div>
      <canvas class="regalo__fiesta" aria-hidden="true"></canvas>`;
    const $ = (n) => raiz.querySelector(".regalo__" + n);

    const carta = document.createElement("div");
    carta.className = "regalo__carta";
    carta.innerHTML = `
      <div class="regalo__interior">
        <img class="regalo__escudo" src="assets/img/escudo-santa-ponsa.png" alt="">
        <h2 class="regalo__saludo">${textos.titulo.replace(" ", "<br>")}</h2>
        <div class="regalo__texto">${textos.carta.map((p) => `<p>${p}</p>`).join("")}</div>
        <p class="regalo__firma">Con cariño,<br>Fútbol Femenino Santa Ponça</p>
      </div>`;

    const anterior = document.activeElement;
    const html = document.documentElement;
    const barra = window.innerWidth - html.clientWidth;
    html.style.overflow = "hidden";
    if (barra > 0) document.body.style.paddingRight = barra + "px";
    document.body.appendChild(raiz);

    const fiesta = crearFiesta($("fiesta"));
    fiesta.medir();
    window.addEventListener("resize", fiesta.medir);
    nevar(raiz);

    const caja = $("caja");
    const cuerpo = $("cuerpo");
    const tapa = $("tapa");
    const abierto = $("abierto");
    const luz = $("luz");
    const pista = $("pista");
    const sobre = $("sobre");
    const boca = () => { const r = caja.getBoundingClientRect(); return [r.left + r.width * 0.5, r.top + r.height * 0.46]; };
    const mover = (el, pasos, opciones) => el.animate(pasos, Object.assign({ fill: "forwards", easing: "ease-out" }, opciones)).finished.catch(() => {});
    const vibrar = (ms) => { if (navigator.vibrate && !quieto) navigator.vibrate(ms); };

    let cerrado = false;
    let alCerrar;
    const fin = new Promise((r) => { alCerrar = r; });
    let toques = 0;
    let conTeclado = false;
    // El foco solo salta de pieza en pieza si se está usando el teclado.
    const enfocar = (el) => (conTeclado ? el : raiz).focus({ preventScroll: true });
    let agitando = null;
    let reclamo = null;

    function cerrar() {
      if (cerrado) return;
      cerrado = true;
      clearInterval(reclamo);
      window.removeEventListener("resize", fiesta.medir);
      document.removeEventListener("keydown", teclas, true);
      raiz.classList.remove("visible");
      html.style.overflow = "";
      document.body.style.paddingRight = "";
      setTimeout(() => raiz.remove(), 480);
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

    function agitar(fuerza, ms) {
      if (agitando) agitando.cancel();
      agitando = cuerpo.animate(temblor(fuerza), { duration: ms, easing: "linear" });
    }

    function saltarTapa(altura, ms) {
      const giro = altura * 0.55;
      tapa.animate([
        { transform: "none", easing: "cubic-bezier(0.2, 0.8, 0.4, 1)" },
        { transform: `translateY(${-altura}%) rotate(${-giro}deg)`, offset: 0.32, easing: "cubic-bezier(0.6, 0, 0.9, 0.5)" },
        { transform: "none", offset: 0.64, easing: "ease-out" },
        { transform: `translateY(${-altura * 0.22}%) rotate(${giro * 0.3}deg)`, offset: 0.78, easing: "ease-in" },
        { transform: "none" },
      ], { duration: ms });
      abierto.animate([{ opacity: 1 }, { opacity: 1, offset: 0.62 }, { opacity: 0 }], { duration: ms });
      luz.animate([{ opacity: 0 }, { opacity: altura * 0.035, offset: 0.3 }, { opacity: 0 }], { duration: ms });
    }

    function tocar() {
      if (toques >= TOQUES) return;
      clearInterval(reclamo);
      toques = quieto ? TOQUES : toques + 1;
      if (toques >= TOQUES) { abrirCaja(); return; }
      pista.textContent = PISTAS[toques - 1];
      vibrar(12 * toques);
      agitar([3.2, 5.4, 8][toques - 1], 620 + toques * 130);
      if (toques > 1) saltarTapa([0, 6, 12][toques - 1], 560 + toques * 60);
      fiesta.lanzar(...boca(), toques * 5, 240 + toques * 90, 1.1);
    }

    async function abrirCaja() {
      caja.disabled = true;
      $("titulo").style.opacity = pista.style.opacity = 0;
      const salida = $("salida");
      if (quieto) {
        caja.style.visibility = "hidden";
        salida.hidden = false;
        pasoSobre();
        return;
      }
      if (agitando) agitando.cancel();
      vibrar([20, 40, 60]);
      // Coge impulso y revienta
      await mover(cuerpo, [
        { transform: "none" },
        { transform: "scale(1.09, 0.84)", offset: 0.6 },
        { transform: "scale(1.1, 0.82)" },
      ], { duration: 330 });
      if (cerrado) return;
      abierto.style.opacity = 1;
      mover(cuerpo, [
        { transform: "scale(1.1, 0.82)" }, { transform: "scale(0.93, 1.09)", offset: 0.3 },
        { transform: "scale(1.03, 0.97)", offset: 0.6 }, { transform: "none" },
      ], { duration: 620 });
      mover(tapa, [
        { transform: "none", opacity: 1 },
        { transform: "translate(26%, -120%) rotate(34deg)", opacity: 1, offset: 0.55 },
        { transform: "translate(58%, -210%) rotate(74deg)", opacity: 0 },
      ], { duration: 900, easing: "cubic-bezier(0.1, 0.7, 0.4, 1)" });
      mover(luz, [
        { opacity: 0, transform: "scale(0.3)" }, { opacity: 1, transform: "scale(1.05)", offset: 0.25 },
        { opacity: 0.42, transform: "scale(1)" },
      ], { duration: 1300 });
      const lado = Math.min(1, innerWidth / 700);
      fiesta.lanzar(...boca(), Math.round(90 + 70 * lado), 1250 + 350 * lado, 0.85);

      // El sobre sale por detrás del borde de la caja
      await espera(260);
      if (cerrado) return;
      salida.style.clipPath = BORDE;
      salida.hidden = false;
      const L = caja.offsetWidth;
      const e0 = (L * 0.56) / sobre.offsetWidth;
      await mover(sobre, [
        { transform: `translateY(${L * 0.42}px) scale(${e0}) rotate(-3deg)` },
        { transform: `translateY(${-L * 0.34}px) scale(${e0 * 1.04}) rotate(4deg)` },
      ], { duration: 950, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      if (cerrado) return;
      salida.style.clipPath = "none";
      mover(caja, [{ transform: "none", opacity: 1 }, { transform: `translateY(${innerHeight * 0.6}px) scale(0.86)`, opacity: 0 }], { duration: 760, easing: "cubic-bezier(0.5, 0, 0.8, 0.4)" });
      await mover(sobre, [
        { transform: `translateY(${-L * 0.34}px) scale(${e0 * 1.04}) rotate(4deg)` },
        { transform: "none" },
      ], { duration: 820, easing: "cubic-bezier(0.34, 1.3, 0.5, 1)" });
      if (cerrado) return;
      caja.style.visibility = "hidden";
      pasoSobre();
    }

    let flotar = null;
    function pasoSobre() {
      raiz.dataset.paso = "sobre";
      $("hueco").appendChild(carta);
      carta.setAttribute("aria-hidden", "true");
      colocarCarta();
      pista.textContent = "Toca el sobre";
      pista.style.opacity = 1;
      sobre.addEventListener("click", abrirSobre, { once: true });
      enfocar(sobre);
      if (quieto) return;
      flotar = sobre.animate([
        { transform: "none" }, { transform: "translateY(-2.5%) rotate(-0.8deg)" }, { transform: "none" },
        { transform: "translateY(-2.5%) rotate(0.8deg)" }, { transform: "none" },
      ], { duration: 5200, iterations: Infinity, easing: "ease-in-out" });
    }

    // Metida en el sobre asoma un poco por encima del bolsillo; lo que
    // sobra por abajo lo recorta .regalo__hueco.
    const hundida = () => carta.offsetHeight - sobre.offsetHeight * 0.76;
    function colocarCarta() { carta.style.transform = `translateY(${hundida()}px)`; }

    async function abrirSobre() {
      sobre.disabled = true;
      pista.style.opacity = 0;
      vibrar(18);
      if (!quieto) {
        flotar.cancel();
        const s = $("sello").getBoundingClientRect();
        fiesta.lanzar(s.left + s.width / 2, s.top + s.height / 2, 16, 420, 2.4);
        await mover($("sello"), [
          { transform: "none", opacity: 1 }, { transform: "scale(1.16) rotate(-7deg)", opacity: 1, offset: 0.35 },
          { transform: "translateY(130%) scale(0.92) rotate(24deg)", opacity: 0 },
        ], { duration: 480, easing: "ease-in" });
        const solapa = $("solapa");
        const forro = $("forro");
        await mover(solapa, [{ transform: "perspective(1100px) rotateX(0deg)" }, { transform: "perspective(1100px) rotateX(90deg)" }], { duration: 260, easing: "ease-in" });
        solapa.style.visibility = "hidden";
        forro.style.visibility = "visible";
        await mover(forro, [{ transform: "perspective(1100px) rotateX(-90deg)" }, { transform: "perspective(1100px) rotateX(0deg)" }], { duration: 340, easing: "cubic-bezier(0.2, 0.8, 0.4, 1)" });
        if (cerrado) return;
        // La carta sube y el sobre baja a la vez
        const bajada = Math.min(innerHeight * 0.26, sobre.offsetHeight);
        mover(sobre, [{ transform: "none" }, { transform: `translateY(${bajada}px)` }], { duration: 900, easing: "cubic-bezier(0.4, 0, 0.2, 1)" });
        await mover(carta, [
          { transform: `translateY(${hundida()}px)` }, { transform: `translateY(${-sobre.offsetHeight * 0.62}px)` },
        ], { duration: 900, easing: "cubic-bezier(0.4, 0, 0.2, 1)" });
        if (cerrado) return;
      }

      // Pasa del sobre al centro de la pantalla sin saltos
      const desde = carta.getBoundingClientRect();
      carta.getAnimations().forEach((a) => a.cancel());
      carta.style.transform = "";
      carta.removeAttribute("aria-hidden");
      const final = $("final");
      final.hidden = false;
      final.prepend(carta);
      raiz.dataset.paso = "carta";
      const hasta = carta.getBoundingClientRect();
      const entrar = $("entrar");
      if (quieto) {
        $("salida").hidden = true;
        entrar.style.opacity = 1;
      } else {
        const bajo = Math.min(innerHeight * 0.26, sobre.offsetHeight);
        mover(sobre, [{ transform: `translateY(${bajo}px)`, opacity: 1 }, { transform: `translateY(${innerHeight}px) rotate(-5deg)`, opacity: 0.4 }], { duration: 720, easing: "cubic-bezier(0.5, 0, 0.9, 0.5)" })
          .then(() => { $("salida").hidden = true; });
        const dx = desde.left + desde.width / 2 - (hasta.left + hasta.width / 2);
        const dy = desde.top + desde.height / 2 - (hasta.top + hasta.height / 2);
        await mover(carta, [
          { transform: `translate(${dx}px, ${dy}px) scale(${desde.width / hasta.width})` },
          { transform: "translateY(-1.5%) scale(1.025) rotate(-0.8deg)", offset: 0.72, easing: "ease-in-out" },
          { transform: "none" },
        ], { duration: 900, easing: "cubic-bezier(0.3, 0, 0.2, 1)" });
        if (cerrado) return;
        fiesta.lanzar(innerWidth * 0.5, innerHeight * 0.02, 60, 460, 3.1);
        mover(entrar, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 420 });
      }
      raiz.setAttribute("aria-label", textos.titulo);
      enfocar(entrar);
    }

    $("cerrar").addEventListener("click", cerrar);
    $("entrar").addEventListener("click", cerrar);
    caja.addEventListener("click", tocar);
    document.addEventListener("keydown", teclas, true);

    void raiz.offsetWidth;
    raiz.classList.add("visible");
    enfocar(caja);
    if (!quieto) {
      caja.animate([
        { transform: `translateY(${-innerHeight * 0.7}px)`, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
        { transform: "none", offset: 0.5, easing: "cubic-bezier(0.1, 0.6, 0.5, 1)" },
        { transform: "translateY(-7%)", offset: 0.7, easing: "cubic-bezier(0.5, 0, 0.9, 0.5)" },
        { transform: "none", offset: 0.88 }, { transform: "none" },
      ], { duration: 950 });
      reclamo = setInterval(() => agitar(1.6, 620), 2600);
    }
    return fin;
  };
})();
