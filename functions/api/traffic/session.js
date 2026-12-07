
// Importar nuestro módulo de validación de Turnstile.
import {
    verifyTurnstile
} from "../../../lib/turnstile.js";

// Importar nuestro módulo criptográfico.
import {
    createSession
} from "../../../lib/session.js";


/**
 * Autoriza una nueva sesión de Traffic Monitor.
 *
 * POST /api/traffic/session
 */
export async function onRequestPost({ request, env }) {

    try {

        // Comprobar el tipo de contenido recibido.
        const contentType =
            request.headers.get("Content-Type") || "";

        if (!contentType.toLowerCase().startsWith("application/json")) {

            return Response.json(
                { error: "Unsupported content type" },
                { status: 415 }
            );

        }

        // Interpretar el cuerpo de la solicitud.
        let data;

        try {
            data = await request.json();
        } catch {
            return Response.json(
                { error: "Invalid JSON" },
                { status: 400 }
            );
        }

        // Obtener el token generado por Turnstile.
        const token = data?.token;

        // Validar el formato del token.
        if (
            typeof token !== "string" ||
            token.length === 0 ||
            token.length > 2048
        ) {

            return Response.json(
                { error: "Invalid Turnstile token" },
                { status: 400 }
            );

        }

        // Verificar el token con Cloudflare.
        const valid = await verifyTurnstile(
            token,
            env.TURNSTILE_SECRET_KEY
        );

        // Rechazar visitantes no autorizados.
        if (!valid) {

            return Response.json(
                { error: "Turnstile verification failed" },
                { status: 403 }
            );

        }

        // Generar una sesión firmada por nuestro servidor.
        const sessionToken = await createSession(
            env.SESSION_SECRET
        );

        // Entregar la sesión autorizada al navegador.
        return Response.json(
            {
                success: true,
                session_token: sessionToken
            },
            {
                status: 201,
                headers: {
                    "Cache-Control": "no-store"
                }
            }
        );

    } catch (error) {

        // Registrar errores internos sin exponer secretos.
        console.error("Session creation error:", error);

        return Response.json(
            { error: "Internal server error" },
            { status: 500 }
        );

    }

}
