import { sql } from "@vercel/postgres";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const date = new URL(request.url).searchParams.get("date");
  const parsed = date && /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(`${date}T00:00:00.000Z`)
    : null;

  if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || date.startsWith("0000")) {
    return NextResponse.json({ error: "올바르지 않은 날짜입니다." }, { status: 400 });
  }

  try {
    const { rows } = await sql`
      SELECT
        TO_CHAR(date, 'YYYY-MM-DD') AS date_key,
        events, memo, is_break_day, version, break_day_image_id, broadcast_times
      FROM schedules
      WHERE date >= ${date}::date
        AND date < (${date}::date + INTERVAL '2 days')
      ORDER BY date ASC;
    `;

    const schedules = {};
    for (const row of rows) {
      schedules[row.date_key] = {
        events: row.events || [],
        memo: row.memo || "",
        isBreakDay: row.is_break_day || false,
        version: row.version,
        breakDayImageId: row.break_day_image_id,
        broadcastTimes: Array.isArray(row.broadcast_times) ? row.broadcast_times : [],
      };
    }

    return NextResponse.json(schedules, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("일정 조회 오류:", error);
    return NextResponse.json({ error: "일정을 불러오지 못했습니다." }, { status: 500 });
  }
}
