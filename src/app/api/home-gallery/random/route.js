import { readHomeGallery } from "@/lib/home-gallery-cache";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const items = await readHomeGallery();
    const item = items.length ? items[Math.floor(Math.random() * items.length)] : null;

    return NextResponse.json(
      { item },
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
