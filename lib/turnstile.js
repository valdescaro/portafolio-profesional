
// Endpoint oficial de validación de Cloudflare.
const VERIFY_ENDPOINT =
    "https://challenges.cloudflare.com/turnstile/v0/siteverify";

// Clave secreta pública destinada exclusivamente a pruebas.
const TEST_SECRET =
    "1x0000000000000000000000000000000AA";

// Acción esperada de nuestro Traffic Monitor.
const EXPECTED_ACTION = "traffic_session";


/**
 * Verifica un token de Cloudflare Turnstile.
 */
export async function verifyTurnstile(
    token,
    env,
    request
) {

    // Validar el formato del token.
    if (
        typeof token !== "string" ||
        token.length === 0 ||
        token.length > 2048
    ) {
        return false;
    }

    const secretKey = env.TURNSTILE_SECRET_KEY;

    const expectedHostname =
        env.TURNSTILE_EXPECTED_HOSTNAME;

    const testMode =
        env.TURNSTILE_TEST_MODE === "true";

    // Comprobar la configuración del servidor.
    if (!secretKey || !expectedHostname) {

        console.error("Turnstile configuration missing");

        return false;
    }

    // Obtener el hostname de la solicitud.
    const hostname = new URL(request.url).hostname;

    const isLocal =
        hostname === "localhost" ||
        hostname === "127.0.0.1";

    // Restringir el modo de pruebas al entorno local.
    if (
        testMode &&
        (!isLocal || secretKey !== TEST_SECRET)
    ) {

        console.error("Invalid Turnstile test configuration");

        return false;
    }

    // Impedir el uso accidental de la clave de prueba
    // cuando el modo de pruebas está desactivado.
    if (!testMode && secretKey === TEST_SECRET) {

        console.error("Test secret rejected");

        return false;
    }

    try {

        const body = new URLSearchParams({
            secret: secretKey,
            response: token
        });

        const response = await fetch(
            VERIFY_ENDPOINT,
            {
                method: "POST",
                body,
                signal: AbortSignal.timeout(5000)
            }
        );

        if (!response.ok) {
            return false;
        }

        const result = await response.json();

        // Cloudflare debe aceptar el token.
        if (result.success !== true) {
            return false;
        }

        // Las claves de prueba devuelven metadatos
        // simulados, diferentes de los reales.
        if (testMode) {
            return true;
        }

        // Verificar el dominio autorizado.
        if (result.hostname !== expectedHostname) {

            console.warn("Turnstile hostname mismatch");

            return false;
        }

        // Verificar la acción autorizada.
        if (result.action !== EXPECTED_ACTION) {

            console.warn("Turnstile action mismatch");

            return false;
        }

        return true;

    } catch (error) {

        console.error("Turnstile verification error:", error);

        return false;

    }

}
