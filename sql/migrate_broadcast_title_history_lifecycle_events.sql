ALTER TABLE broadcast_title_history
  ADD COLUMN IF NOT EXISTS event_type TEXT NOT NULL DEFAULT 'title';
