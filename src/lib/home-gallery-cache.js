import { getCloudflareContext } from "@opennextjs/cloudflare";
import { sql } from "@vercel/postgres";

const HOME_GALLERY_KV_KEY = "home:gallery:v1";

function getGalleryKv() {
  try {
    return getCloudflareContext()?.env?.TITLE_STATE ?? null;
  } catch {
    // Cloudflare context is unavailable in the local Next.js server.
    return null;
  }
}

async function loadGalleryFromDatabase() {
  const { rows } = await sql`
    SELECT image_url, post_url, registered_at
    FROM home_gallery_items
    ORDER BY registered_at DESC;
  `;
  return rows;
}

export async function readHomeGallery() {
  const kv = getGalleryKv();
  if (kv) {
    try {
      const items = await kv.get(HOME_GALLERY_KV_KEY, "json");
      if (Array.isArray(items)) return items;
    } catch (error) {
      console.error("홈 갤러리 KV 조회 실패", error?.message);
    }
  }

  const items = await loadGalleryFromDatabase();
  if (kv) {
    try {
      await kv.put(HOME_GALLERY_KV_KEY, JSON.stringify(items));
    } catch (error) {
      console.error("홈 갤러리 KV 저장 실패", error?.message);
    }
  }
  return items;
}

export async function refreshHomeGalleryCache() {
  const kv = getGalleryKv();
  if (!kv) return;

  try {
    const items = await loadGalleryFromDatabase();
    await kv.put(HOME_GALLERY_KV_KEY, JSON.stringify(items));
  } catch (error) {
    console.error("홈 갤러리 KV 갱신 실패", error?.message);
    // Avoid retaining an outdated list if refresh fails after a DB insert.
    try {
      await kv.delete(HOME_GALLERY_KV_KEY);
    } catch (deleteError) {
      console.error("홈 갤러리 KV 삭제 실패", deleteError?.message);
    }
  }
}
