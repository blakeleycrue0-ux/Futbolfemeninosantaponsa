/*
  Envía sola la felicitación de Año Nuevo a la hora de SALIDA
  (lib/felicitacion.js). El cron de netlify.toml la despierta cada 5 minutos
  ese día: en cada vuelta manda las tandas que le da tiempo y, cuando ya
  están todas, no hace nada más.
*/
const { createClient } = require("@supabase/supabase-js");
const { SALIDA, LIMITE, enviarPendientes } = require("./lib/felicitacion");

exports.handler = async function () {
  const ahora = Date.now();
  if (ahora < SALIDA || ahora >= LIMITE) return { statusCode: 200, body: "Fuera de hora: no se envía nada" };

  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GMAIL_USER, GMAIL_APP_PASSWORD } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !GMAIL_USER || !GMAIL_APP_PASSWORD) {
    console.error("Felicitación: faltan variables de entorno");
    return { statusCode: 500, body: "Faltan variables de entorno" };
  }
  try {
    // Una función programada tiene 30 segundos: se deja margen para la última tanda
    const e = await enviarPendientes(createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY), process.env, 12000);
    console.log(`Felicitación: ${e.enviados} de ${e.total}${e.fin ? ", terminado" : ", sigue en la próxima vuelta"}`);
    return { statusCode: 200, body: "ok" };
  } catch (err) {
    console.error("Felicitación: " + err.message);
    return { statusCode: 502, body: err.message };
  }
};
