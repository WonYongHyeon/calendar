import { sql } from "@vercel/postgres";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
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
