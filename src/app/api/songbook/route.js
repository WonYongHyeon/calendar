import { NextResponse } from "next/server";

import { getCurrentAdmin } from "@/lib/admin-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_PUBLISHED_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vRLS8jwKYrQ6cNdS3z1i08JWV04Y_vEPcplLP43A3sskIWmvtTeOP6ZhyUdF-0pqRmN2Wa0edBQakGX/pub?output=csv";

function parseCsv(csv) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];
    if (quoted) {
      if (character === '"' && csv[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ",") {
      row.push(cell);
      cell = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && csv[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  if (rows.length < 2) return [];

  const headers = rows[0].map((value) => value.trim());
  const columnIndex = (names) => headers.findIndex((header) => names.includes(header));
  const categoryIndex = columnIndex(["분류"]);
  const artistIndex = columnIndex(["가수"]);
  const titleIndex = columnIndex(["제목", "노래"]);
  const noteIndex = columnIndex(["비고"]);
  const imageIndex = columnIndex(["이미지 주소", "이미지 URL", "표지 주소"]);

  if ([categoryIndex, artistIndex, titleIndex].some((index) => index < 0)) {
    throw new Error("시트의 열 제목을 확인해 주세요.");
  }

  return rows.slice(1).map((values, index) => ({
    id: index + 1,
    category: values[categoryIndex]?.trim() ?? "",
    artist: values[artistIndex]?.trim() ?? "",
    title: values[titleIndex]?.trim() ?? "",
    note: noteIndex < 0 ? "" : (values[noteIndex]?.trim() ?? ""),
    imageUrl: imageIndex < 0 ? "" : (values[imageIndex]?.trim() ?? ""),
  })).filter((song) => song.category || song.artist || song.title);
}

export async function GET() {
  try {
    const response = await fetch(
      process.env.SONGBOOK_PUBLISHED_CSV_URL || DEFAULT_PUBLISHED_CSV_URL,
      { cache: "no-store", signal: AbortSignal.timeout(12000) },
    );
    if (!response.ok) throw new Error("구글 시트 응답을 확인해 주세요.");

    const songs = parseCsv(await response.text());
    return NextResponse.json(
      { songs },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("노래책 시트 조회 오류:", error);
    return NextResponse.json(
      { error: error.message || "노래책을 불러오지 못했어요." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request) {
  const admin = await getCurrentAdmin();
  if (!admin || !["admin", "super_admin"].includes(admin.role)) {
    return NextResponse.json({ error: "관리자 로그인 후 이용해 주세요." }, { status: 401 });
  }

  const scriptUrl = process.env.SONGBOOK_APPS_SCRIPT_URL;
  const writeSecret = process.env.SONGBOOK_WRITE_SECRET;
  if (!scriptUrl || !writeSecret) {
    return NextResponse.json(
      { error: "Google 시트 등록 연결이 아직 설정되지 않았어요." },
      { status: 503 },
    );
  }

  try {
    const body = await request.json();
    const categories = ["POP", "K-POP", "J-POP", "기타"];
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const artist = typeof body.artist === "string" ? body.artist.trim() : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const note = typeof body.note === "string" ? body.note.trim() : "";
    const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";

    if (!categories.includes(category) || !artist || artist.length > 200 || !title || title.length > 300) {
      return NextResponse.json(
        { error: "분류, 가수, 제목을 확인해 주세요." },
        { status: 400 },
      );
    }
    if (imageUrl && (!isHttpUrl(imageUrl) || imageUrl.length > 2048)) {
      return NextResponse.json(
        { error: "앨범 표지 주소는 http 또는 https 링크로 입력해 주세요." },
        { status: 400 },
      );
    }
    if (note.length > 1000) {
      return NextResponse.json(
        { error: "비고는 1,000자 이내로 입력해 주세요." },
        { status: 400 },
      );
    }

    const response = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: writeSecret,
        category,
        artist,
        title,
        note,
        imageUrl,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) {
      console.error("노래책 Google 시트 등록 실패:", result?.error || response.status);
      return NextResponse.json(
        { error: "Google 시트에 곡을 등록하지 못했어요. 연결 설정을 확인해 주세요." },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("노래책 등록 오류:", error);
    return NextResponse.json(
      { error: "노래를 등록하지 못했어요. 잠시 후 다시 시도해 주세요." },
      { status: 502 },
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
