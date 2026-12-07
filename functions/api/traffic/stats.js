
export async function onRequestGet({ env }) {
  try {
    const now = Math.floor(Date.now() / 1000);
    const onlineThreshold = now - 60;

    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Santiago",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date(now * 1000));

    const dayParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Santiago",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    });

    // Buscar el inicio del día chileno.
    let low = now - 26 * 3600;
    let high = now;

    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (dayParts.format(new Date(mid * 1000)) === today) {
        high = mid;
      } else {
        low = mid + 1;
      }
    }

    const startOfDay = low;
    const currentHour = Math.floor(now / 3600) * 3600;
    const chartStart = currentHour - 23 * 3600;

    const [stats, hourly] = await env.portfolio_db.batch([
      env.portfolio_db.prepare(`
        SELECT
          (SELECT COUNT(*) FROM visits) AS total,
          (SELECT COUNT(*) FROM visits
            WHERE first_seen >= ?) AS today,
          (SELECT COUNT(*) FROM visits
            WHERE last_seen >= ?) AS online
      `).bind(startOfDay, onlineThreshold),

      env.portfolio_db.prepare(`
        SELECT
          (first_seen / 3600) * 3600 AS hour,
          COUNT(*) AS visits
        FROM visits
        WHERE first_seen >= ?
        GROUP BY hour
        ORDER BY hour
      `).bind(chartStart)
    ]);

    const counts = new Map(
      hourly.results.map(row => [row.hour, row.visits])
    );

    const activity = Array.from({ length: 24 }, (_, i) => {
      const hour = chartStart + i * 3600;

      return {
        timestamp: hour,
        visits: counts.get(hour) ?? 0
      };
    });

    return Response.json({
      ...stats.results[0],
      activity,
      timestamp: now
    }, {
      headers: {
        "Cache-Control": "no-store"
      }
    });

  } catch (error) {
    console.error("Stats error:", error);

    return Response.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
