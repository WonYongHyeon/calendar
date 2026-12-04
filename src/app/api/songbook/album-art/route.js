import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function normalize(value) {
  return String(value || "")
    .normalize("NFKD")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

function searchVariants(value) {
  const source = String(value || "").trim();
  const withoutParentheses = source.replace(/\([^)]*\)|（[^）]*）/g, " ").trim();
  const parenthetical = [...source.matchAll(/\(([^)]*)\)|（([^）]*)）/g)]
    .map((match) => match[1] || match[2])
    .filter(Boolean);
  const primaryArtist = source.split(/\s+(?:feat\.?|ft\.?|featuring)\s+/i)[0].trim();
  return [...new Set([withoutParentheses, ...parenthetical, primaryArtist, source].filter(Boolean))];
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

  return titleScore + artistScore;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const artist = (searchParams.get("artist") || "").trim();
  const title = (searchParams.get("title") || "").trim();

  if (!artist || !title || artist.length > 200 || title.length > 200) {
    return NextResponse.json({ error: "가수와 곡 제목을 확인해 주세요." }, { status: 400 });
  }

  try {
    // Try the clean artist/title pair, then combinations of parenthetical
    // readings such as Korean/English titles before the full original values.
    const artistVariants = searchVariants(artist);
    const titleVariants = searchVariants(title);
    const combinationOrder = [
      [0, 0], [1, 1], [0, 1], [1, 0], [0, 2], [2, 0], [1, 2], [2, 1], [2, 2],
    ];
    const searchTerms = combinationOrder
      .filter(([artistIndex, titleIndex]) => artistVariants[artistIndex] && titleVariants[titleIndex])
      .map(([artistIndex, titleIndex]) => `${artistVariants[artistIndex]} ${titleVariants[titleIndex]}`);
    searchTerms.push(`${artist} ${title}`);
    const uniqueTerms = [...new Set(searchTerms.map((term) => term.trim()).filter(Boolean))].slice(0, 5);
    const candidates = new Map();
    const upstreamStatuses = [];
    let upstreamFetchFailures = 0;
    let queryIndex = 0;

    // Continue after throttled or failed queries, and retain candidates from
    // every successful language/market variant.
    for (const country of ["US", "JP"]) {
      for (const term of uniqueTerms) {
        const params = new URLSearchParams({ term, entity: "song", country, limit: "25" });
        let response;
        try {
          response = await fetch(`https://itunes.apple.com/search?${params}`, {
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
              Accept: "application/json",
            },
            next: { revalidate: 86400 },
            signal: AbortSignal.timeout(10000),
          });
        } catch {
          upstreamFetchFailures += 1;
          continue;
        }
        if (!response.ok) {
          upstreamStatuses.push(response.status);
          continue;
        }
        const data = await response.json();
        const items = (data.results || []).filter((item) => item.artworkUrl100 && item.trackName && item.artistName);
        items.forEach((item, rank) => {
          const key = item.trackId || item.artworkUrl100;
          const existing = candidates.get(key);
          const score = matchScore(item, artist, title);
          candidates.set(key, {
            item,
            score: Math.max(existing?.score || 0, score),
            appearances: (existing?.appearances || 0) + 1,
            firstQueryIndex: existing?.firstQueryIndex ?? queryIndex,
            firstQueryRank: existing?.firstQueryRank ?? rank,
          });
        });
        queryIndex += 1;
        if ([...candidates.values()].some((candidate) => candidate.score >= 14)) break;
      }
      if ([...candidates.values()].some((candidate) => candidate.score >= 14)) break;
    }

    const candidateList = [...candidates.values()];
    const bestMatch = candidateList
      .filter((candidate) => candidate.score >= 14)
      .sort((first, second) =>
        second.score - first.score ||
        first.firstQueryIndex - second.firstQueryIndex ||
        first.firstQueryRank - second.firstQueryRank,
      )[0];
    const bestAppleRankedResult = candidateList.sort((first, second) =>
      first.firstQueryIndex - second.firstQueryIndex ||
      first.firstQueryRank - second.firstQueryRank ||
      second.appearances - first.appearances,
    )[0];
    const rankedArtistName = normalize(bestAppleRankedResult?.item.artistName);
    const sameArtistCandidates = rankedArtistName
      ? candidateList.filter((candidate) =>
          candidate.firstQueryIndex === bestAppleRankedResult.firstQueryIndex &&
          candidate.firstQueryRank < 8 &&
          normalize(candidate.item.artistName) === rankedArtistName,
        )
      : [];
    const canonicalRelease = sameArtistCandidates.sort((first, second) => {
      const firstReleaseDate = Date.parse(first.item.releaseDate || "") || Number.POSITIVE_INFINITY;
      const secondReleaseDate = Date.parse(second.item.releaseDate || "") || Number.POSITIVE_INFINITY;
      return firstReleaseDate - secondReleaseDate ||
        first.firstQueryIndex - second.firstQueryIndex ||
        first.firstQueryRank - second.firstQueryRank;
    })[0];
    const result = bestMatch?.item || canonicalRelease?.item || bestAppleRankedResult?.item || null;

    if (!result) {
      if ((upstreamStatuses.length > 0 || upstreamFetchFailures > 0) && candidates.size === 0) {
        console.error("iTunes search failed:", { upstreamStatuses, upstreamFetchFailures });
        return NextResponse.json(
          { error: "앨범 표지 검색 서비스에 연결하지 못했어요. 잠시 후 다시 시도해 주세요." },
          { status: 502, headers: { "Cache-Control": "no-store" } },
        );
      }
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
