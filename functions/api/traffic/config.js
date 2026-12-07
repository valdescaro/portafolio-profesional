
// GET /api/traffic/config
export async function onRequestGet({ env }) {

    // Obtener exclusivamente la clave pública.
    const siteKey = env.TURNSTILE_SITE_KEY;

    // Comprobar que esté configurada.
    if (!siteKey) {

        return Response.json(
            { error: "Turnstile configuration missing" },
            { status: 503 }
        );

    }

    // Entregar la configuración pública al navegador.
    return Response.json(
        {
            turnstile_site_key: siteKey
        },
        {
            headers: {
                "Cache-Control": "no-store"
            }
        }
    );

}
