
/**
 * Verifica un token de Cloudflare Turnstile.
 *
 * @param {string} token - Token generado por el cliente.
 * @param {string} secretKey - Clave privada del servidor.
 * @returns {Promise<boolean>} Resultado de la validación.
 */
export async function verifyTurnstile(token, secretKey) {

    // Dirección oficial de la API de validación.
    const endpoint =
        "https://challenges.cloudflare.com/turnstile/v0/siteverify";

    // Validar la existencia y longitud del token.
    if (
        typeof token !== "string" ||
        token.length === 0 ||
        token.length > 2048
    ) {
        return false;
    }

    // Comprobar que el servidor tenga su clave privada.
    if (!secretKey) {
        console.error("Turnstile secret key is missing");
        return false;
    }

    try {

        // Preparar los parámetros de la solicitud.
        const body = new URLSearchParams({
            secret: secretKey,
            response: token
        });

        // Consultar la API de Cloudflare.
        const response = await fetch(endpoint, {
            method: "POST",
            body,
            signal: AbortSignal.timeout(5000)
        });

        // Comprobar el estado HTTP.
        if (!response.ok) {
            return false;
        }

        // Interpretar la respuesta JSON.
        const result = await response.json();

        // Retornar el resultado de la verificación.
        return result.success === true;

    } catch (error) {

        // Ante un fallo, rechazar la validación.
        console.error("Turnstile verification error:", error);

        return false;
    }
}
