import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 30_000;

let cachedPayload = null;
let cachedAt = 0;
let cachedChannelId = "";

function getChannelId() {
  try {
    const runtimeChannelId = getCloudflareContext().env?.LIVE_CHECK?.trim();
    if (runtimeChannelId) return runtimeChannelId;
  } catch {
    // Local Next.js development uses .env.local instead of Cloudflare bindings.
  }

  try {
    return typeof process !== "undefined" ? process.env?.LIVE_CHECK?.trim() || "" : "";
  } catch {
    return "";
  }
}

export async function GET() {
  const now = Date.now();
  const channelId = getChannelId();

  if (!channelId) {
    console.error("LIVE_CHECK is not configured for this runtime.");
    return NextResponse.json(
      { error: "방송 채널 설정을 확인해 주세요.", status: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (cachedPayload && cachedChannelId === channelId && now - cachedAt < CACHE_TTL_MS) {
    return NextResponse.json(cachedPayload, {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=30",
      },
    });
  }

  try {
    const res = await fetch(
      `https://api.chzzk.naver.com/service/v2/channels/${channelId}/live-detail`,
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
    cachedChannelId = channelId;

    return NextResponse.json(cachedPayload, {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=30",
      },
    });
  } catch (error) {
    console.error("Chzzk live status request failed:", error);
    if (cachedPayload && cachedChannelId === channelId) {
      return NextResponse.json(cachedPayload);
    }

    return NextResponse.json(
      { error: "방송 상태를 불러오지 못했어요.", status: "unavailable" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
