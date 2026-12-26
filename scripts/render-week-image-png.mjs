import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";

const require = createRequire(import.meta.url);
const { Resvg } = require(process.env.RESVG_PACKAGE_PATH || "@resvg/resvg-js");

const DEFAULT_SVG_URL =
  "https://calendar.haevelyn.workers.dev/week/image?format=svg&refresh=1";
const DEFAULT_PNG_WIDTH = 1480; // 740px * 2x supersampling (exact 2:1 for Naver cafe_wa740)
const DEFAULT_OUTPUT_PATH = "/tmp/week-schedule.png";
const DEFAULT_METADATA_PATH = "/tmp/week-schedule.metadata.json";

function koreanTodayKey() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type) => parts.find((part) => part.type === type)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

async function main() {
  const svgUrl = process.env.SVG_SOURCE_URL?.trim() || DEFAULT_SVG_URL;
  const pngWidth = Number(process.env.PNG_WIDTH || DEFAULT_PNG_WIDTH);
  const outputPath = resolve(process.env.PNG_OUTPUT_PATH || DEFAULT_OUTPUT_PATH);
  const metadataPath = resolve(
    process.env.PNG_METADATA_PATH || DEFAULT_METADATA_PATH,
  );

  if (!Number.isFinite(pngWidth) || pngWidth < 100 || pngWidth > 4096) {
    throw new Error(`Invalid PNG_WIDTH: ${process.env.PNG_WIDTH}`);
  }

  const response = await fetch(svgUrl, {
    headers: { Accept: "image/svg+xml" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`SVG fetch failed with status ${response.status}`);
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("image/svg+xml")) {
    throw new Error(`Unexpected Content-Type: ${contentType}`);
  }

  const textMode = response.headers.get("x-week-text-mode");
  if (textMode !== "path") {
    throw new Error(
      `Refusing to render PNG because text mode is "${textMode ?? "unknown"}" instead of "path".`,
    );
  }

  const svg = await response.text();
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: Math.round(pngWidth) },
    background: "#f7f8ff",
  });
  const rendered = resvg.render();
  const pngBuffer = rendered.asPng();
  const todayKey = koreanTodayKey();

  await mkdir(dirname(outputPath), { recursive: true });
  await mkdir(dirname(metadataPath), { recursive: true });
  await writeFile(outputPath, pngBuffer);
  await writeFile(
    metadataPath,
    JSON.stringify({ todayKey, width: rendered.width, height: rendered.height }),
  );

  console.log(
    `Rendered ${outputPath} (${rendered.width}x${rendered.height}, ${pngBuffer.byteLength} bytes, todayKey=${todayKey})`,
  );
}

main().catch((error) => {
  console.error("주간 일정 PNG 생성 실패:", error?.message || error);
  process.exit(1);
});
