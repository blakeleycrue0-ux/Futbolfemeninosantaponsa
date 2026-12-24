/*
  Felicitación de Navidad por email, desde admin/emails.html.
  acciones:
    resumen → cuántas direcciones hay y de dónde salen (no envía nada)
    prueba  → la manda solo a la persona del club que ha iniciado sesión
    enviar  → manda UNA tanda y devuelve `siguiente`; el panel va pidiendo
              tandas hasta que `siguiente` es null. Así no se agota el
              tiempo de la función y, si algo falla, se puede continuar
              donde se quedó sin repetir el email a nadie.
*/
const { createClient } = require("@supabase/supabase-js");
const nodemailer = require("nodemailer");

const TAMANO_TANDA = 40;
const ASUNTO = "Feliz Navidad de parte de todo el club";

const SALUDO = "Querida familia del Fútbol Femenino Santa Ponça:";
const CARTA = [
  "Se acaba el año y, antes de que cada cual se siente a la mesa con los suyos, queremos pararnos un momento para daros las gracias.",
  "Gracias a las jugadoras, por llegar a cada entreno con ganas, también los días de frío, y por levantaros después de los partidos que no salieron como queríais. Veros crecer, dentro y fuera del campo, es lo más bonito que tiene este club.",
  "Gracias a las madres, a los padres, a las abuelas y a los abuelos, a todas las familias que estáis detrás: por los viajes de fin de semana, las cenas a deshora, las mochilas siempre a medio hacer y los ánimos desde la grada, ganemos o perdamos.",
  "Y gracias a quienes entrenan, a las socias y los socios, a quienes colaboran con nosotros y a toda la gente que nos sigue. Cada persona pone su parte, y se nota.",
];
const DESTACADO = "Este club está hecho de cosas pequeñas: la compañera que te espera para entrar juntas al vestuario, el abrazo después de un gol, la niña que el primer día no se atrevía a chutar y hoy no quiere irse a casa.";
const CARTA_FINAL = [
  "Estos días toca descansar, comer bien, reír mucho y estar con la gente que queréis. Y a quien este año eche de menos a alguien en la mesa, le mandamos un abrazo especial.",
  "El balón puede esperar un poco. Pronto volveremos a vernos en el campo, con la misma ilusión de siempre.",
  "Os deseamos una Navidad llena de paz y de alegría, y un 2027 con salud, sueños cumplidos y mucho fútbol.",
];
const DESPEDIDA = "Feliz Navidad y feliz año nuevo";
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
  return { emails: Array.from(vistos).sort(), porGrupo };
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
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Gracias por este año a nuestro lado. Os deseamos unas felices fiestas y un gran 2027.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ece6f4"><tr><td align="center" class="fuera" style="padding:32px 12px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background:#ffffff;">
    <tr><td bgcolor="#1b0a2e" style="background:#1b0a2e;font-size:0;line-height:0;">
      <a href="${baseUrl}" style="text-decoration:none;color:#ffffff;font-family:Georgia,serif;font-size:34px;line-height:1.3;text-align:center;"><img src="${baseUrl}/assets/img/navidad/postal-email.jpg" width="600" alt="Feliz Navidad. Fútbol Femenino Santa Ponça" style="display:block;width:100%;max-width:600px;height:auto;border:0;"></a>
    </td></tr>
    <tr><td class="carta" style="padding:46px 56px 14px;">
      <p style="font-family:Georgia,'Times New Roman',serif;font-size:23px;line-height:1.4;color:#5b1a9e;margin:0 0 24px;">${SALUDO}</p>
      ${parrafos(CARTA)}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:34px 0 36px;"><tr><td style="border-top:1px solid #d8b56a;border-bottom:1px solid #d8b56a;padding:26px 8px;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:20px;line-height:1.6;color:#5b1a9e;text-align:center;">${DESTACADO}</td></tr></table>
      ${parrafos(CARTA_FINAL)}
      <p style="font-family:Georgia,'Times New Roman',serif;font-size:27px;line-height:1.35;color:#7e22ce;text-align:center;margin:36px 0 30px;">${DESPEDIDA.replace(" y ", "<br>y ")}</p>
      <p style="${texto}text-align:center;margin-bottom:34px;">Con todo nuestro cariño,<br><strong style="color:#5b1a9e;">Fútbol Femenino Santa Ponça</strong></p>
    </td></tr>
  </table>
  <p style="max-width:488px;margin:22px auto 8px;padding:0 20px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6f6480;text-align:center;">${AVISO_BAJA}</p>
</td></tr></table>
</body>
</html>`;
}

const cuerpoTexto = () => [SALUDO, ...CARTA, DESTACADO, ...CARTA_FINAL, DESPEDIDA, "Con todo nuestro cariño,\nFútbol Femenino Santa Ponça", "--\n" + AVISO_BAJA].join("\n\n");

const json = (statusCode, datos) => ({ statusCode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method not allowed" };

  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY, GMAIL_USER, GMAIL_APP_PASSWORD, PUBLIC_SITE_URL, URL: SITE_URL } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !SUPABASE_ANON_KEY) return { statusCode: 500, body: "Faltan variables de entorno de Supabase" };
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) return { statusCode: 500, body: "Faltan variables de entorno de email (GMAIL_USER / GMAIL_APP_PASSWORD)" };

  const token = (event.headers.authorization || event.headers.Authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return { statusCode: 401, body: "Falta iniciar sesión" };
  const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: isAdmin, error: adminError } = await authClient.rpc("is_app_admin");
  if (adminError || !isAdmin) return { statusCode: 403, body: "No tienes permiso de administrador" };

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch (err) {
    return { statusCode: 400, body: "JSON inválido" };
  }

  const baseUrl = PUBLIC_SITE_URL || SITE_URL || "https://ffsp.info";
  const mensaje = {
    from: `"Fútbol Femenino Santa Ponça" <${GMAIL_USER}>`,
    subject: ASUNTO,
    html: cuerpoHtml(baseUrl),
    text: cuerpoTexto(),
    headers: { "List-Unsubscribe": `<mailto:${GMAIL_USER}?subject=Baja>` },
  };
  const transporter = nodemailer.createTransport({ service: "gmail", auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD } });

  try {
    if (payload.accion === "prueba") {
      const { data, error } = await authClient.auth.getUser(token);
      if (error) throw new Error(error.message);
      await transporter.sendMail({ ...mensaje, to: data.user.email });
      return json(200, { ok: true, email: data.user.email });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { emails, porGrupo } = await destinatarios(supabase);

    if (payload.accion === "resumen") return json(200, { ok: true, total: emails.length, porGrupo, html: mensaje.html });

    if (payload.accion === "enviar") {
      const pendientes = payload.despues_de ? emails.filter((e) => e > payload.despues_de) : emails;
      const tanda = pendientes.slice(0, TAMANO_TANDA);
      if (!tanda.length) return json(200, { ok: true, enviados: 0, total: emails.length, siguiente: null });
      const info = await transporter.sendMail({ ...mensaje, to: GMAIL_USER, bcc: tanda });
      return json(200, {
        ok: true,
        enviados: tanda.length - (info.rejected || []).length,
        total: emails.length,
        siguiente: pendientes.length > tanda.length ? tanda[tanda.length - 1] : null,
      });
    }
  } catch (err) {
    return { statusCode: 502, body: err.message };
  }
  return { statusCode: 400, body: "Acción desconocida" };
};
