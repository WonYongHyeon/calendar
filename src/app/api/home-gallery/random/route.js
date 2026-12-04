import { sql } from "@vercel/postgres";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { rows } = await sql`
      SELECT image_url, post_url, registered_at
      FROM home_gallery_items
      ORDER BY RANDOM()
      LIMIT 1;
    `;

    return NextResponse.json(
      { item: rows[0] ?? null },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("홈 갤러리 조회 오류:", error);
    return NextResponse.json(
      { error: "홈 이미지를 불러오지 못했습니다." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
