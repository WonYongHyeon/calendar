"use client";

import { useEffect, useRef, useState } from "react";
import { Tabs } from "antd";
import Link from "next/link";
import styles from "../src/app/main.module.css";
import characterProfileImage from "../src/images/haevelyn.webp";
import fanCharacterImage from "../src/images/digdan.webp";
import naverCafeIcon from "../src/images/naver_cafe.svg";
import chzzkIcon from "../src/images/chzzk.png";
import MonthlySchedule from "./MonthlySchedule";
import RouletteTool from "./RouletteTool";

const TABS = [
  { key: "home", label: "홈" },
  { key: "haevelyn", label: "해블린" },
  { key: "schedule", label: "일정표" },
  { key: "songbook", label: "노래책" },
  { key: "broadcast", label: "방송도움" },
];

function getTodayKST() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type) => parts.find((item) => item.type === type)?.value;
  const year = part("year");
  const month = part("month");
  const day = part("day");

  return {
    key: `${year}-${month}-${day}`,
    year,
    month,
    label: new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "long",
    }).format(now),
  };
}

function formatBroadcastTime(time) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time);
  return match ? `${Number(match[1])}:${match[2]}` : time;
}

function sortBroadcastTimes(times) {
  const toMinutes = (value) => {
    const [hours, minutes] = value.split(":").map(Number);
    return hours * 60 + minutes;
  };
  return times
    .slice()
    .sort((first, second) => toMinutes(first) - toMinutes(second));
}


export default function MainLanding() {
  const [activeTab, setActiveTab] = useState("home");
  const [profilePage, setProfilePage] = useState(1);
  const profileWheelLockUntil = useRef(0);
  const profileTouchStartY = useRef(null);
  const [live, setLive] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [today, setToday] = useState(null);
  const [todaySchedule, setTodaySchedule] = useState(null);
  const [galleryItem, setGalleryItem] = useState(null);
  const [galleryLoading, setGalleryLoading] = useState(true);
  const [galleryError, setGalleryError] = useState(false);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleError, setScheduleError] = useState(false);
  const [broadcastTool, setBroadcastTool] = useState(null);
  const [songbookSongs, setSongbookSongs] = useState([]);
  const [songbookLoading, setSongbookLoading] = useState(false);
  const [songbookError, setSongbookError] = useState("");
  const [songbookSearch, setSongbookSearch] = useState("");
  const [songbookCategory, setSongbookCategory] = useState("전체");
  const [songbookSelectedSong, setSongbookSelectedSong] = useState(null);
  const [songbookPanelView, setSongbookPanelView] = useState("form");
  const [songbookArtwork, setSongbookArtwork] = useState(null);
  const [songbookArtworkLoading, setSongbookArtworkLoading] = useState(false);
  const [songbookArtworkError, setSongbookArtworkError] = useState("");
  const [songbookForm, setSongbookForm] = useState({
    category: "",
    artist: "",
    title: "",
    note: "",
  });
  const [songbookFormArtwork, setSongbookFormArtwork] = useState(null);
  const [songbookFormArtworkLoading, setSongbookFormArtworkLoading] = useState(false);
  const [songbookFormArtworkError, setSongbookFormArtworkError] = useState("");
  const [songbookArtworkConfirmed, setSongbookArtworkConfirmed] = useState(false);
  const [songbookNoArtworkConfirmed, setSongbookNoArtworkConfirmed] = useState(false);
  const songbookArtworkCache = useRef(new Map());
  const songbookArtworkRequest = useRef(0);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [galleryFormOpen, setGalleryFormOpen] = useState(false);
  const [gallerySaving, setGallerySaving] = useState(false);
  const [galleryFormError, setGalleryFormError] = useState("");
  const [galleryForm, setGalleryForm] = useState({
    nickname: "",
    imageUrl: "",
    postUrl: "",
  });

  useEffect(() => {
    let active = true;

    fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("로그인 상태 확인 실패");
        return response.json();
      })
      .then((data) => {
        if (active) {
          setAdmin(data.isLoggedIn ? data.admin : null);
          setAuthError(false);
        }
      })
      .catch((error) => {
        console.error("Global auth error:", error);
        if (active) setAuthError(true);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const updateToday = () => {
      const next = getTodayKST();
      setToday((current) => (current?.key === next.key ? current : next));
    };
    updateToday();
    const timer = setInterval(updateToday, 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (activeTab !== "songbook") return undefined;
    let active = true;
    setSongbookLoading(true);
    setSongbookError("");

    fetch("/api/songbook", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "노래책을 불러오지 못했어요.");
        return data;
      })
      .then((data) => {
        if (active) setSongbookSongs(data.songs || []);
      })
      .catch((error) => {
        if (active) setSongbookError(error.message || "노래책을 불러오지 못했어요.");
      })
      .finally(() => {
        if (active) setSongbookLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeTab]);

  useEffect(() => {
    let active = true;

    fetch("/api/home-gallery/random", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("홈 이미지를 불러오지 못했습니다.");
        return response.json();
      })
      .then(({ item }) => {
        if (active) setGalleryItem(item);
      })
      .catch((error) => {
        console.error("Home gallery error:", error);
        if (active) setGalleryError(true);
      })
      .finally(() => {
        if (active) setGalleryLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const scheduleDateKey = today?.key;
  const [scheduleYear, scheduleMonth] = scheduleDateKey?.split("-") || [];

  useEffect(() => {
    if (!scheduleDateKey) return;
    let active = true;
    setScheduleLoading(true);
    setScheduleError(false);

    fetch(
      `/api/schedules?year=${scheduleYear}&month=${Number(scheduleMonth)}`,
      {
        cache: "no-store",
      },
    )
      .then((response) => {
        if (!response.ok) throw new Error("오늘 일정을 불러오지 못했습니다.");
        return response.json();
      })
      .then((data) => {
        if (active) setTodaySchedule(data[scheduleDateKey] || null);
      })
      .catch((error) => {
        console.error("Today's schedule error:", error);
        if (active) setScheduleError(true);
      })
      .finally(() => {
        if (active) setScheduleLoading(false);
      });

    return () => {
      active = false;
    };
  }, [scheduleDateKey]);

  useEffect(() => {
    let active = true;
    const fetchLive = async () => {
      try {
        const res = await fetch("/api/chzzk/live", { cache: "no-store" });
        if (!res.ok) {
          if (active) setLive({ isLive: false, status: "unavailable" });
          return;
        }
        const data = await res.json();
        if (active) setLive(data);
      } catch {
        if (active) setLive({ isLive: false, status: "unavailable" });
      }
    };
    fetchLive();
    const timer = setInterval(fetchLive, 30_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!privacyOpen) return;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setPrivacyOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [privacyOpen]);

  useEffect(() => {
    if (!galleryFormOpen) return;
    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !gallerySaving) setGalleryFormOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [galleryFormOpen, gallerySaving]);

  async function handleGlobalLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("로그아웃 실패");
      setAdmin(null);
      setAuthError(false);
    } catch (error) {
      console.error("Global logout error:", error);
      setAuthError(true);
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleGallerySubmit(event) {
    event.preventDefault();
    if (gallerySaving) return;

    setGallerySaving(true);
    setGalleryFormError("");
    try {
      const response = await fetch("/api/home-gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(galleryForm),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "이미지 등록에 실패했습니다.");
      setGalleryItem(data.item);
      setGalleryForm({ nickname: "", imageUrl: "", postUrl: "" });
      setGalleryFormOpen(false);
    } catch (error) {
      setGalleryFormError(error.message || "이미지를 등록하지 못했습니다.");
    } finally {
      setGallerySaving(false);
    }
  }

  async function handleSongbookSelect(song) {
    setSongbookSelectedSong(song);
    setSongbookPanelView("detail");
    setSongbookArtwork(null);
    setSongbookArtworkError("");
    const requestId = songbookArtworkRequest.current + 1;
    songbookArtworkRequest.current = requestId;
    const cacheKey = `${song.artist}::${song.title}`.toLowerCase();
    if (songbookArtworkCache.current.has(cacheKey)) {
      setSongbookArtwork(songbookArtworkCache.current.get(cacheKey));
      setSongbookArtworkLoading(false);
      return;
    }

    setSongbookArtworkLoading(true);
    try {
      const params = new URLSearchParams({ artist: song.artist, title: song.title });
      const response = await fetch(`/api/songbook/album-art?${params}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "앨범 표지를 불러오지 못했어요.");
      if (data.artwork) songbookArtworkCache.current.set(cacheKey, data.artwork);
      if (songbookArtworkRequest.current === requestId) {
        setSongbookArtwork(data.artwork || null);
      }
    } catch (error) {
      if (songbookArtworkRequest.current === requestId) {
        setSongbookArtworkError(error.message || "앨범 표지를 찾지 못했어요.");
      }
    } finally {
      if (songbookArtworkRequest.current === requestId) {
        setSongbookArtworkLoading(false);
      }
    }
  }

  function updateSongbookForm(field, value) {
    setSongbookForm((current) => ({ ...current, [field]: value }));
    if (field === "artist" || field === "title") {
      setSongbookFormArtwork(null);
      setSongbookFormArtworkError("");
      setSongbookArtworkConfirmed(false);
      setSongbookNoArtworkConfirmed(false);
    }
  }

  async function handleSongbookArtworkPreview() {
    const artist = songbookForm.artist.trim();
    const title = songbookForm.title.trim();
    if (!artist || !title) {
      setSongbookFormArtworkError("가수와 제목을 먼저 입력해 주세요.");
      return;
    }

    setSongbookFormArtworkLoading(true);
    setSongbookFormArtwork(null);
    setSongbookFormArtworkError("");
    setSongbookArtworkConfirmed(false);
    setSongbookNoArtworkConfirmed(false);
    try {
      const params = new URLSearchParams({ artist, title });
      const response = await fetch(`/api/songbook/album-art?${params}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "앨범 표지를 확인하지 못했어요.");
      setSongbookFormArtwork(data.artwork || { notFound: true });
    } catch (error) {
      setSongbookFormArtworkError(error.message || "앨범 표지를 확인하지 못했어요.");
    } finally {
      setSongbookFormArtworkLoading(false);
    }
  }

  function selectTab(tab) {
    setActiveTab(tab);
    if (tab !== "broadcast") setBroadcastTool(null);
  }

  const tabItems = TABS.map(({ key, label }) => ({
    key,
    label,
    children: null,
  }));

  const songbookCategories = [
    "전체",
    ...new Set(songbookSongs.map((song) => song.category).filter(Boolean)),
  ];
  const normalizedSongbookSearch = songbookSearch.trim().toLocaleLowerCase();
  const visibleSongbookSongs = songbookSongs.filter((song) => {
    const matchesCategory = songbookCategory === "전체" || song.category === songbookCategory;
    const matchesSearch = !normalizedSongbookSearch ||
      [song.category, song.artist, song.title, song.note]
        .some((value) => value?.toLocaleLowerCase().includes(normalizedSongbookSearch));
    return matchesCategory && matchesSearch;
  });

  const handleProfileWheel = (event) => {
    if (Math.abs(event.deltaY) < 24 || Date.now() < profileWheelLockUntil.current) return;

    const nextPage = profilePage + (event.deltaY > 0 ? 1 : -1);
    if (nextPage < 1 || nextPage > 3) return;

    event.preventDefault();
    profileWheelLockUntil.current = Date.now() + 650;
    setProfilePage(nextPage);
  };

  const handleProfileTouchStart = (event) => {
    if (event.target.closest("button, a")) {
      profileTouchStartY.current = null;
      return;
    }
    profileTouchStartY.current = event.touches[0]?.clientY ?? null;
  };

  const handleProfileTouchEnd = (event) => {
    if (profileTouchStartY.current === null) return;
    const endY = event.changedTouches[0]?.clientY;
    const distance = profileTouchStartY.current - endY;
    profileTouchStartY.current = null;
    if (Math.abs(distance) < 48) return;

    setProfilePage((currentPage) =>
      Math.max(1, Math.min(3, currentPage + (distance > 0 ? 1 : -1))),
    );
  };

  return (
    <div className={styles.page}>
      <header className={styles.topHeader}>
        <div className={styles.headerInner}>
          <Tabs
            className={styles.mainTabs}
            activeKey={activeTab}
            onChange={selectTab}
            centered
            size="large"
            indicator={{
              size: (origin) => Math.max(origin, 48),
              align: "center",
            }}
            items={tabItems}
          />
          <div className={styles.globalAuthBar}>
            {authLoading ? (
              <span className={styles.globalAuthHint}>확인 중</span>
            ) : authError ? (
              <button type="button" onClick={() => window.location.reload()}>
                다시 확인
              </button>
            ) : admin ? (
              <>
                <span className={styles.globalAdminName}>
                  {admin.nickname || admin.username}
                </span>
                {admin.role === "super_admin" && (
                  <Link href="/admin">관리자 관리</Link>
                )}
                <button
                  type="button"
                  onClick={handleGlobalLogout}
                  disabled={loggingOut}
                >
                  {loggingOut ? "처리 중" : "로그아웃"}
                </button>
              </>
            ) : (
              <Link href="/login">로그인</Link>
            )}
          </div>
        </div>
      </header>

      <main
        className={`${styles.main} ${activeTab === "home" ? styles.homeMain : ""}`}
      >
        {activeTab === "home" && (
          <section className={styles.homeSection} aria-label="홈">
            <div className={styles.homeLeftPanel}>
              <p className={styles.homeEyebrow}>HAEVELYN · STREAMING CALENDAR</p>
              <h1 className={styles.homeTitle}>해블린 캘린더</h1>
              <p className={styles.homeDate}>
                {today?.label || "오늘 날짜 확인 중"}
              </p>
              <div className={styles.homeDivider} aria-hidden="true" />

              <div
                className={`${styles.liveStatus} ${
                  live === null
                    ? styles.liveStatusPending
                    : live.status === "unavailable"
                      ? styles.liveStatusPending
                      : live.isLive
                        ? styles.liveStatusOn
                        : styles.liveStatusOff
                }`}
                aria-live="polite"
              >
                <span className={styles.liveStatusDot} aria-hidden="true" />
                <span>
                  {live === null
                    ? "방송 상태 확인 중"
                    : live.status === "unavailable"
                      ? "방송 상태를 확인할 수 없어요"
                      : live.isLive
                        ? "현재 방송 중이에요"
                        : "현재 방송 중이 아니에요"}
                </span>
              </div>

              {live?.isLive && live.liveTitle && (
                <p className={styles.homeLiveTitle}>{live.liveTitle}</p>
              )}
              <div className={styles.homeDivider} aria-hidden="true" />

              <section
                className={styles.todayScheduleCard}
                aria-label="오늘의 방송 일정"
              >
                <div className={styles.todayScheduleHeader}>
                  <div>
                    <span>
                      TODAY PLAN
                    </span>
                  </div>
                </div>

                <div className={styles.todayScheduleBody}>
                  {scheduleLoading ? (
                    <p className={styles.scheduleMessage}>
                      오늘 일정을 불러오고 있어요.
                    </p>
                  ) : scheduleError ? (
                    <p className={styles.scheduleMessage}>
                      오늘 일정을 불러오지 못했어요. 잠시 후 다시 확인해 주세요.
                    </p>
                  ) : todaySchedule?.isBreakDay ? (
                    <div className={styles.breakDayMessage}>
                      <span>휴방</span>
                      <div>
                        <strong>오늘은 휴방이에요</strong>
                        {todaySchedule.memo && <p>{todaySchedule.memo}</p>}
                      </div>
                    </div>
                  ) : todaySchedule ? (
                    <div className={styles.todayScheduleContent}>
                      {Array.isArray(todaySchedule.broadcastTimes) &&
                        todaySchedule.broadcastTimes.length > 0 && (
                          <div className={styles.scheduleTimesBlock}>
                            <h3>방송 시간</h3>
                            <div className={styles.scheduleTimeList}>
                              {sortBroadcastTimes(
                                todaySchedule.broadcastTimes,
                              ).map((time) => (
                                <span
                                  className={styles.scheduleTime}
                                  key={time}
                                >
                                  {formatBroadcastTime(time)}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                      {Array.isArray(todaySchedule.events) &&
                        todaySchedule.events.length > 0 && (
                          <div className={styles.scheduleEventsBlock}>
                            <h3>방송 내용</h3>
                            <ul>
                              {todaySchedule.events.map((event, index) => (
                                <li key={`${event.text}-${index}`}>
                                  {event.text}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                      {todaySchedule.memo && (
                        <p className={styles.scheduleMemo}>
                          {todaySchedule.memo}
                        </p>
                      )}
                      {!todaySchedule.broadcastTimes?.length &&
                        !todaySchedule.events?.length &&
                        !todaySchedule.memo && (
                          <p className={styles.scheduleMessage}>
                            오늘 등록된 방송 일정이 없어요.
                          </p>
                        )}
                    </div>
                  ) : (
                    <p className={styles.scheduleMessage}>
                      오늘 등록된 방송 일정이 없어요.
                    </p>
                  )}
                </div>
              </section>
            </div>
            <aside
              className={styles.homeFanartSpace}
              aria-label="팬아트와 방송 캡처"
            >
              {admin && (
                <button
                  className={styles.galleryAddButton}
                  type="button"
                  onClick={() => {
                    setGalleryFormError("");
                    setGalleryFormOpen(true);
                  }}
                >
                  + 이미지 등록
                </button>
              )}
              {galleryItem && (
                <a
                  className={styles.homeGalleryLink}
                  href={galleryItem.post_url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${galleryItem.nickname}님의 이미지 원 게시글 새 탭에서 열기`}
                >
                  <img
                    className={styles.homeGalleryImage}
                    src={galleryItem.image_url}
                    alt={`${galleryItem.nickname}님의 이미지`}
                    referrerPolicy="no-referrer"
                  />
                  <span className={styles.homeGalleryCredit}>
                    {galleryItem.nickname}
                  </span>
                </a>
              )}
              {!galleryItem && (
                <p className={styles.homeGalleryMessage} aria-live="polite">
                  {galleryLoading
                    ? "이미지를 불러오고 있어요."
                    : galleryError
                      ? "이미지를 불러오지 못했어요."
                      : "등록된 이미지가 없어요."}
                </p>
              )}
            </aside>
          </section>
        )}

        {activeTab === "haevelyn" && (
          <section className={styles.profileSection} aria-label="해블린 소개">
            <article
              className={`${styles.profileSlide} ${profilePage === 2 ? styles.profileSlideCharacter : profilePage === 3 ? styles.profileSlideFanCharacter : ""}`}
              onWheel={handleProfileWheel}
              onTouchStart={handleProfileTouchStart}
              onTouchEnd={handleProfileTouchEnd}
            >
              <header className={styles.profileTopline}>
                <span>
                  {profilePage === 1
                    ? "CREATOR PROFILE"
                    : profilePage === 2
                      ? "VIRTUAL CHARACTER"
                      : "FAN CHARACTER"}
                </span>
                <span>0{profilePage} / 03</span>
              </header>

              <div className={styles.profileSlideContent}>
                {profilePage === 1 ? (
                  <>
                    <div className={styles.profileHero}>
                      <div className={styles.profileTitleBlock}>
                        {/* <p className={styles.profileEyebrow}>
                          STREAMER · PROFILE
                        </p> */}
                        <h1>해블린</h1>
                        {/* <p className={styles.profileSubtitle}>태양고블린</p> */}
                      </div>
                      <div className={styles.profileSun} aria-hidden="true">
                        <span>해</span>
                      </div>
                    </div>

                    <dl className={styles.profileFacts}>
                      <div className={styles.profileFact}>
                        <dt>종족</dt>
                        <dd>
                          해블린 <span>태양고블린</span>
                        </dd>
                      </div>
                      <div className={styles.profileFact}>
                        <dt>키</dt>
                        <dd>
                          167.7 <span>cm</span>
                        </dd>
                      </div>
                      <div className={styles.profileFact}>
                        <dt>생일</dt>
                        <dd>1977.12.26</dd>
                      </div>
                      <div className={styles.profileFact}>
                        <dt>MBTI</dt>
                        <dd>INFP</dd>
                      </div>
                      <div className={styles.profileFact}>
                        <dt>소속</dt>
                        <dd>샌드박스</dd>
                      </div>
                      <div className={styles.profileFact}>
                        <dt>동아리</dt>
                        <dd>새벽세시</dd>
                      </div>
                    </dl>
                    <nav className={styles.profileSocialLinks} aria-label="해블린 채널">
                      <a href="https://cafe.naver.com/haevelyn" target="_blank" rel="noreferrer" aria-label="네이버 카페 새 탭에서 열기" title="네이버 카페">
                        <img src={naverCafeIcon.src || naverCafeIcon} alt="" />
                      </a>
                      <a href="https://www.youtube.com/@haevelyn" target="_blank" rel="noreferrer" aria-label="유튜브 새 탭에서 열기" title="유튜브">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" /></svg>
                      </a>
                      <a href="https://chzzk.naver.com/e14259667937be6e561d28ab156718be" target="_blank" rel="noreferrer" aria-label="치지직 새 탭에서 열기" title="치지직">
                        <img src={chzzkIcon.src} alt="" />
                      </a>
                    </nav>
                  </>
                ) : profilePage === 2 ? (
                  <div className={styles.profileCharacterPage}>
                    {/* <div className={styles.profileCharacterHeading}>
                      <p>CHARACTER ARCHIVE</p>
                    </div> */}
                    <figure className={styles.profileCharacterFrame}>
                      <img
                        src={characterProfileImage.src}
                        alt="해블린 캐릭터 프로필"
                        width={characterProfileImage.width}
                        height={characterProfileImage.height}
                      />
                    </figure>
                  </div>
                ) : (
                  <div className={styles.profileFanCharacterPage}>
                    <figure className={styles.profileFanImageFrame}>
                      <img
                        src={fanCharacterImage.src}
                        alt="해블린의 팬 캐릭터 디그단 소개 이미지"
                        width={fanCharacterImage.width}
                        height={fanCharacterImage.height}
                      />
                    </figure>
                    <div className={styles.profileFanInfo}>
                      <p className={styles.profileFanEyebrow}>FAN CHARACTER</p>
                      <h1>디그단</h1>
                      <dl className={styles.profileFanFacts}>
                        <div>
                          <dt>소속</dt>
                          <dd>해블린</dd>
                        </div>
                        <div>
                          <dt>모티브</dt>
                          <dd>개 + 두더지</dd>
                        </div>
                        <div>
                          <dt>특징</dt>
                          <dd>가슴의 반달 무늬</dd>
                        </div>
                      </dl>
                    </div>
                  </div>
                )}
              </div>

              <footer className={styles.profileSlideFooter}>
                <span>
                  {profilePage === 1
                    ? "HAEVELYN · ABOUT"
                    : profilePage === 2
                      ? "HAEVELYN · VIRTUAL CHARACTER"
                      : "HAEVELYN · DIGDAN"}
                </span>
                <nav
                  className={styles.profilePageNav}
                  aria-label="소개 페이지 선택"
                >
                  <button
                    type="button"
                    className={
                      profilePage === 1 ? styles.profilePageActive : ""
                    }
                    aria-current={profilePage === 1 ? "page" : undefined}
                    onClick={() => setProfilePage(1)}
                  >
                    01 <span>소개</span>
                  </button>
                  <button
                    type="button"
                    className={
                      profilePage === 2 ? styles.profilePageActive : ""
                    }
                    aria-current={profilePage === 2 ? "page" : undefined}
                    onClick={() => setProfilePage(2)}
                  >
                    02 <span>캐릭터</span>
                  </button>
                  <button
                    type="button"
                    className={
                      profilePage === 3 ? styles.profilePageActive : ""
                    }
                    aria-current={profilePage === 3 ? "page" : undefined}
                    onClick={() => setProfilePage(3)}
                  >
                    03 <span>디그단</span>
                  </button>
                </nav>
              </footer>
            </article>
          </section>
        )}

        {activeTab === "schedule" && <MonthlySchedule admin={admin} />}

        {activeTab === "songbook" && (
          <section className={styles.songbookSection} aria-label="노래책">
            <div className={`${styles.songbookLayout} ${admin || songbookSelectedSong ? "" : styles.songbookLayoutFull}`}>
              <div className={styles.songbookListPane}>
                <div className={styles.songbookHeading}>
                  <span>SONGBOOK · LIBRARY</span>
                  <h1>노래책</h1>
                  <p>
                    방송에서 함께 부른 노래들을 모아두었어요. 앨범 표지는 검색 결과에 따라 제대로 표시되지 않을 수 있어요. 더 정확하게 찾을 수 있도록 계속 개선하고 있어요.
                  </p>
                </div>
                <div className={styles.songbookTools}>
                  <label className={styles.songbookSearch}>
                    <span className={styles.songbookSearchIcon} aria-hidden="true">⌕</span>
                    <input
                      type="search"
                      value={songbookSearch}
                      onChange={(event) => setSongbookSearch(event.target.value)}
                      placeholder="곡 제목이나 가수 검색"
                      aria-label="곡 제목이나 가수 검색"
                    />
                  </label>
                  <label className={styles.songbookCategoryFilter}>
                    <span className={styles.srOnly}>분류 선택</span>
                    <select value={songbookCategory} onChange={(event) => setSongbookCategory(event.target.value)}>
                      {songbookCategories.map((category) => <option key={category}>{category}</option>)}
                    </select>
                  </label>
                </div>
                <div className={styles.songbookListHeader}>
                  <span>{songbookLoading ? "불러오는 중" : `${visibleSongbookSongs.length}곡`}</span>
                  <span>가수 · 제목</span>
                </div>
                <div className={styles.songbookList}>
                  {songbookLoading ? (
                    <p className={styles.songbookMessage}>구글 시트에서 노래책을 불러오고 있어요.</p>
                  ) : songbookError ? (
                    <p className={styles.songbookMessage} role="alert">{songbookError}</p>
                  ) : visibleSongbookSongs.length ? (
                    visibleSongbookSongs.map((song) => (
                      <button
                        className={`${styles.songbookRow} ${songbookSelectedSong?.id === song.id ? styles.songbookRowSelected : ""}`}
                        key={song.id}
                        type="button"
                        aria-pressed={songbookSelectedSong?.id === song.id}
                        onClick={() => handleSongbookSelect(song)}
                      >
                        <span className={styles.songbookCategoryTag}>{song.category}</span>
                        <div className={styles.songbookSongInfo}>
                          <strong>{song.title}</strong>
                          <span>{song.artist}</span>
                        </div>
                        <p className={styles.songbookNote}>{song.note || ""}</p>
                      </button>
                    ))
                  ) : (
                    <p className={styles.songbookMessage}>검색 결과가 없어요.</p>
                  )}
                </div>
              </div>
              {(admin || songbookSelectedSong) && (
                <aside className={styles.songbookAdminPane} aria-label="노래 등록">
                  {songbookSelectedSong && songbookPanelView === "detail" ? (
                    <div className={styles.songbookDetailPane}>
                      {admin && (
                        <button className={styles.songbookPanelBack} type="button" onClick={() => setSongbookPanelView("form")}>
                          ← 곡 등록으로 돌아가기
                        </button>
                      )}
                      <div className={styles.songbookCoverShell}>
                        {songbookArtworkLoading ? (
                          <span>앨범 표지를 찾고 있어요.</span>
                        ) : songbookArtwork?.artworkUrl ? (
                          <img src={songbookArtwork.artworkUrl} alt={`${songbookArtwork.album || songbookSelectedSong.title} 앨범 표지`} />
                        ) : (
                          <span>{songbookArtworkError || "앨범 표지를 찾지 못했어요."}</span>
                        )}
                      </div>
                      <span className={styles.songbookDetailCategory}>{songbookSelectedSong.category}</span>
                      <h2>{songbookSelectedSong.title}</h2>
                      <p className={styles.songbookDetailArtist}>{songbookSelectedSong.artist}</p>
                      {songbookSelectedSong.note && <p className={styles.songbookDetailNote}>{songbookSelectedSong.note}</p>}
                    </div>
                  ) : admin ? (
                    <>
                  <div className={styles.songbookAdminHeading}>
                    <span>ADMIN</span>
                    <h2>곡 등록</h2>
                    <p>새 노래 정보를 입력해 주세요.</p>
                  </div>
                  <form className={styles.songbookForm} onSubmit={(event) => event.preventDefault()}>
                    <label>
                      분류
                      <input
                        name="category"
                        type="text"
                        placeholder="예: K-POP"
                        value={songbookForm.category}
                        onChange={(event) => updateSongbookForm("category", event.target.value)}
                      />
                    </label>
                    <label>
                      가수
                      <input
                        name="artist"
                        type="text"
                        placeholder="가수 이름"
                        value={songbookForm.artist}
                        onChange={(event) => updateSongbookForm("artist", event.target.value)}
                      />
                    </label>
                    <label>
                      제목
                      <input
                        name="title"
                        type="text"
                        placeholder="곡 제목"
                        value={songbookForm.title}
                        onChange={(event) => updateSongbookForm("title", event.target.value)}
                      />
                    </label>
                    <button
                      className={styles.songbookPreviewButton}
                      type="button"
                      onClick={handleSongbookArtworkPreview}
                      disabled={songbookFormArtworkLoading || !songbookForm.artist.trim() || !songbookForm.title.trim()}
                    >
                      {songbookFormArtworkLoading ? "앨범 표지 찾는 중…" : "앨범 표지 미리 확인"}
                    </button>
                    {songbookFormArtwork?.artworkUrl && (
                      <div className={styles.songbookArtworkPreview}>
                        <img src={songbookFormArtwork.artworkUrl} alt={`${songbookFormArtwork.album || songbookForm.title} 앨범 표지 미리보기`} />
                        <div>
                          <strong>{songbookFormArtwork.album || "앨범 정보 없음"}</strong>
                          <span>{songbookFormArtwork.matchedArtist} · {songbookFormArtwork.matchedTitle}</span>
                          <small>입력한 곡과 같은 표지인지 확인해 주세요.</small>
                          <label className={styles.songbookArtworkConfirm}>
                            <input
                              type="checkbox"
                              checked={songbookArtworkConfirmed}
                              onChange={(event) => setSongbookArtworkConfirmed(event.target.checked)}
                            />
                            이 곡의 앨범 표지가 맞아요
                          </label>
                        </div>
                      </div>
                    )}
                    {songbookFormArtwork?.notFound && (
                      <div className={styles.songbookNoArtwork}>
                        <p>앨범 표지를 찾지 못했어요. 가수와 제목을 확인하거나 표지 없이 등록할 수 있어요.</p>
                        <label>
                          <input
                            type="checkbox"
                            checked={songbookNoArtworkConfirmed}
                            onChange={(event) => setSongbookNoArtworkConfirmed(event.target.checked)}
                          />
                          표지 없이 등록할게요
                        </label>
                      </div>
                    )}
                    {songbookFormArtworkError && (
                      <p className={styles.songbookArtworkError} role="alert">{songbookFormArtworkError}</p>
                    )}
                    <label>비고<textarea name="note" rows={3} placeholder="추가로 남길 내용" value={songbookForm.note} onChange={(event) => updateSongbookForm("note", event.target.value)} /></label>
                    <div className={styles.songbookFormFooter}>
                      <p>
                        {songbookArtworkConfirmed || songbookNoArtworkConfirmed
                          ? "미리보기를 확인했어요. 등록하려면 편집 가능한 시트 연결이 필요해요."
                          : "등록 전에 앨범 표지를 먼저 확인해 주세요."}
                      </p>
                      <button
                        type="button"
                        disabled
                        title="현재 연결된 구글 시트는 읽기 전용이에요."
                      >
                        {songbookArtworkConfirmed || songbookNoArtworkConfirmed
                          ? "시트 연결 후 등록"
                          : "표지 확인 후 등록"}
                      </button>
                    </div>
                  </form>
                    </>
                  ) : null}
                </aside>
              )}
            </div>
          </section>
        )}

        {activeTab === "broadcast" && (
          <section className={styles.broadcastSection} aria-label="방송도움">
            {!broadcastTool ? (
              <>
                <h1>방송도움</h1>
                <p>방송에서 사용할 도구를 선택해 주세요.</p>
                <div className={styles.toolButtons}>
                  <button
                    type="button"
                    onClick={() => setBroadcastTool("roulette")}
                  >
                    룰렛
                  </button>
                  <button type="button" disabled>
                    준비 중
                  </button>
                  <button type="button" disabled>
                    준비 중
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  className={styles.backButton}
                  type="button"
                  onClick={() => setBroadcastTool(null)}
                >
                  ← 방송도움 목록
                </button>
                <RouletteTool />
              </>
            )}
          </section>
        )}
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerLinks}>
          <button type="button" onClick={() => setPrivacyOpen(true)}>
            이 사이트에 대하여
          </button>
          <a
            href="https://docs.google.com/forms/d/e/1FAIpQLSc0s9Wzz6feczlK_SNSlmcta8UJ0fbd6oHzvlz3wiVAx51JDQ/viewform?usp=dialog"
            target="_blank"
            rel="noreferrer"
          >
            건의사항 남기기
          </a>
        </div>
      </footer>

      {privacyOpen && (
        <div
          className={styles.privacyBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPrivacyOpen(false);
          }}
        >
          <section
            className={styles.privacyDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="about-title"
          >
            <div className={styles.privacyDialogHeader}>
              <div>
                <span>ABOUT</span>
                <h2 id="about-title">이 사이트에 대하여</h2>
              </div>
              <button
                type="button"
                className={styles.privacyClose}
                onClick={() => setPrivacyOpen(false)}
                aria-label="이 사이트에 대하여 닫기"
              >
                ×
              </button>
            </div>
            <div className={styles.privacyBody}>
              <p>
                해블린 캘린더는 해블린의 방송 상태와 일정을 한곳에서 편하게
                확인할 수 있도록 만든 팬 사이트예요. 해블린 소개와 캐릭터,
                월간 일정표를 볼 수 있고, 방송도움에서는 룰렛을 이용할 수 있어요.
              </p>
              <h3>일정과 홈 이미지</h3>
              <p>
                방송 일정과 홈에 소개하는 팬아트·방송 캡처는 관리자가 직접
                등록하고 관리해요. 이미지 등록에는 작가 닉네임, 이미지 주소,
                원 게시글 주소를 사용하며, 닉네임은 홈 이미지에 함께 표시해요.
                이미지를 누르면 원 게시글이 새 탭으로 열려요.
              </p>
              <h3>관리자 로그인</h3>
              <p>
                일반 방문자는 가입하거나 개인정보를 입력하지 않아도 돼요. 일정과
                이미지를 관리하는 운영자는 운영자가 발급한 계정을 사용해요.
                관리자 아이디, 해시 처리된 비밀번호, 최근 로그인 시각, 일정 변경
                기록과 로그인 세션 정보는 관리 기능과 보안을 위해 보관해요.
                로그인 유지를 위한 쿠키는 7일 후 만료돼요.
              </p>
              <h3>외부 서비스</h3>
              <p>
                방송 상태는 치지직의 공개 정보를 바탕으로 표시해요. 네이버 카페,
                유튜브, 치지직 채널과 건의사항 Google Forms는 각 서비스로
                연결돼요. 해당 서비스에서 처리하는 정보는 각 서비스의 안내를
                확인해 주세요.
              </p>
              <h3>문의와 건의</h3>
              <p>
                사이트에 관한 의견이나 수정 요청은 아래 ‘건의사항 남기기’를 통해
                보내주세요. 확인 후 반영할게요.
              </p>
            </div>
            <p className={styles.privacyUpdated}>
              안내 업데이트: 2026년 12월 3일
            </p>
          </section>
        </div>
      )}

      {galleryFormOpen && (
        <div
          className={styles.privacyBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !gallerySaving) {
              setGalleryFormOpen(false);
            }
          }}
        >
          <section
            className={styles.galleryDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="gallery-dialog-title"
          >
            <div className={styles.privacyDialogHeader}>
              <div>
                <span>HOME GALLERY</span>
                <h2 id="gallery-dialog-title">이미지 등록</h2>
              </div>
              <button
                type="button"
                className={styles.privacyClose}
                onClick={() => setGalleryFormOpen(false)}
                disabled={gallerySaving}
                aria-label="이미지 등록 창 닫기"
              >
                ×
              </button>
            </div>
            <form className={styles.galleryForm} onSubmit={handleGallerySubmit}>
              <label>
                닉네임
                <input
                  type="text"
                  value={galleryForm.nickname}
                  onChange={(event) =>
                    setGalleryForm({
                      ...galleryForm,
                      nickname: event.target.value,
                    })
                  }
                  maxLength={100}
                  required
                />
              </label>
              <label>
                이미지 링크
                <input
                  type="url"
                  value={galleryForm.imageUrl}
                  onChange={(event) =>
                    setGalleryForm({
                      ...galleryForm,
                      imageUrl: event.target.value,
                    })
                  }
                  placeholder="https://..."
                  required
                />
              </label>
              <label>
                원 게시글 링크
                <input
                  type="url"
                  value={galleryForm.postUrl}
                  onChange={(event) =>
                    setGalleryForm({
                      ...galleryForm,
                      postUrl: event.target.value,
                    })
                  }
                  placeholder="https://..."
                  required
                />
              </label>
              {galleryFormError && (
                <p className={styles.galleryFormError} role="alert">
                  {galleryFormError}
                </p>
              )}
              <div className={styles.galleryFormActions}>
                <button
                  type="button"
                  className={styles.galleryCancelButton}
                  onClick={() => setGalleryFormOpen(false)}
                  disabled={gallerySaving}
                >
                  취소
                </button>
                <button
                  type="submit"
                  className={styles.gallerySubmitButton}
                  disabled={gallerySaving}
                >
                  {gallerySaving ? "등록 중..." : "등록"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
