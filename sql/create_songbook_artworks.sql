CREATE TABLE IF NOT EXISTS songbook_artworks (
  id BIGSERIAL PRIMARY KEY,
  artist TEXT NOT NULL,
  title TEXT NOT NULL,
  image_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT songbook_artworks_artist_title_key UNIQUE (artist, title)
);
