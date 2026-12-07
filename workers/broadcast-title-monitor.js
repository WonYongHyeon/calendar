import { neon } from "@neondatabase/serverless";

const STATE_KEY = "last-live-state";
const CHZZK_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

async function checkBroadcastTitle(env) {
  if (!env.LIVE_CHECK) throw new Error("LIVE_CHECK secret is missing.");
  if (!env.POSTGRES_URL) throw new Error("POSTGRES_URL secret is missing.");
  if (!env.TITLE_STATE) throw new Error("TITLE_STATE KV binding is missing.");

  const response = await fetch(
    `https://api.chzzk.naver.com/service/v2/channels/${encodeURIComponent(env.LIVE_CHECK)}/live-detail`,
    {
      headers: {
        "User-Agent": CHZZK_USER_AGENT,
        Accept: "application/json",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Chzzk API returned ${response.status}.`);
  }

  const payload = await response.json();
  const content = payload?.content;
  if (!content || typeof content.status !== "string") {
    throw new Error("Chzzk API response did not include a live status.");
  }

  const isLive = content.status === "OPEN";
  const previousState = await env.TITLE_STATE.get(STATE_KEY, "json");
  const database = neon(env.POSTGRES_URL);

  if (!isLive) {
    if (!previousState || previousState.isLive) {
      if (previousState?.isLive) {
        await database`
          INSERT INTO broadcast_title_history (channel_id, live_title, event_type, live_category)
          VALUES (${env.LIVE_CHECK}, '뱅종', 'live_end', ${previousState.category || null})
        `;
      }
      await env.TITLE_STATE.put(
        STATE_KEY,
        JSON.stringify({
          isLive: false,
          title: null,
          observedAt: new Date().toISOString(),
        }),
      );
    }
    return;
  }

  const liveTitle = typeof content.liveTitle === "string" ? content.liveTitle.trim() : "";
  if (!liveTitle) throw new Error("Live status did not include a broadcast title.");
  const liveCategory =
    typeof content.liveCategoryValue === "string"
      ? content.liveCategoryValue.trim()
      : "";

  const wasLive = previousState?.isLive === true;
  const titleChanged = wasLive && previousState.title !== liveTitle;
  const categoryChanged =
    wasLive && (previousState.category || "") !== liveCategory;
  if (wasLive && !titleChanged && !categoryChanged) return;

  const eventType = !wasLive
    ? "live_start"
    : titleChanged && categoryChanged
      ? "title_and_category"
      : categoryChanged
        ? "category"
        : "title";
  await database`
    INSERT INTO broadcast_title_history (channel_id, live_title, event_type, live_category)
    VALUES (${env.LIVE_CHECK}, ${liveTitle}, ${eventType}, ${liveCategory || null})
  `;

  // Update KV only after the DB write succeeds, so a failed insert is retried next minute.
  await env.TITLE_STATE.put(
    STATE_KEY,
    JSON.stringify({ isLive: true, title: liveTitle, category: liveCategory }),
  );
  console.info(
    eventType === "live_start"
      ? "Broadcast start recorded."
      : "Broadcast title change recorded.",
  );
}

export default {
  async scheduled(_controller, env, context) {
    context.waitUntil(
      checkBroadcastTitle(env).catch((error) => {
        console.error("Broadcast title monitor failed:", error);
      }),
    );
  },
};
