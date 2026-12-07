
// Duración de una sesión autorizada: 24 horas.
const SESSION_TTL = 24 * 60 * 60;

// Codificador de texto a bytes.
const encoder = new TextEncoder();

// Patrón para validar identificadores UUID v4.
const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;


/**
 * Convierte una cadena hexadecimal en bytes.
 */
function hexToBytes(hex) {

    return Uint8Array.from(
        hex.match(/.{2}/g),
        byte => parseInt(byte, 16)
    );
}


/**
 * Convierte bytes en una cadena hexadecimal.
 */
function bytesToHex(bytes) {

    return Array.from(
        new Uint8Array(bytes),
        byte => byte.toString(16).padStart(2, "0")
    ).join("");
}


/**
 * Importa la clave secreta para operaciones HMAC-SHA256.
 */
async function importKey(secret) {

    // Exigir una clave hexadecimal de 256 bits.
    if (
        typeof secret !== "string" ||
        !/^[0-9a-f]{64}$/i.test(secret)
    ) {
        throw new Error("Invalid SESSION_SECRET");
    }

    return crypto.subtle.importKey(
        "raw",
        hexToBytes(secret),
        {
            name: "HMAC",
            hash: "SHA-256"
        },
        false,
        ["sign", "verify"]
    );
}


/**
 * Genera un token de sesión firmado.
 */
export async function createSession(secret) {

    // Generar un identificador único desde el servidor.
    const sessionId = crypto.randomUUID();

    // Obtener el tiempo actual en segundos Unix.
    const now = Math.floor(Date.now() / 1000);

    // Calcular la fecha de expiración.
    const expires = now + SESSION_TTL;

    // Construir el mensaje que será firmado.
    const payload = `${sessionId}.${expires}`;

    // Importar la clave criptográfica.
    const key = await importKey(secret);

    // Generar la firma HMAC-SHA256.
    const signature = await crypto.subtle.sign(
        "HMAC",
        key,
        encoder.encode(payload)
    );

    // Construir el token completo.
    return `${payload}.${bytesToHex(signature)}`;
}


/**
 * Verifica un token de sesión.
 *
 * Retorna los datos de la sesión si es válido.
 * Retorna null si es inválido o ha expirado.
 */
export async function verifySession(token, secret) {

    // Validar el tipo y tamaño del token.
    if (
        typeof token !== "string" ||
        token.length > 256
    ) {
        return null;
    }

    // Separar los componentes del token.
    const parts = token.split(".");

    if (parts.length !== 3) {
        return null;
    }

    const [sessionId, expiration, signature] = parts;

    // Validar el identificador.
    if (!UUID_PATTERN.test(sessionId)) {
        return null;
    }

    // Validar el formato de la expiración.
    if (!/^\d{1,12}$/.test(expiration)) {
        return null;
    }

    // Validar el formato de la firma.
    if (!/^[0-9a-f]{64}$/i.test(signature)) {
        return null;
    }

    const expires = Number(expiration);
    const now = Math.floor(Date.now() / 1000);

    // Rechazar sesiones expiradas.
    if (
        !Number.isSafeInteger(expires) ||
        expires <= now
    ) {
        return null;
    }

    // Reconstruir el mensaje original.
    const payload = `${sessionId}.${expiration}`;

    // Importar la clave criptográfica.
    const key = await importKey(secret);

    // Verificar criptográficamente la firma.
    const valid = await crypto.subtle.verify(
        "HMAC",
        key,
        hexToBytes(signature),
        encoder.encode(payload)
    );

    // Rechazar firmas inválidas.
    if (!valid) {
        return null;
    }

    // Retornar los datos de la sesión autorizada.
    return {
        sessionId,
        expires
    };
}
