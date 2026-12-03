import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function normalize(value) {
  return String(value || "")
    .normalize("NFKD")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

const SEARCH_ALIASES = new Map([
  [normalize("넬"), ["NELL"]],
  [normalize("기억을 걷는 시간"), ["The Time of Walking On Remembrance"]],
]);

function searchVariants(value) {
  const source = String(value || "").trim();
  const withoutParentheses = source.replace(/\([^)]*\)|（[^）]*）/g, " ").trim();
  const parenthetical = [...source.matchAll(/\(([^)]*)\)|（([^）]*)）/g)]
    .map((match) => match[1] || match[2])
    .filter(Boolean);
  const primaryArtist = source.split(/\s+(?:feat\.?|ft\.?|featuring)\s+/i)[0].trim();
  const aliases = SEARCH_ALIASES.get(normalize(source)) || [];
  return [...new Set([withoutParentheses, primaryArtist, ...parenthetical, ...aliases, source].filter(Boolean))];
}

function matchScore(result, artist, title) {
  const foundTitle = normalize(result.trackName);
  const foundArtist = normalize(result.artistName);
  const titleScore = Math.max(...searchVariants(title).map((variant) => {
    const expected = normalize(variant);
    if (!expected) return 0;
    if (foundTitle === expected) return 8;
    return foundTitle.includes(expected) || expected.includes(foundTitle) ? 4 : 0;
  }));
  const artistScore = Math.max(...searchVariants(artist).map((variant) => {
    const expected = normalize(variant);
    if (!expected) return 0;
    if (foundArtist === expected) return 6;
    return foundArtist.includes(expected) || expected.includes(foundArtist) ? 3 : 0;
  }));

  return titleScore && artistScore ? titleScore + artistScore : 0;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const artist = (searchParams.get("artist") || "").trim();
  const title = (searchParams.get("title") || "").trim();

  if (!artist || !title || artist.length > 200 || title.length > 200) {
    return NextResponse.json({ error: "가수와 곡 제목을 확인해 주세요." }, { status: 400 });
  }

  try {
    // Apple Music may return Korean tracks with romanized or translated metadata.
    // Remove explanatory text in parentheses first (for example, romanization
    // or a Korean reading), then keep the exact row as a secondary query.
    const artistVariants = searchVariants(artist);
    const titleVariants = searchVariants(title);
    const cleanArtist = artistVariants[0] || artist;
    const cleanTitle = titleVariants[0] || title;
    const searchTerms = [
      `${cleanArtist} ${cleanTitle}`,
      `${artist} ${title}`,
      ...artistVariants.slice(1, 3).flatMap((artistVariant) =>
        titleVariants.slice(0, 2).map((titleVariant) => `${artistVariant} ${titleVariant}`),
      ),
      ...titleVariants.slice(1, 3).map((titleVariant) => `${cleanArtist} ${titleVariant}`),
    ];
    const uniqueTerms = [...new Set(searchTerms.map((term) => term.trim()).filter(Boolean))].slice(0, 4);
    const results = new Map();
    let rankedFallback = null;

    // A small number of targeted catalog requests avoids bursts that trigger
    // iTunes 403/429 responses, which previously aborted the entire lookup.
    for (const country of ["US", "JP"]) {
      for (const [index, term] of uniqueTerms.entries()) {
        const params = new URLSearchParams({ term, entity: "song", country, limit: "25" });
        let response;
        try {
          response = await fetch(`https://itunes.apple.com/search?${params}`, {
            next: { revalidate: 86400 },
            signal: AbortSignal.timeout(10000),
          });
        } catch {
          continue;
        }
        if (!response.ok) continue;
        const data = await response.json();
        const items = (data.results || []).filter((item) => item.artworkUrl100 && item.trackName && item.artistName);
        for (const item of items) results.set(item.trackId || item.artworkUrl100, item);

        // The first query contains the clean artist and title. Apple's top
        // result is useful when its catalog metadata uses another script.
        if (country === "US" && index === 0) rankedFallback = items[0] || null;
        if ([...results.values()].some((item) => matchScore(item, artist, title) >= 14)) break;
      }
      if ([...results.values()].some((item) => matchScore(item, artist, title) >= 14)) break;
    }

    const bestMatch = [...results.values()]
      .sort((first, second) => matchScore(second, artist, title) - matchScore(first, artist, title))[0];
    const result = bestMatch && matchScore(bestMatch, artist, title) >= 9 ? bestMatch : rankedFallback;

    if (!result) {
      return NextResponse.json({ artwork: null }, { headers: { "Cache-Control": "no-store" } });
    }

    const artworkUrl = result.artworkUrl100.replace(/100x100bb/i, "600x600bb");
    return NextResponse.json(
      {
        artwork: {
          artworkUrl,
          album: result.collectionName || "",
          trackUrl: result.trackViewUrl || "",
          matchedTitle: result.trackName || "",
          matchedArtist: result.artistName || "",
        },
      },
      { headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" } },
    );
  } catch (error) {
    console.error("노래책 앨범 표지 조회 오류:", error);
    return NextResponse.json(
      { error: "앨범 표지를 불러오지 못했어요." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
