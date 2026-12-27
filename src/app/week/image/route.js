import { sql } from "@vercel/postgres";
import * as opentype from "opentype.js";
import {
  readWeekImageCache,
  readWeekImageMemoryCache,
  readWeekImagePngCache,
  writeWeekImageCache,
  writeWeekImageMemoryCache,
} from "@/lib/week-image-cache";

export const dynamic = "force-dynamic";

// Naver Cafe's two-column banner canvas is 828px wide. Keep the existing
// 740x400 vector artboard and serve it at 2x resolution for Cafe's image pipeline.
// 714 / 7 = 102 exact integer column width on the vector artboard.
const VIEWBOX_WIDTH = 740;
const VIEWBOX_HEIGHT = 400;
const WIDTH = 1656;
const HEIGHT = 895;

const FRAME = { x: 6, y: 6, width: 728, height: 388 };
const GRID = { x: 13, y: 74, width: 714, height: 312 };
const DAY_WIDTH = 102;
const DAY_NAMES = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const EVENT_COLORS = {
  morning: "#d6eaff",
  evening: "#ffcaca",
  type1: "#d6eaff",
  type2: "#ffcaca",
  type3: "#e8ddff",
  type4: "#d4f4e0",
  personal: "#ffedbd",
  default: "#d6eaff",
};

// Legacy Safari UA makes Google Fonts CSS2 serve TrueType/OpenType instead of WOFF2,
// which opentype.js 2.x can parse without an external WOFF2 decompressor.
const LEGACY_TTF_USER_AGENT =
  "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1";

function escapeXml(value) {
  return String(value ?? "").replace(/[&<>\"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '\"': "&quot;",
    "'": "&apos;",
  })[character]);
}

function koreanToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type) => parts.find((part) => part.type === type)?.value;
  return new Date(Date.UTC(Number(value("year")), Number(value("month")) - 1, Number(value("day"))));
}

function dateKey(date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function shortDate(date) {
  return `${date.getUTCMonth() + 1}.${String(date.getUTCDate()).padStart(2, "0")}`;
}

function mondayOf(date) {
  const monday = new Date(date);
  const weekday = monday.getUTCDay();
  monday.setUTCDate(monday.getUTCDate() + (weekday === 0 ? -6 : 1 - weekday));
  return monday;
}

function charUnits(char) {
  const code = char.codePointAt(0) ?? 0;
  if (code <= 0x20) return 0.35;
  if (code <= 0x7f) return 0.58;
  return 1;
}

function clipTextByUnits(value, maxUnits) {
  const text = String(value ?? "").trim().replace(/\s+/g, " ");
  const chars = [...text];
  let units = 0;
  for (let i = 0; i < chars.length; i += 1) {
    units += charUnits(chars[i]);
  }
  if (units <= maxUnits) return text;

  let result = "";
  let used = 0;
  const limit = Math.max(1, maxUnits - 0.85);
  for (const char of chars) {
    const next = charUnits(char);
    if (used + next > limit) break;
    result += char;
    used += next;
  }
  return `${result.trimEnd()}…`;
}

function textUnits(value) {
  let units = 0;
  for (const char of String(value ?? "")) units += charUnits(char);
  return units;
}

function wrapByUnits(value, maxUnits, maxLines = 2) {
  const sourceLines = String(value ?? "")
    .trim()
    .split(/\n+/)
    .map((line) => line.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  const lines = [];
  let truncated = false;

  for (let lineIndex = 0; lineIndex < sourceLines.length; lineIndex += 1) {
    const words = sourceLines[lineIndex].split(" ").filter(Boolean);
    let current = "";

    for (let wordIndex = 0; wordIndex < words.length; wordIndex += 1) {
      const word = words[wordIndex];
      const candidate = current ? `${current} ${word}` : word;

      if (textUnits(candidate) <= maxUnits) {
        current = candidate;
        continue;
      }

      if (current) {
        if (lines.length + 1 >= maxLines) {
          lines.push(current);
          truncated = true;
          break;
        }
        lines.push(current);
        current = "";
      }

      // Single word longer than one line: split by character units.
      const chars = [...word];
      let chunk = "";
      for (let i = 0; i < chars.length; i += 1) {
        const nextChunk = chunk + chars[i];
        if (chunk && textUnits(nextChunk) > maxUnits) {
          if (lines.length + 1 >= maxLines) {
            lines.push(chunk);
            truncated = true;
            break;
          }
          lines.push(chunk);
          chunk = chars[i];
        } else {
          chunk = nextChunk;
        }
      }
      if (truncated) break;
      current = chunk;
    }

    if (truncated) break;
    if (current) {
      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
      lines.push(current);
    }
    if (lines.length >= maxLines && lineIndex < sourceLines.length - 1) {
      truncated = true;
      break;
    }
  }

  if (truncated && lines.length > 0) {
    lines[lines.length - 1] = clipTextByUnits(`${lines[lines.length - 1]}…`, maxUnits);
  }
  return lines;
}

function renderEvent(event, x, y) {
  const title = typeof event?.text === "string" ? event.text.trim() : "";
  if (!title) return { svg: "", height: 0 };

  const dot = EVENT_COLORS[event?.scheduleType] || EVENT_COLORS.default;
  const memo = typeof event?.memo === "string" ? event.memo.trim() : "";
  const titleLines = wrapByUnits(title, 7.6, 2);
  const titleSvg = titleLines
    .map(
      (line, index) =>
        `<text x="${x + 15}" y="${y + 10 + index * 14}" font-size="11.5" font-weight="700" fill="#1f243d">${escapeXml(line)}</text>`,
    )
    .join("");
  let svg = `<circle cx="${x + 8}" cy="${y + 6}" r="3.2" fill="${dot}"/>${titleSvg}`;
  let height = 14 + 14 * (titleLines.length - 1);

  if (memo) {
    const memoLines = wrapByUnits(memo, 8.2, 2);
    const memoTop = y + height + 13;
    const memoSvg = memoLines
      .map(
        (line, index) =>
          `<text x="${x + 16}" y="${memoTop + index * 13}" font-size="10" font-weight="400" fill="#475070">${escapeXml(line)}</text>`,
      )
      .join("");
    const memoRuleStart = y + height + 4;
    const memoRuleHeight = 10 + 13 * Math.max(0, memoLines.length - 1);
    svg += `<path d="M ${x + 8} ${memoRuleStart} v ${memoRuleHeight}" stroke="#c2cae6" stroke-width="2" stroke-linecap="round"/>${memoSvg}`;
    height += 13 * memoLines.length + 5;
  }
  return { svg, height };
}

function renderDay(date, index, record, todayKey) {
  const x = GRID.x + index * DAY_WIDTH;
  const centerX = x + DAY_WIDTH / 2;
  const dayKey = dateKey(date);
  const isToday = dayKey === todayKey;
  const isSaturday = index === 5;
  const isSunday = index === 6;
  const times = Array.isArray(record?.broadcast_times) ? record.broadcast_times : [];
  const events = Array.isArray(record?.events) ? record.events : [];
  const isBreakDay = Boolean(record?.is_break_day);

  let content = "";
  let y = GRID.y + 62;
  if (isBreakDay) {
    content = `<text x="${centerX}" y="${GRID.y + 60}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#6f768e">휴방</text>`;
  } else {
    if (times.length) {
      content += `<text x="${centerX}" y="${GRID.y + 47}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#4c59b0">${escapeXml(times.join("  "))}</text>`;
    }
    const visibleEvents = [];
    // Reserve the bottom strip for +N more and the TODAY badge.
    const contentLimit = GRID.y + GRID.height - 50;
    for (const event of events.slice(0, 4)) {
      const rendered = renderEvent(event, x, y);
      if (rendered.height === 0) continue;
      if (y + rendered.height > contentLimit) break;
      content += rendered.svg;
      visibleEvents.push(event);
      y += rendered.height + 11;
    }
    const hiddenCount = Math.max(0, events.length - visibleEvents.length);
    if (hiddenCount) {
      content += `<text x="${centerX}" y="${GRID.y + GRID.height - 36}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#4c59b0">+${hiddenCount}개 더보기</text>`;
    }
    if (!times.length && !events.length) {
      content += `<text x="${centerX}" y="${GRID.y + 56}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#8288a0">일정 없음</text>`;
    }
  }

  const dateTextColor = isToday
    ? "#4c59b0"
    : isSunday
      ? "#6753aa"
      : isSaturday
        ? "#2c6db2"
        : "#4c59b0";
  const background = `<rect x="${x}" y="${GRID.y}" width="${DAY_WIDTH}" height="${GRID.height}" fill="#ffffff"/>`;
  const dateAndDay = `<text x="${centerX}" y="${GRID.y + 26}" text-anchor="middle" font-size="13" font-weight="800" fill="${dateTextColor}">${shortDate(date)} ${DAY_NAMES[index]}</text>`;
  const todayBadge = isToday
    ? `<rect x="${centerX - 30}" y="${GRID.y + GRID.height - 28}" width="60" height="20" rx="10" fill="#5b69bf"/><text x="${centerX}" y="${GRID.y + GRID.height - 14}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#ffffff">TODAY</text>`
    : "";

  return `${background}${dateAndDay}${content}${todayBadge}`;
}

function calendarIcon() {
  return `<rect x="20.5" y="29.5" width="24" height="24" rx="4" fill="#fff" stroke="#b9c2e4" stroke-width="1"/><rect x="20" y="29" width="25" height="7" rx="3" fill="#e9a68e"/><path d="M26 26v6 M39 26v6" stroke="#66708c" stroke-width="2" stroke-linecap="round"/><path d="M24 41h4 M30.5 41h4 M37 41h4 M24 47h4 M30.5 47h4 M37 47h4" stroke="#858fb0" stroke-width="1.5"/>`;
}

function decodeXml(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

async function convertScheduleTextToPaths(svg) {
  try {
    const textNodes = [...svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)];
    const visibleText = textNodes.map(([, , text]) => decodeXml(text)).join("");
    const fontCssUrl = new URL("https://fonts.googleapis.com/css2");
    fontCssUrl.searchParams.set("family", "Noto Sans KR:wght@400;700");
    fontCssUrl.searchParams.set("text", [...new Set(visibleText)].join(""));

    const cssResponse = await fetch(fontCssUrl, {
      headers: {
        "User-Agent": LEGACY_TTF_USER_AGENT,
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!cssResponse.ok) throw new Error(`font css ${cssResponse.status}`);
    const css = await cssResponse.text();

    const fonts = new Map();
    for (const [, face] of css.matchAll(/@font-face\s*\{([^}]+)\}/g)) {
      const weight = Number(face.match(/font-weight:\s*(\d+)/)?.[1]);
      const rawUrl = face.match(/src:\s*url\(([^)]+)\)/)?.[1];
      if (!weight || !rawUrl || fonts.has(weight)) continue;
      const fontUrl = rawUrl.trim().replace(/^['"]|['"]$/g, "");
      if (/\.woff2(?:$|\?)/i.test(fontUrl) || /format\(['"]woff2['"]\)/i.test(face)) {
        continue;
      }
      const fontResponse = await fetch(fontUrl, { signal: AbortSignal.timeout(5000) });
      if (!fontResponse.ok) continue;
      fonts.set(weight, opentype.parse(await fontResponse.arrayBuffer()));
    }
    if (!fonts.size) throw new Error("compatible font files unavailable");

    const convertedSvg = svg.replace(/<text\b([^>]*)>([\s\S]*?)<\/text>/g, (node, rawAttributes, rawText) => {
      const attributes = Object.fromEntries(
        [...rawAttributes.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]),
      );
      const text = decodeXml(rawText);
      const fontSize = Number(attributes["font-size"] || 12);
      const weight = Number(attributes["font-weight"] || 400);
      const font = fonts.get(weight >= 600 ? 700 : 400) || fonts.values().next().value;
      const letterSpacing = Number(attributes["letter-spacing"] || 0);
      const tracking = fontSize ? (letterSpacing / fontSize) * 1000 : 0;
      const advance = font.getAdvanceWidth(text, fontSize, { kerning: true, tracking });
      let x = Number(attributes.x || 0);
      if (attributes["text-anchor"] === "middle") x -= advance / 2;
      if (attributes["text-anchor"] === "end") x -= advance;
      const path = font.getPath(text, x, Number(attributes.y || 0), fontSize, { kerning: true, tracking });
      const pathData = path.toPathData(2);
      if (!pathData) return node;
      return `<path d="${pathData}" fill="${attributes.fill || "#000000"}"/>`;
    });

    return { svg: convertedSvg, textMode: "path" };
  } catch (error) {
    console.error("주간 일정 이미지 한글 경로 생성 실패", error?.name, error?.message);
    return { svg, textMode: "text" };
  }
}

function buildPngResponse(pngBuffer, cacheStatus) {
  return new Response(pngBuffer, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=300",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "X-Week-Format": "png",
      "X-Week-Cache": cacheStatus,
    },
  });
}

function buildSvgResponse(svg, textMode, cacheStatus) {
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=300",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "X-Week-Format": "svg",
      "X-Week-Text-Mode": textMode,
      "X-Week-Cache": cacheStatus,
    },
  });
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const forceSvg = searchParams.get("format") === "svg";
    const bypassCache = searchParams.get("refresh") === "1";

    const today = koreanToday();
    const todayKey = dateKey(today);

    if (!forceSvg && !bypassCache) {
      const pngCached = await readWeekImagePngCache(todayKey);
      if (pngCached) {
        return buildPngResponse(pngCached.data, pngCached.cacheStatus);
      }
    }

    if (!bypassCache) {
      const memCached = readWeekImageMemoryCache(todayKey);
      if (memCached) {
        return buildSvgResponse(memCached.svg, memCached.textMode, "memory");
      }

      const kvCached = await readWeekImageCache(todayKey);
      if (kvCached) {
        writeWeekImageMemoryCache(todayKey, kvCached.svg, kvCached.textMode);
        return buildSvgResponse(kvCached.svg, kvCached.textMode, "kv");
      }
    }

    const weekStart = mondayOf(today);
    const weekDates = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(weekStart);
      date.setUTCDate(date.getUTCDate() + index);
      return date;
    });
    const end = new Date(weekDates[6]);
    end.setUTCDate(end.getUTCDate() + 1);

    const { rows } = await sql`
      SELECT TO_CHAR(date, 'YYYY-MM-DD') AS date_key, events, is_break_day, broadcast_times
      FROM schedules
      WHERE date >= ${dateKey(weekDates[0])}::date AND date < ${dateKey(end)}::date
      ORDER BY date ASC;
    `;
    const records = new Map(rows.map((row) => [row.date_key, row]));
    const daysSvg = weekDates.map((date, index) => renderDay(date, index, records.get(dateKey(date)), todayKey)).join("");
    const range = `${weekStart.getUTCFullYear()}. ${shortDate(weekDates[0])} ~ ${shortDate(weekDates[6])}`;
    const separators = Array.from({ length: 6 }, (_, index) => {
      const x = GRID.x + (index + 1) * DAY_WIDTH + 0.5;
      return `<path d="M ${x} ${GRID.y} V ${GRID.y + GRID.height}" stroke="#c8d0ec" stroke-width="1"/>`;
    }).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}" font-family="'Noto Sans KR', sans-serif"><rect width="${VIEWBOX_WIDTH}" height="${VIEWBOX_HEIGHT}" fill="#f7f8ff"/><rect x="${FRAME.x + 0.5}" y="${FRAME.y + 0.5}" width="${FRAME.width - 1}" height="${FRAME.height - 1}" rx="18" fill="#ffffff" stroke="#c8d0ec" stroke-width="1"/>${calendarIcon()}<text x="56" y="50" font-size="24" font-weight="800" letter-spacing="-0.6" fill="#1f243d">주간 일정표</text><text x="182" y="49" font-size="12" font-weight="700" fill="#4c59b0">WEEKLY SCHEDULE</text><rect x="546.5" y="25.5" width="180" height="32" rx="16" fill="#f2f3ff" stroke="#c8d0ec" stroke-width="1"/><text x="636.5" y="46" text-anchor="middle" font-size="12" font-weight="700" fill="#4f5785">${escapeXml(range)}</text><rect x="${GRID.x}" y="${GRID.y}" width="${GRID.width}" height="${GRID.height}" rx="14" fill="#ffffff"/><clipPath id="gridClip"><rect x="${GRID.x}" y="${GRID.y}" width="${GRID.width}" height="${GRID.height}" rx="14"/></clipPath><g clip-path="url(#gridClip)">${daysSvg}${separators}</g><rect x="${GRID.x + 0.5}" y="${GRID.y + 0.5}" width="${GRID.width - 1}" height="${GRID.height - 1}" rx="14" fill="none" stroke="#c8d0ec" stroke-width="1"/></svg>`;
    const { svg: finalSvg, textMode } = await convertScheduleTextToPaths(svg);

    await writeWeekImageCache(todayKey, finalSvg, textMode);

    return buildSvgResponse(finalSvg, textMode, "miss");
  } catch (error) {
    console.error("주간 일정 이미지 생성 실패", error?.name, error?.code);
    return new Response("Weekly schedule image is temporarily unavailable", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
