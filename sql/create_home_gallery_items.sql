CREATE TABLE IF NOT EXISTS home_gallery_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nickname TEXT NOT NULL
    CHECK (char_length(btrim(nickname)) > 0),
  image_url TEXT NOT NULL
    CHECK (image_url ~* '^https?://'),
  post_url TEXT NOT NULL
    CHECK (post_url ~* '^https?://')
);

COMMENT ON TABLE home_gallery_items IS '홈 화면에 소개할 팬아트 및 방송 캡처';
COMMENT ON COLUMN home_gallery_items.nickname IS '게시자 닉네임';
COMMENT ON COLUMN home_gallery_items.image_url IS '이미지 링크';
COMMENT ON COLUMN home_gallery_items.post_url IS '원 게시글 링크';
