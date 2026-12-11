import { sql } from "@vercel/postgres";
import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/admin-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { rows } = await sql`
      SELECT image_url, link_url
      FROM week_banner_settings
      WHERE id = 1
      LIMIT 1;
    `;
    const row = rows[0];
    return NextResponse.json(
      { banner: { imageUrl: row?.image_url ?? "", linkUrl: row?.link_url ?? "" } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("주간 배너 설정 조회 오류:", error);
    return NextResponse.json(
      { error: "상단 이미지 설정을 불러오지 못했습니다." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

function isHttpUrl(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function PUT(request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin || !["admin", "super_admin"].includes(admin.role)) {
      return NextResponse.json({ error: "관리자 로그인이 필요합니다." }, { status: 401 });
    }

    const body = await request.json();
    const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
    const linkUrl = typeof body.linkUrl === "string" ? body.linkUrl.trim() : "";
    if (imageUrl.length > 2048 || linkUrl.length > 2048 || !isHttpUrl(imageUrl) || !isHttpUrl(linkUrl)) {
      return NextResponse.json({ error: "이미지와 이동 링크는 올바른 http 또는 https 주소여야 합니다." }, { status: 400 });
    }

    const { rows } = await sql`
      INSERT INTO week_banner_settings (id, image_url, link_url, updated_at)
      VALUES (1, ${imageUrl}, ${linkUrl}, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE
      SET image_url = EXCLUDED.image_url,
          link_url = EXCLUDED.link_url,
          updated_at = CURRENT_TIMESTAMP
      RETURNING image_url, link_url;
    `;
    return NextResponse.json({ banner: { imageUrl: rows[0].image_url, linkUrl: rows[0].link_url } });
  } catch (error) {
    console.error("주간 배너 설정 저장 오류:", error);
    return NextResponse.json({ error: "상단 이미지 설정을 저장하지 못했습니다." }, { status: 500 });
  }
}
