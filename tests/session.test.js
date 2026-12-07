
// Importar el framework nativo de pruebas de Node.js.
import test from "node:test";

// Importar las herramientas de comprobación.
import assert from "node:assert/strict";

// Importar el generador criptográfico de Node.js.
import { randomBytes, randomUUID } from "node:crypto";

// Importar nuestro módulo de sesiones.
import {
    createSession,
    verifySession
} from "../lib/session.js";

// Generar claves independientes para las pruebas.
// No utilizaremos nuestras claves reales.
const SECRET = randomBytes(32).toString("hex");
const OTHER_SECRET = randomBytes(32).toString("hex");


// TEST 01: Validar una sesión legítima.
test("Accept valid session", async () => {

    const token = await createSession(SECRET);
    const session = await verifySession(token, SECRET);

    assert.notEqual(session, null);
    assert.equal(session.sessionId, token.split(".")[0]);
    assert.ok(session.expires > Date.now() / 1000);

});


// TEST 02: Rechazar un identificador manipulado.
test("Reject modified session ID", async () => {

    const token = await createSession(SECRET);
    const [, expires, signature] = token.split(".");

    const modified = `${randomUUID()}.${expires}.${signature}`;

    assert.equal(
        await verifySession(modified, SECRET),
        null
    );

});


// TEST 03: Rechazar una expiración manipulada.
test("Reject modified expiration", async () => {

    const token = await createSession(SECRET);
    const [id, expires, signature] = token.split(".");

    const modified = `${id}.${Number(expires) + 3600}.${signature}`;

    assert.equal(
        await verifySession(modified, SECRET),
        null
    );

});


// TEST 04: Rechazar una firma manipulada.
test("Reject modified signature", async () => {

    const token = await createSession(SECRET);

    const last = token.at(-1);
    const replacement = last === "0" ? "1" : "0";

    const modified = token.slice(0, -1) + replacement;

    assert.equal(
        await verifySession(modified, SECRET),
        null
    );

});


// TEST 05: Rechazar una clave secreta incorrecta.
test("Reject incorrect secret", async () => {

    const token = await createSession(SECRET);

    assert.equal(
        await verifySession(token, OTHER_SECRET),
        null
    );

});


// TEST 06: Rechazar tokens con formatos inválidos.
test("Reject malformed tokens", async () => {

    const invalidTokens = [
        null,
        undefined,
        12345,
        "",
        "invalid-token",
        "a.b.c",
        "a".repeat(300)
    ];

    for (const token of invalidTokens) {

        assert.equal(
            await verifySession(token, SECRET),
            null
        );

    }

});


// TEST 07: Rechazar sesiones expiradas.
test("Reject expired session", async (t) => {

    const token = await createSession(SECRET);

    const [, expires] = token.split(".");

    // Simular que el reloj avanzó hasta después
    // del vencimiento de la sesión.
    t.mock.method(
        Date,
        "now",
        () => (Number(expires) + 1) * 1000
    );

    assert.equal(
        await verifySession(token, SECRET),
        null
    );

});


// TEST 08: Comprobar identificadores independientes.
test("Generate unique session IDs", async () => {

    const first = await createSession(SECRET);
    const second = await createSession(SECRET);

    assert.notEqual(
        first.split(".")[0],
        second.split(".")[0]
    );

});


// TEST 09: Rechazar claves mal configuradas.
test("Reject invalid secret configuration", async () => {

    await assert.rejects(
        () => createSession("invalid-secret"),
        /Invalid SESSION_SECRET/
    );

});
