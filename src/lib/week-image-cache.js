import { getCloudflareContext } from "@opennextjs/cloudflare";

export const WEEK_IMAGE_SVG_CACHE_KEY = "week-schedule-svg:v8";
export const WEEK_IMAGE_PNG_CACHE_KEY = "week-schedule-png:v3";

const KV_CACHE_TTL_SECONDS = 300;
const KV_FALLBACK_CACHE_TTL_SECONDS = 60;
const MEMORY_CACHE_TTL_MS = 60_000;
const MEMORY_FALLBACK_CACHE_TTL_MS = 15_000;
const GITHUB_WORKFLOW_DISPATCH_URL =
  "https://api.github.com/repos/WonYongHyeon/calendar/actions/workflows/update-week-image-png.yml/dispatches";

let svgMemoryCache = null;
let pngMemoryCache = null;

function getRuntimeContext() {
  try {
    return getCloudflareContext();
  } catch {
    return null;
  }
}

function getKvBinding() {
  return getRuntimeContext()?.env?.TITLE_STATE ?? null;
}

export function readWeekImageMemoryCache(todayKey, now = Date.now()) {
  if (
    svgMemoryCache &&
    svgMemoryCache.todayKey === todayKey &&
    svgMemoryCache.expiresAt > now
  ) {
    return { svg: svgMemoryCache.svg, textMode: svgMemoryCache.textMode };
  }
  return null;
}

export function writeWeekImageMemoryCache(todayKey, svg, textMode, now = Date.now()) {
  svgMemoryCache = {
    todayKey,
    svg,
    textMode,
    expiresAt:
      now +
      (textMode === "path"
        ? MEMORY_CACHE_TTL_MS
        : MEMORY_FALLBACK_CACHE_TTL_MS),
  };
}

export function readWeekImagePngMemoryCache(todayKey, now = Date.now()) {
  if (
    pngMemoryCache &&
    pngMemoryCache.todayKey === todayKey &&
    pngMemoryCache.expiresAt > now
  ) {
    return pngMemoryCache.data;
  }
  return null;
}

export function writeWeekImagePngMemoryCache(todayKey, data, now = Date.now()) {
  pngMemoryCache = {
    todayKey,
    data,
    expiresAt: now + MEMORY_CACHE_TTL_MS,
  };
}

export async function readWeekImageCache(todayKey) {
  const kv = getKvBinding();
  if (!kv) return null;

  try {
    const cached = await kv.get(WEEK_IMAGE_SVG_CACHE_KEY, "json");
    if (
      cached &&
      cached.todayKey === todayKey &&
      typeof cached.svg === "string" &&
      cached.svg
    ) {
      return {
        svg: cached.svg,
        textMode: cached.textMode === "path" ? "path" : "text",
      };
    }
  } catch (error) {
    console.error("주간 일정 이미지 KV 캐시 조회 실패", error?.name, error?.message);
  }
  return null;
}

export async function writeWeekImageCache(todayKey, svg, textMode) {
  writeWeekImageMemoryCache(todayKey, svg, textMode);
  const kv = getKvBinding();
  if (!kv) return;

  try {
    await kv.put(
      WEEK_IMAGE_SVG_CACHE_KEY,
      JSON.stringify({ todayKey, svg, textMode }),
      {
        expirationTtl:
          textMode === "path"
            ? KV_CACHE_TTL_SECONDS
            : KV_FALLBACK_CACHE_TTL_SECONDS,
      },
    );
  } catch (error) {
    console.error("주간 일정 이미지 KV 캐시 저장 실패", error?.name, error?.message);
  }
}

export async function readWeekImagePngCache(todayKey) {
  const memPng = readWeekImagePngMemoryCache(todayKey);
  if (memPng) {
    return { data: memPng, cacheStatus: "memory" };
  }

  const kv = getKvBinding();
  if (!kv) return null;

  try {
    const result = await kv.getWithMetadata(WEEK_IMAGE_PNG_CACHE_KEY, "arrayBuffer");
    const metadataTodayKey = result?.metadata?.todayKey;
    if (
      result?.value &&
      result.value.byteLength > 0 &&
      metadataTodayKey === todayKey
    ) {
      writeWeekImagePngMemoryCache(todayKey, result.value);
      return { data: result.value, cacheStatus: "kv" };
    }
  } catch (error) {
    console.error("주간 일정 PNG KV 캐시 조회 실패", error?.name, error?.message);
  }
  return null;
}

export async function invalidateWeekImageCache() {
  svgMemoryCache = null;
  pngMemoryCache = null;
  const kv = getKvBinding();
  if (!kv) return;

  try {
    await Promise.all([
      kv.delete(WEEK_IMAGE_SVG_CACHE_KEY),
      kv.delete(WEEK_IMAGE_PNG_CACHE_KEY),
    ]);
  } catch (error) {
    console.error("주간 일정 이미지 KV 캐시 삭제 실패", error?.name, error?.message);
  }
}

export async function triggerWeekImagePngWorkflow() {
  const context = getRuntimeContext();
  const token = context?.env?.GITHUB_DISPATCH_TOKEN?.trim();
  if (!token) return;

  const requestPromise = fetch(GITHUB_WORKFLOW_DISPATCH_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "haevelyn-calendar-worker",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify({ ref: "main" }),
    signal: AbortSignal.timeout(3000),
  })
    .then((response) => {
      if (!response.ok) {
        console.error("주간 일정 PNG 워크플로 호출 실패", response.status);
      }
    })
    .catch((error) => {
      console.error("주간 일정 PNG 워크플로 호출 오류", error?.name, error?.message);
    });

  if (typeof context?.ctx?.waitUntil === "function") {
    context.ctx.waitUntil(requestPromise);
    return;
  }

  await requestPromise;
}
