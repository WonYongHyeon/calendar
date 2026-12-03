import { NextResponse } from "next/server";

const CHANNEL_ID = process.env.LIVE_CHECK?.trim() || "";
const CACHE_TTL_MS = 30_000;

let cachedPayload = null;
let cachedAt = 0;

export async function GET() {
  const now = Date.now();

  if (cachedPayload && now - cachedAt < CACHE_TTL_MS) {
    return NextResponse.json(cachedPayload, {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=30",
      },
    });
  }

  if (!CHANNEL_ID) {
    return NextResponse.json({
      isLive: false,
      liveTitle: null,
      concurrentUserCount: 0,
      updatedAt: new Date(now).toISOString(),
    });
  }

  try {
    const res = await fetch(
      `https://api.chzzk.naver.com/service/v2/channels/${CHANNEL_ID}/live-detail`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "application/json",
        },
        cache: "no-store",
      },
    );

    if (!res.ok) {
      throw new Error(`Chzzk API status: ${res.status}`);
    }

    const json = await res.json();
    const content = json?.content ?? {};
    const isLive = content.status === "OPEN";

    cachedPayload = {
      isLive,
      liveTitle: isLive ? content.liveTitle || "방송 중" : null,
      concurrentUserCount: isLive
        ? Number(content.concurrentUserCount || 0)
        : 0,
      updatedAt: new Date(now).toISOString(),
    };
    cachedAt = now;

    return NextResponse.json(cachedPayload, {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=30",
      },
    });
  } catch {
    if (cachedPayload) {
      return NextResponse.json(cachedPayload);
    }

    return NextResponse.json({
      isLive: false,
      liveTitle: null,
      concurrentUserCount: 0,
      updatedAt: new Date(now).toISOString(),
    });
  }
}
