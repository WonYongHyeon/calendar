import { NextResponse } from "next/server";
import { sql } from "@vercel/postgres";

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

  if ([categoryIndex, artistIndex, titleIndex].some((index) => index < 0)) {
    throw new Error("시트의 열 제목을 확인해 주세요.");
  }

  return rows.slice(1).map((values, index) => ({
    id: index + 1,
    category: values[categoryIndex]?.trim() ?? "",
    artist: values[artistIndex]?.trim() ?? "",
    title: values[titleIndex]?.trim() ?? "",
    note: noteIndex < 0 ? "" : (values[noteIndex]?.trim() ?? ""),
  })).filter((song) => song.category || song.artist || song.title);
}

function songKey(artist, title) {
  return `${String(artist || "").trim().toLocaleLowerCase()}::${String(title || "").trim().toLocaleLowerCase()}`;
}

export async function GET() {
  try {
    const response = await fetch(
      process.env.SONGBOOK_PUBLISHED_CSV_URL || DEFAULT_PUBLISHED_CSV_URL,
      { cache: "no-store", signal: AbortSignal.timeout(12000) },
    );
    if (!response.ok) throw new Error("구글 시트 응답을 확인해 주세요.");

    const songs = parseCsv(await response.text());
    const { rows: artworks } = await sql`
      SELECT artist, title, image_url
      FROM songbook_artworks
    `;
    const artworkBySong = new Map(
      artworks.map((item) => [songKey(item.artist, item.title), item.image_url]),
    );
    const songsWithArtwork = songs.map((song) => ({
      ...song,
      imageUrl: artworkBySong.get(songKey(song.artist, song.title)) || "",
    }));
    return NextResponse.json(
      { songs: songsWithArtwork },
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

  try {
    const body = await request.json();
    const artist = String(body.artist || "").trim();
    const title = String(body.title || "").trim();
    const imageUrl = String(body.imageUrl || "").trim();
    if (!artist || !title || artist.length > 200 || title.length > 200) {
      return NextResponse.json({ error: "가수와 곡 제목을 확인해 주세요." }, { status: 400 });
    }
    if (imageUrl.length > 2000) {
      return NextResponse.json({ error: "이미지 주소가 너무 길어요." }, { status: 400 });
    }
    if (imageUrl) {
      let parsedUrl;
      try {
        parsedUrl = new URL(imageUrl);
      } catch {
        return NextResponse.json({ error: "올바른 이미지 주소를 입력해 주세요." }, { status: 400 });
      }
      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return NextResponse.json({ error: "http 또는 https 이미지 주소를 입력해 주세요." }, { status: 400 });
      }
    }

    const { rows } = await sql`
      INSERT INTO songbook_artworks (artist, title, image_url, updated_at)
      VALUES (${artist}, ${title}, ${imageUrl || null}, NOW())
      ON CONFLICT (artist, title)
      DO UPDATE SET image_url = EXCLUDED.image_url, updated_at = NOW()
      RETURNING artist, title, image_url
    `;
    return NextResponse.json({ artwork: rows[0] });
  } catch (error) {
    console.error("노래책 표지 주소 저장 오류:", error);
    return NextResponse.json({ error: "표지 주소를 저장하지 못했어요." }, { status: 500 });
  }
}
