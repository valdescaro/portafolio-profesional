export async function onRequestPost({ request, env }) {
  try {
    const { session_id } = await request.json();

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (
      typeof session_id !== "string" ||
      !uuidPattern.test(session_id)
    ) {
      return Response.json(
        { error: "Invalid session_id" },
        { status: 400 }
      );
    }

    const now = Math.floor(Date.now() / 1000);

    await env.portfolio_db.prepare(`
      INSERT INTO visits (
        session_id,
        first_seen,
        last_seen
      )
      VALUES (?, ?, ?)
      ON CONFLICT(session_id)
      DO UPDATE SET
        last_seen = MAX(visits.last_seen, excluded.last_seen)
    `)
      .bind(session_id, now, now)
      .run();

    return Response.json({
      success: true,
      timestamp: now
    });

  } catch (error) {
    console.error("Heartbeat error:", error);

    return Response.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
