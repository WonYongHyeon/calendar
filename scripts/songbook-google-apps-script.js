// Google 시트에 연결된 Apps Script에 붙여 넣고 웹 앱으로 배포하세요.
// 스크립트 속성 SONGBOOK_WRITE_SECRET에 앱의 같은 secret 값을 저장해야 합니다.
function doPost(e) {
  const output = (value) =>
    ContentService.createTextOutput(JSON.stringify(value))
      .setMimeType(ContentService.MimeType.JSON);

  try {
    const payload = JSON.parse(e?.postData?.contents || "{}");
    const expectedSecret = PropertiesService.getScriptProperties()
      .getProperty("SONGBOOK_WRITE_SECRET");

    if (!expectedSecret || payload.secret !== expectedSecret) {
      return output({ ok: false, error: "unauthorized" });
    }

    const categories = ["POP", "K-POP", "J-POP", "기타"];
    const category = String(payload.category || "").trim();
    const artist = String(payload.artist || "").trim();
    const title = String(payload.title || "").trim();
    const note = String(payload.note || "").trim();
    const imageUrl = String(payload.imageUrl || "").trim();
    if (!categories.includes(category) || !artist || !title || note.length > 1000) {
      return output({ ok: false, error: "invalid song" });
    }
    if (imageUrl && !/^https?:\/\//i.test(imageUrl)) {
      return output({ ok: false, error: "invalid image URL" });
    }

    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet && spreadsheet.getSheets()[0];
    if (!sheet) return output({ ok: false, error: "sheet not found" });

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      // 시트 열 순서: 분류 / 가수 / 제목 / 비고 / 이미지 주소
      sheet.appendRow([category, artist, title, note, imageUrl]);
    } finally {
      lock.releaseLock();
    }

    return output({ ok: true });
  } catch (error) {
    console.error(error);
    return output({ ok: false, error: "registration failed" });
  }
}
