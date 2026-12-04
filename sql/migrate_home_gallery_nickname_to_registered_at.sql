-- Run once in the Neon SQL Editor.
-- Existing rows receive the migration time; new rows default to insertion time.
ALTER TABLE home_gallery_items
  DROP COLUMN IF EXISTS nickname,
  ADD COLUMN IF NOT EXISTS registered_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

COMMENT ON COLUMN home_gallery_items.registered_at IS '이미지 등록 시각';
