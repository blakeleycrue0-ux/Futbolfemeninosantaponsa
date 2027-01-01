/*
  Felicitación de Año Nuevo por email: el texto, a quién va y el envío.
  La usan felicitacion-programada.js (sale sola a su hora) y
  send-felicitacion.js (el panel). Las dos comparten el mismo registro, así
  que da igual cuál envíe: nadie la recibe dos veces.

  Registro: archivos tanda-000.json, tanda-001.json… en el bucket privado
  "envios" de Supabase Storage. Cada tanda se apunta ANTES de enviarla, y
  Storage no deja crear dos veces el mismo archivo: si dos procesos
  coinciden, solo uno la envía. No se guarda ningún email, solo la huella
  (hash) de la última dirección de cada tanda.
*/
const crypto = require("crypto");
const nodemailer = require("nodemailer");

// Hora de salida (peninsular y balear). Si a las 11:00 algo falla, se
// reintenta cada 5 minutos hasta las 21:00. El cron está en netlify.toml.
const SALIDA = Date.parse("2027-01-01T11:00:00+01:00");
const LIMITE = Date.parse("2027-01-01T21:00:00+01:00");
const BUCKET = "envios";
const CARPETA = "ano-nuevo-2027";
const TAMANO_TANDA = 40;
const ASUNTO = "Feliz 2027 de parte de todo el club";

const SALUDO = "Querida familia del Fútbol Femenino Santa Ponça:";
const CARTA = [
  "Hoy empieza un año nuevo, y queríamos que una de las primeras felicitaciones fuera la nuestra: ¡feliz 2027!",
  "Un año que empieza se parece mucho a un partido recién pitado. El marcador está a cero, queda todo el tiempo por delante y nadie sabe todavía lo que va a pasar. Solo sabemos con quién queremos jugarlo: con vosotras y con vosotros.",
  "A las jugadoras os deseamos un año sin lesiones, con ganas de entrenar y con muchos goles que celebrar. Y, sobre todo, que sigáis disfrutando cada vez que pisáis el campo.",
  "A las familias, que no falten los viajes de fin de semana, las meriendas en la grada y esas tardes de partido que luego se cuentan en casa. Este club se sostiene gracias a vuestro tiempo y a vuestro cariño.",
  "A quienes entrenan, a las socias y los socios, a quienes colaboran y a toda la gente que nos sigue: gracias por estar. Lo que venga este año lo haremos en equipo.",
];
const DESTACADO = "Que en cada caída de este año haya al lado una compañera que te dé la mano para levantarte.";
const CARTA_FINAL = [
  "Descansad, disfrutad de estos días y guardad un poco de ilusión para la vuelta. El balón ya nos está esperando.",
  "Y una última cosa: os hemos preparado una sorpresa en la web. Entrad, chutad el balón y mirad al cielo.",
];
const DESPEDIDA = "Feliz año nuevo";
const AVISO_BAJA = "Recibes este email porque tu dirección está registrada en Fútbol Femenino Santa Ponça. Si prefieres no recibir más felicitaciones ni noticias, responde a este correo y te quitamos de la lista.";

const normaliza = (e) => String(e || "").trim().toLowerCase();
const esEmail = (e) => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(e);

async function filas(consulta) {
  const { data, error } = await consulta;
  if (error) throw new Error(error.message);
  return data;
}

async function cuentasWeb(supabase) {
  const emails = [];
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    emails.push(...data.users.map((u) => u.email));
    if (data.users.length < 1000) return emails;
  }
}

async function destinatarios(supabase) {
  const [inscripciones, socias, newsletter, cuentas] = await Promise.all([
    filas(supabase.from("inscripciones").select("tutor_email, tutor2_email, estado")),
    filas(supabase.from("members").select("email, estado")),
    filas(supabase.from("shop_newsletter_subscribers").select("email, baja_en")),
    cuentasWeb(supabase),
  ]);

  const bajas = new Set([
    ...newsletter.filter((n) => n.baja_en).map((n) => n.email),
    ...socias.filter((s) => s.estado === "baja").map((s) => s.email),
  ].map(normaliza));

  const grupos = {
    familias: inscripciones.filter((i) => i.estado !== "cancelado").flatMap((i) => [i.tutor_email, i.tutor2_email]),
    socias: socias.map((s) => s.email),
    cuentas,
    newsletter: newsletter.map((n) => n.email),
  };

  const vistos = new Set();
  const porGrupo = {};
  for (const [nombre, lista] of Object.entries(grupos)) {
    porGrupo[nombre] = 0;
    for (const email of lista.map(normaliza)) {
      if (!esEmail(email) || bajas.has(email) || vistos.has(email)) continue;
      vistos.add(email);
      porGrupo[nombre]++;
    }
  }
  return { emails: Array.from(vistos), porGrupo };
}

function cuerpoHtml(baseUrl) {
  const texto = "font-family:Georgia,'Times New Roman',serif;font-size:18px;line-height:1.65;color:#2b2233;margin:0 0 20px;";
  const parrafos = (lista) => lista.map((p) => `<p style="${texto}">${p}</p>`).join("\n      ");
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${ASUNTO}</title>
<style>@media (max-width:620px){.carta{padding:34px 26px 10px !important}.fuera{padding:0 !important}}</style>
</head>
<body style="margin:0;padding:0;background:#ece6f4;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">El marcador está a cero y todo está por jugar. Os deseamos un gran año.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ece6f4"><tr><td align="center" class="fuera" style="padding:32px 12px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background:#ffffff;">
    <tr><td bgcolor="#1b0a2e" style="background:#1b0a2e;font-size:0;line-height:0;">
      <a href="${baseUrl}/?fiesta=1" style="text-decoration:none;color:#ffffff;font-family:Georgia,serif;font-size:34px;line-height:1.3;text-align:center;"><img src="${baseUrl}/assets/img/ano-nuevo/postal-email.jpg" width="600" alt="Feliz 2027. Fútbol Femenino Santa Ponça" style="display:block;width:100%;max-width:600px;height:auto;border:0;"></a>
    </td></tr>
    <tr><td class="carta" style="padding:46px 56px 14px;">
      <p style="font-family:Georgia,'Times New Roman',serif;font-size:23px;line-height:1.4;color:#5b1a9e;margin:0 0 24px;">${SALUDO}</p>
      ${parrafos(CARTA)}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:34px 0 36px;"><tr><td style="border-top:1px solid #d8b56a;border-bottom:1px solid #d8b56a;padding:26px 8px;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:20px;line-height:1.6;color:#5b1a9e;text-align:center;">${DESTACADO}</td></tr></table>
      ${parrafos(CARTA_FINAL)}
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:30px auto 0;"><tr><td bgcolor="#7e22ce" style="background:#7e22ce;border-radius:4px;"><a href="${baseUrl}/?fiesta=1" style="display:inline-block;padding:16px 32px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;">Ver la sorpresa</a></td></tr></table>
      <p style="font-family:Georgia,'Times New Roman',serif;font-size:27px;line-height:1.35;color:#7e22ce;text-align:center;margin:40px 0 30px;">${DESPEDIDA}</p>
      <p style="${texto}text-align:center;margin-bottom:34px;">Con todo nuestro cariño,<br><strong style="color:#5b1a9e;">Fútbol Femenino Santa Ponça</strong></p>
    </td></tr>
  </table>
  <p style="max-width:488px;margin:22px auto 8px;padding:0 20px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6f6480;text-align:center;">${AVISO_BAJA}</p>
</td></tr></table>
</body>
</html>`;
}

const cuerpoTexto = (baseUrl) => [SALUDO, ...CARTA, DESTACADO, ...CARTA_FINAL, baseUrl + "/?fiesta=1", DESPEDIDA, "Con todo nuestro cariño,\nFútbol Femenino Santa Ponça", "--\n" + AVISO_BAJA].join("\n\n");

function correo(env) {
  const baseUrl = env.PUBLIC_SITE_URL || env.URL || "https://ffsp.info";
  return {
    transporte: nodemailer.createTransport({ service: "gmail", auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD } }),
    mensaje: {
      from: `"Fútbol Femenino Santa Ponça" <${env.GMAIL_USER}>`,
      subject: ASUNTO,
      html: cuerpoHtml(baseUrl),
      text: cuerpoTexto(baseUrl),
      headers: { "List-Unsubscribe": `<mailto:${env.GMAIL_USER}?subject=Baja>` },
    },
  };
}

const huella = (email) => crypto.createHash("sha256").update(email).digest("hex");
const ruta = (n) => `${CARPETA}/tanda-${String(n).padStart(3, "0")}.json`;

// Por dónde va el envío: { tandas, hasta, enviados, total, fin, cuando }
async function estadoEnvio(supabase) {
  const { error: errorBucket } = await supabase.storage.createBucket(BUCKET, { public: false });
  if (errorBucket && !/already exists|duplicate/i.test(errorBucket.message)) throw new Error("Registro de envíos: " + errorBucket.message);
  const { data, error } = await supabase.storage.from(BUCKET).list(CARPETA, { limit: 1000 });
  if (error) throw new Error("Registro de envíos: " + error.message);
  const tandas = data.filter((f) => /^tanda-\d+\.json$/.test(f.name)).length;
  if (!tandas) return { tandas: 0, hasta: "", enviados: 0, total: 0, fin: false, cuando: null };
  const { data: archivo, error: errorLeer } = await supabase.storage.from(BUCKET).download(ruta(tandas - 1));
  if (errorLeer) throw new Error("Registro de envíos: " + errorLeer.message);
  return { tandas, ...JSON.parse(await archivo.text()) };
}

// Envía tandas hasta acabar o hasta gastar `ms`. Devuelve el estado final.
async function enviarPendientes(supabase, env, ms) {
  const tope = Date.now() + ms;
  let estado = await estadoEnvio(supabase);
  if (estado.fin) return estado;
  const { emails } = await destinatarios(supabase);
  const lista = emails.map((email) => ({ email, h: huella(email) })).sort((a, b) => (a.h < b.h ? -1 : 1));
  const { transporte, mensaje } = correo(env);

  do {
    const pendientes = lista.filter((d) => d.h > estado.hasta);
    const tanda = pendientes.slice(0, TAMANO_TANDA);
    if (!tanda.length) return { ...estado, fin: true };
    const siguiente = {
      hasta: tanda[tanda.length - 1].h,
      enviados: estado.enviados + tanda.length,
      total: lista.length,
      fin: pendientes.length === tanda.length,
      cuando: new Date().toISOString(),
    };
    const archivo = ruta(estado.tandas);
    const { error } = await supabase.storage.from(BUCKET).upload(archivo, JSON.stringify(siguiente), { contentType: "application/json", upsert: false });
    if (error) throw new Error("Esta tanda ya la está enviando otro proceso, o no se ha podido apuntar: " + error.message);
    try {
      await transporte.sendMail({ ...mensaje, to: env.GMAIL_USER, bcc: tanda.map((d) => d.email) });
    } catch (err) {
      // Solo se libera la tanda si Gmail la ha rechazado o no se llegó a
      // conectar. Si se cortó a medias no se sabe: mejor no repetirla.
      if (err.responseCode || ["EAUTH", "ECONNECTION", "EDNS"].includes(err.code)) await supabase.storage.from(BUCKET).remove([archivo]);
      throw err;
    }
    estado = { tandas: estado.tandas + 1, ...siguiente };
  } while (!estado.fin && Date.now() < tope);
  return estado;
}

module.exports = { SALIDA, LIMITE, correo, destinatarios, estadoEnvio, enviarPendientes };
