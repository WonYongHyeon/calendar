import { sql } from "@vercel/postgres";
import { NextResponse } from "next/server";

import { getCurrentAdmin } from "@/lib/admin-session";
import { readHomeGallery, refreshHomeGalleryCache } from "@/lib/home-gallery-cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const items = await readHomeGallery();

    return NextResponse.json(
      { items },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("홈 갤러리 목록 조회 오류:", error);
    return NextResponse.json(
      { error: "홈 이미지 목록을 불러오지 못했습니다." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(request) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
    }
    if (!["admin", "super_admin"].includes(admin.role)) {
      return NextResponse.json({ error: "관리자만 이미지를 등록할 수 있습니다." }, { status: 403 });
    }

    const body = await request.json();
    const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
    const postUrl = typeof body.postUrl === "string" ? body.postUrl.trim() : "";

    if (
      imageUrl.length > 2048 || !isHttpUrl(imageUrl) ||
      postUrl.length > 2048 || !isHttpUrl(postUrl)
    ) {
      return NextResponse.json(
        { error: "올바른 이미지·게시글 URL을 입력해 주세요." },
        { status: 400 },
      );
    }

    const { rows } = await sql`
      INSERT INTO home_gallery_items (image_url, post_url)
      VALUES (${imageUrl}, ${postUrl})
      RETURNING image_url, post_url, registered_at;
    `;

    await refreshHomeGalleryCache();

    return NextResponse.json({ item: rows[0] }, { status: 201 });
  } catch (error) {
    console.error("홈 갤러리 등록 오류:", error);
    return NextResponse.json(
      { error: "이미지를 등록하지 못했습니다." },
      { status: 500 },
    );
  }
}
