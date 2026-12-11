CREATE TABLE IF NOT EXISTS week_banner_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  image_url TEXT NOT NULL DEFAULT '',
  link_url TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (image_url = '' OR image_url ~* '^https?://'),
  CHECK (link_url = '' OR link_url ~* '^https?://')
);

INSERT INTO week_banner_settings (id, image_url, link_url)
VALUES (1, '', '')
ON CONFLICT (id) DO NOTHING;
