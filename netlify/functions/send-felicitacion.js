/*
  Felicitación de Año Nuevo desde admin/emails.html (sale sola a su hora:
  felicitacion-programada.js). Acciones:
    resumen → a cuántas personas va, vista previa y cómo va el envío
    prueba  → la manda solo a la persona del club que ha iniciado sesión
    enviar  → manda UNA tanda de las pendientes; el panel repite hasta acabar
*/
const { createClient } = require("@supabase/supabase-js");
const { SALIDA, LIMITE, correo, destinatarios, estadoEnvio, enviarPendientes } = require("./lib/felicitacion");

const json = (statusCode, datos) => ({ statusCode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method not allowed" };

  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY, GMAIL_USER, GMAIL_APP_PASSWORD } = process.env;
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

  try {
    const { transporte, mensaje } = correo(process.env);
    if (payload.accion === "prueba") {
      const { data, error } = await authClient.auth.getUser(token);
      if (error) throw new Error(error.message);
      await transporte.sendMail({ ...mensaje, to: data.user.email });
      return json(200, { ok: true, email: data.user.email });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    if (payload.accion === "resumen") {
      const [{ emails, porGrupo }, { enviados, fin, cuando }] = await Promise.all([destinatarios(supabase), estadoEnvio(supabase)]);
      return json(200, { ok: true, total: emails.length, porGrupo, html: mensaje.html, salida: SALIDA, limite: LIMITE, enviados, fin, cuando });
    }
    if (payload.accion === "enviar") {
      const { enviados, total, fin, cuando } = await enviarPendientes(supabase, process.env, 0);
      return json(200, { ok: true, enviados, total, fin, cuando });
    }
  } catch (err) {
    return { statusCode: 502, body: err.message };
  }
  return { statusCode: 400, body: "Acción desconocida" };
};
