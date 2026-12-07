ALTER TABLE broadcast_title_history
  ADD COLUMN IF NOT EXISTS live_category TEXT;
