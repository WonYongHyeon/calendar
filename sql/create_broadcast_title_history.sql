CREATE TABLE IF NOT EXISTS broadcast_title_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  channel_id TEXT NOT NULL,
  live_title TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'title',
  live_category TEXT,
  observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS broadcast_title_history_channel_observed_idx
  ON broadcast_title_history (channel_id, observed_at DESC);
