"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import "../../../../components/week.css";

export default function WeekBannerSettingsPage() {
  const [imageUrl, setImageUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/week-banner", { cache: "no-store" }).then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "이미지 설정을 불러오지 못했습니다.");
        return data;
      }),
      fetch("/api/auth/me", { cache: "no-store" }).then((response) => response.json()),
    ])
      .then(([settings, auth]) => {
        if (!active) return;
        setImageUrl(settings.banner?.imageUrl || "");
        setLinkUrl(settings.banner?.linkUrl || "");
        setIsAdmin(["admin", "super_admin"].includes(auth.admin?.role));
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveSettings(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/week-banner", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl, linkUrl }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "이미지 설정을 저장하지 못했습니다.");
      setImageUrl(data.banner.imageUrl);
      setLinkUrl(data.banner.linkUrl);
      setMessage("주간 일정표 상단 이미지 설정을 저장했어요.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="cafe-page">
      <section className="cafe-section" style={{ maxWidth: 760, margin: "32px auto", padding: 24 }}>
        <Link href="/week" className="week-banner-settings-link">← 주간 일정표</Link>
        <h1 style={{ margin: "22px 0 8px" }}>주간 일정표 상단 이미지 설정</h1>
        <p>이미지 주소와 이미지를 눌렀을 때 열 링크를 설정해요. 이미지 주소를 비우면 상단 이미지가 표시되지 않아요.</p>
        {loading ? <p role="status">설정을 불러오는 중...</p> : !isAdmin ? (
          <p role="alert">관리자 로그인 후 설정을 변경할 수 있어요. <Link href="/login">로그인</Link></p>
        ) : (
          <form onSubmit={saveSettings} style={{ display: "grid", gap: 16, marginTop: 24 }}>
            <label style={{ display: "grid", gap: 8, fontWeight: 700 }}>
              이미지 주소
              <input type="url" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder="https://example.com/banner.png" style={{ width: "100%", minHeight: 44, padding: "10px 12px", border: "1px solid var(--color-border)", borderRadius: 10, background: "var(--color-canvas)", color: "var(--color-ink)" }} />
            </label>
            <label style={{ display: "grid", gap: 8, fontWeight: 700 }}>
              이미지 클릭 시 이동할 주소 (선택)
              <input type="url" value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} placeholder="https://example.com" style={{ width: "100%", minHeight: 44, padding: "10px 12px", border: "1px solid var(--color-border)", borderRadius: 10, background: "var(--color-canvas)", color: "var(--color-ink)" }} />
            </label>
            {imageUrl && <img src={imageUrl} alt="상단 이미지 미리보기" referrerPolicy="no-referrer" style={{ display: "block", width: "100%", height: "auto", borderRadius: 12, border: "1px solid var(--color-border)" }} />}
            {error && <p role="alert" style={{ color: "#c43c58", margin: 0 }}>{error}</p>}
            {message && <p role="status" style={{ color: "#32835b", margin: 0 }}>{message}</p>}
            <button type="submit" disabled={saving} className="today-button" style={{ justifySelf: "end", minHeight: 44, padding: "0 20px" }}>{saving ? "저장 중..." : "저장"}</button>
          </form>
        )}
        {error && loading && <p role="alert" style={{ color: "#c43c58" }}>{error}</p>}
      </section>
    </main>
  );
}
