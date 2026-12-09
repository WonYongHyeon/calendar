import { sql } from "@vercel/postgres";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getKstDateRange(dateKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey || "");
  if (!match) return null;

  const [, year, month, day] = match;
  const dayStartUtc = Date.UTC(Number(year), Number(month) - 1, Number(day));
  const parsed = new Date(dayStartUtc);
  if (
    parsed.getUTCFullYear() !== Number(year) ||
    parsed.getUTCMonth() + 1 !== Number(month) ||
    parsed.getUTCDate() !== Number(day)
  ) {
    return null;
  }

  const kstOffsetMs = 9 * 60 * 60 * 1000;
  return {
    start: new Date(dayStartUtc - kstOffsetMs).toISOString(),
    end: new Date(dayStartUtc + 24 * 60 * 60 * 1000 - kstOffsetMs).toISOString(),
  };
}

export async function GET(request) {
  try {
    const dateKey = new URL(request.url).searchParams.get("date");
    if (dateKey) {
      const range = getKstDateRange(dateKey);
      if (!range) {
        return NextResponse.json(
          { error: "날짜 형식이 올바르지 않아요." },
          { status: 400, headers: { "Cache-Control": "no-store" } },
        );
      }

      const { rows } = await sql`
        SELECT live_title, event_type, live_category, observed_at
        FROM broadcast_title_history
        WHERE observed_at >= ${range.start}::timestamptz
          AND observed_at < ${range.end}::timestamptz
        ORDER BY observed_at DESC, id DESC;
      `;

      return NextResponse.json(
        { items: rows },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const { rows } = await sql`
      SELECT live_title, event_type, live_category, observed_at
      FROM broadcast_title_history
      ORDER BY observed_at DESC, id DESC
      LIMIT 6;
    `;

    return NextResponse.json(
      { items: rows },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("방송 제목 기록 조회 오류:", error);
    return NextResponse.json(
      { error: "방송 제목 기록을 불러오지 못했어요." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
