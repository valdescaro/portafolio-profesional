
// Importar nuestro módulo de verificación criptográfica.
import {
    verifySession
} from "../../../lib/session.js";

// Intervalo mínimo entre actualizaciones de una sesión.
const MIN_HEARTBEAT_INTERVAL = 20;


/**
 * Registra o actualiza una sesión autorizada.
 *
 * POST /api/traffic/heartbeat
 */
export async function onRequestPost({ request, env }) {

    try {

        // Obtener la cabecera de autorización HTTP.
        const authorization =
            request.headers.get("Authorization") || "";

        // Extraer el token Bearer.
        const match = authorization.match(
            /^Bearer ([^\s]+)$/i
        );

        // Rechazar solicitudes sin credenciales.
        if (!match) {

            return Response.json(
                { error: "Authorization required" },
                { status: 401 }
            );

        }

        // Verificar la autenticidad y vigencia del token.
        const session = await verifySession(
            match[1],
            env.SESSION_SECRET
        );

        // Rechazar sesiones inválidas o expiradas.
        if (!session) {

            return Response.json(
                { error: "Invalid or expired session" },
                { status: 401 }
            );

        }

        // Obtener el UUID autorizado por el servidor.
        const sessionId = session.sessionId;

        // Obtener el tiempo actual en segundos Unix.
        const now = Math.floor(Date.now() / 1000);

        // Registrar la sesión o actualizar su actividad.
        // Evitar escrituras demasiado frecuentes.
        const result = await env.portfolio_db.prepare(`
            INSERT INTO visits (
                session_id,
                first_seen,
                last_seen
            )
            VALUES (?, ?, ?)

            ON CONFLICT(session_id)
            DO UPDATE SET
                last_seen = excluded.last_seen

            WHERE excluded.last_seen >=
                visits.last_seen + ?
        `).bind(
            sessionId,
            now,
            now,
            MIN_HEARTBEAT_INTERVAL
        ).run();

        // Informar si se modificó algún registro.
        return Response.json(
            {
                success: true,
                updated: result.meta.changes > 0,
                timestamp: now
            },
            {
                headers: {
                    "Cache-Control": "no-store"
                }
            }
        );

    } catch (error) {

        // Registrar errores internos.
        console.error("Heartbeat error:", error);

        return Response.json(
            { error: "Internal server error" },
            { status: 500 }
        );

    }

}
