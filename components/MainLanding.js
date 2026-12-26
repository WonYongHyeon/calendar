"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Tabs } from "antd";
import Link from "next/link";
import styles from "../src/app/main.module.css";
import characterProfileImage from "../src/images/haevelyn.webp";
import fanCharacterImage from "../src/images/digdan.webp";
import naverCafeIcon from "../src/images/naver_cafe.svg";
import chzzkIcon from "../src/images/chzzk.png";
import MonthlySchedule from "./MonthlySchedule";
import RouletteTool from "./RouletteTool";
import AttendanceTool from "./AttendanceTool";
import BurgerGame from "./BurgerGame";

const TABS = [
  { key: "home", label: "홈" },
  { key: "haevelyn", label: "프로필" },
  { key: "schedule", label: "일정표" },
  { key: "songbook", label: "노래책" },
  { key: "broadcast", label: "방송도구" },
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

function getScheduleEventColor(type) {
  const colors = {
    evening: "var(--color-event-evening)",
    type1: "var(--color-event-morning)",
    type2: "var(--color-event-evening)",
    type3: "var(--color-event-special)",
    type4: "var(--color-event-other)",
    personal: "var(--color-event-personal)",
    morning: "var(--color-event-morning)",
  };
  return colors[type] || colors.type1;
}

function getNextDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const nextDate = new Date(Date.UTC(year, month - 1, day + 1));
  const nextYear = nextDate.getUTCFullYear();
  const nextMonth = String(nextDate.getUTCMonth() + 1).padStart(2, "0");
  const nextDay = String(nextDate.getUTCDate()).padStart(2, "0");
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

function getKstSecondsOfDay() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const hour = Number(parts.find((part) => part.type === "hour")?.value || 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value || 0);
  const second = Number(parts.find((part) => part.type === "second")?.value || 0);
  return hour * 3600 + minute * 60 + second;
}

function getBroadcastTimeMinutes(time) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function sortBroadcastTimes(times) {
  return times
    .slice()
    .sort(
      (first, second) =>
        getBroadcastTimeMinutes(first) - getBroadcastTimeMinutes(second),
    );
}

function formatTitleHistoryTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function getKstDateKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type) => parts.find((item) => item.type === type)?.value || "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function useDialogKeyboardAccess(isOpen, dialogRef, onClose) {
  const closeHandler = useRef(onClose);
  const returnFocusTo = useRef(null);

  useEffect(() => {
    closeHandler.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) {
      returnFocusTo.current?.focus?.();
      returnFocusTo.current = null;
      return undefined;
    }

    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    returnFocusTo.current = document.activeElement;
    const getFocusableElements = () =>
      Array.from(
        dialog.querySelectorAll(
          'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);

    const initialTarget =
      dialog.querySelector("[data-dialog-initial-focus]") ||
      getFocusableElements()[0] ||
      dialog;
    initialTarget.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeHandler.current();
        return;
      }
      if (event.key !== "Tab") return;

      const focusableElements = getFocusableElements();
      if (!focusableElements.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];
      const activeIndex = focusableElements.indexOf(document.activeElement);
      if (event.shiftKey && activeIndex <= 0) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (activeIndex === focusableElements.length - 1 || activeIndex === -1)
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, dialogRef]);
}

export default function MainLanding() {
  const [activeTab, setActiveTab] = useState("home");
  const [profilePage, setProfilePage] = useState(1);
  const [zoomedProfileImage, setZoomedProfileImage] = useState(null);
  const profileWheelLockUntil = useRef(0);
  const profileTouchStartY = useRef(null);
  const profileImageDialogRef = useRef(null);
  const [live, setLive] = useState(null);
  const [broadcastTitleHistory, setBroadcastTitleHistory] = useState([]);
  const [admin, setAdmin] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [today, setToday] = useState(null);
  const [todaySchedule, setTodaySchedule] = useState(null);
  const [tomorrowSchedule, setTomorrowSchedule] = useState(null);
  const [currentKstSeconds, setCurrentKstSeconds] = useState(() => getKstSecondsOfDay());
  const [galleryItems, setGalleryItems] = useState([]);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [galleryPaused, setGalleryPaused] = useState(false);
  const [galleryLoading, setGalleryLoading] = useState(true);
  const [galleryError, setGalleryError] = useState(false);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleError, setScheduleError] = useState(false);
  const [broadcastTool, setBroadcastTool] = useState(null);
  const [attendanceOpened, setAttendanceOpened] = useState(false);
  const [songbookSongs, setSongbookSongs] = useState([]);
  const [songbookLoading, setSongbookLoading] = useState(false);
  const [songbookError, setSongbookError] = useState("");
  const [songbookSearch, setSongbookSearch] = useState("");
  const [songbookCategory, setSongbookCategory] = useState("전체");
  const [songbookSelectedSong, setSongbookSelectedSong] = useState(null);
  const [songbookPanelView, setSongbookPanelView] = useState("form");
  const [songbookForm, setSongbookForm] = useState({
    category: "",
    artist: "",
    title: "",
    note: "",
    imageUrl: "",
  });
  const [songbookSaving, setSongbookSaving] = useState(false);
  const [songbookFormMessage, setSongbookFormMessage] = useState("");
  const [songbookFormError, setSongbookFormError] = useState("");
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [galleryFormOpen, setGalleryFormOpen] = useState(false);
  const privacyDialogRef = useRef(null);
  const galleryDialogRef = useRef(null);
  const [gallerySaving, setGallerySaving] = useState(false);
  const [galleryFormError, setGalleryFormError] = useState("");
  const [galleryForm, setGalleryForm] = useState({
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
    if (activeTab !== "home" || !today?.key) return undefined;
    let active = true;

    const loadBroadcastTitleHistory = async () => {
      try {
        const response = await fetch(
          `/api/chzzk/title-history?date=${encodeURIComponent(today.key)}`,
          { cache: "no-store" },
        );
        if (!response.ok) throw new Error("방제 기록 조회 실패");
        const data = await response.json();
        if (active) setBroadcastTitleHistory(data.items || []);
      } catch (error) {
        console.error("방제 기록 조회 오류:", error);
      }
    };

    loadBroadcastTitleHistory();
    const timer = window.setInterval(loadBroadcastTitleHistory, 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [activeTab, today?.key]);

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
    const updateKstTime = () => setCurrentKstSeconds(getKstSecondsOfDay());
    const timer = setInterval(updateKstTime, 30_000);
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

    fetch("/api/home-gallery", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("홈 이미지 목록을 불러오지 못했습니다.");
        return response.json();
      })
      .then(({ items }) => {
        if (active) setGalleryItems(Array.isArray(items) ? items : []);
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

  useEffect(() => {
    if (galleryItems.length < 2 || galleryPaused) return undefined;
    const timer = window.setInterval(() => {
      setGalleryIndex((index) => (index + 1) % galleryItems.length);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [galleryItems.length, galleryPaused]);

  const scheduleDateKey = today?.key;
  const tomorrowDateKey = scheduleDateKey ? getNextDateKey(scheduleDateKey) : null;

  useEffect(() => {
    if (!scheduleDateKey || !tomorrowDateKey) return;
    let active = true;
    setScheduleLoading(true);
    setScheduleError(false);

    const dateKeys = [scheduleDateKey, tomorrowDateKey];
    const monthKeys = [...new Set(dateKeys.map((dateKey) => dateKey.slice(0, 7)))];

    Promise.all(
      monthKeys.map(async (monthKey) => {
        const [year, month] = monthKey.split("-");
        const response = await fetch(
          `/api/schedules?year=${year}&month=${Number(month)}`,
          { cache: "no-store" },
        );
        if (!response.ok) throw new Error("일정을 불러오지 못했습니다.");
        return response.json();
      }),
    )
      .then((monthData) => {
        const schedules = Object.assign({}, ...monthData);
        if (active) {
          setTodaySchedule(schedules[scheduleDateKey] || null);
          setTomorrowSchedule(schedules[tomorrowDateKey] || null);
        }
      })
      .catch((error) => {
        console.error("Schedule loading error:", error);
        if (active) setScheduleError(true);
      })
      .finally(() => {
        if (active) setScheduleLoading(false);
      });

    return () => {
      active = false;
    };
  }, [scheduleDateKey, tomorrowDateKey]);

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

  useDialogKeyboardAccess(privacyOpen, privacyDialogRef, () => setPrivacyOpen(false));
  useDialogKeyboardAccess(galleryFormOpen, galleryDialogRef, () => {
    if (!gallerySaving) setGalleryFormOpen(false);
  });
  useDialogKeyboardAccess(Boolean(zoomedProfileImage), profileImageDialogRef, () => {
    setZoomedProfileImage(null);
  });

  useEffect(() => {
    const tabByNumber = {
      "1": "home",
      "2": "haevelyn",
      "3": "schedule",
      "4": "songbook",
      "5": "broadcast",
    };

    const handleTabShortcut = (event) => {
      const nextTab = tabByNumber[event.key];
      if (
        !nextTab ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }

      const target = event.target;
      if (
        target instanceof Element &&
        (target.matches("input, textarea, select, [role='textbox']") ||
          target.isContentEditable)
      ) {
        return;
      }

      if (document.querySelector('[aria-modal="true"], [role="dialog"]')) {
        return;
      }

      event.preventDefault();
      setActiveTab(nextTab);
      if (nextTab !== "broadcast") setBroadcastTool(null);
    };

    window.addEventListener("keydown", handleTabShortcut);
    return () => window.removeEventListener("keydown", handleTabShortcut);
  }, []);

  const todayBroadcastMinutes = (todaySchedule?.broadcastTimes || [])
    .map(getBroadcastTimeMinutes)
    .filter(Number.isFinite);
  const todayBroadcastTitleHistory = today
    ? broadcastTitleHistory.filter(
        (entry) => getKstDateKey(entry.observed_at) === today.key,
      )
    : [];
  const showTomorrowPlan =
    live?.isLive === false &&
    live?.status !== "unavailable" &&
    todayBroadcastMinutes.length > 0 &&
    currentKstSeconds > Math.max(...todayBroadcastMinutes) * 60;
  const planDecisionReady =
    !scheduleLoading &&
    !scheduleError &&
    live !== null &&
    live.status !== "unavailable";
  const showTomorrowAlongside = planDecisionReady && showTomorrowPlan;

  function renderPlanContent(schedule, dayLabel, showTimeline = true) {
    if (scheduleLoading) {
      return (
        <p className={styles.scheduleMessage}>
          {dayLabel} 일정을 불러오고 있어요.
        </p>
      );
    }
    if (scheduleError) {
      return (
        <p className={styles.scheduleMessage}>
          {dayLabel} 일정을 불러오지 못했어요. 잠시 후 다시 확인해 주세요.
        </p>
      );
    }
    if (schedule?.isBreakDay) {
      return (
        <div className={styles.breakDayMessage}>
          <span>휴방</span>
          <div>
            <strong>{dayLabel}은 휴방이에요</strong>
            {schedule.memo && <p>{schedule.memo}</p>}
          </div>
        </div>
      );
    }
    if (!schedule) {
      return (
        <p className={styles.scheduleMessage}>
          {dayLabel} 등록된 방송 일정이 없어요.
        </p>
      );
    }

    return (
      <div className={styles.todayScheduleContent}>
        {Array.isArray(schedule.broadcastTimes) &&
          schedule.broadcastTimes.length > 0 && (
            <div className={styles.scheduleTimesBlock}>
              <h3>방송 시간</h3>
              <div className={styles.scheduleTimeList}>
                {sortBroadcastTimes(schedule.broadcastTimes).map((time) => (
                  <span className={styles.scheduleTime} key={time}>
                    {formatBroadcastTime(time)}
                  </span>
                ))}
              </div>
            </div>
          )}

        {Array.isArray(schedule.events) && schedule.events.length > 0 && (
          <div className={styles.scheduleEventsBlock}>
            <h3>{dayLabel} 할 일</h3>
            <ul>
              {schedule.events.map((event, index) => (
                <li
                  key={`${event.text}-${index}`}
                  style={{ "--event-dot-color": getScheduleEventColor(event.scheduleType) }}
                >
                  <span>{event.text}</span>
                  {event.memo?.trim() && <small>{event.memo}</small>}
                </li>
              ))}
            </ul>
          </div>
        )}

        {showTimeline && todayBroadcastTitleHistory.length > 0 && (
          <section
            className={styles.broadcastTitleHistory}
            aria-label="최근 방송 타임라인"
          >
            <h3>타임라인</h3>
            <ol>
              {todayBroadcastTitleHistory
                .slice()
                .reverse()
                .map((entry) => {
                  const isCategoryEvent = entry.event_type === "category";
                  const isEndEvent = entry.event_type === "live_end";
                  const title = isCategoryEvent || isEndEvent ? "" : entry.live_title || "";
                  const category = isEndEvent ? "" : entry.live_category || "";
                  const label =
                    entry.event_type === "live_start"
                      ? "방송 시작"
                      : isEndEvent
                        ? "방송 종료"
                        : isCategoryEvent
                          ? "카테고리 변경"
                          : entry.event_type === "title_and_category"
                            ? "방제·카테고리 변경"
                            : "방제 변경";
                  const eventClass =
                    entry.event_type === "live_start"
                      ? styles.broadcastTitleHistoryStart
                      : isEndEvent
                        ? styles.broadcastTitleHistoryEnd
                        : isCategoryEvent
                          ? styles.broadcastTitleHistoryCategory
                          : styles.broadcastTitleHistoryChange;

                  return (
                    <li
                      key={`${entry.observed_at}-${entry.event_type}-${entry.live_title}`}
                    >
                      <span
                        className={`${styles.broadcastTitleHistoryEvent} ${eventClass}`}
                      >
                        {label}
                      </span>
                      <time dateTime={entry.observed_at}>
                        {formatTitleHistoryTime(entry.observed_at)}
                      </time>
                      {title && (
                        <>
                          <span
                            className={styles.broadcastTitleHistorySeparator}
                            aria-hidden="true"
                          >
                            ·
                          </span>
                          <span
                            className={styles.broadcastTitleHistoryTitle}
                            title={title}
                          >
                            {title}
                          </span>
                        </>
                      )}
                      {category && (
                        <>
                          <span
                            className={styles.broadcastTitleHistorySeparator}
                            aria-hidden="true"
                          >
                            ·
                          </span>
                          <span
                            className={styles.broadcastTitleHistoryCategoryText}
                            title={category}
                          >
                            {category}
                          </span>
                        </>
                      )}
                    </li>
                  );
                })}
            </ol>
          </section>
        )}
        {!schedule.broadcastTimes?.length &&
          !schedule.events?.length && (
            <p className={styles.scheduleMessage}>
              {dayLabel} 등록된 방송 일정이 없어요.
            </p>
          )}
      </div>
    );
  }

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
      setGalleryItems((items) => [data.item, ...items]);
      setGalleryIndex(0);
      setGalleryForm({ imageUrl: "", postUrl: "" });
      setGalleryFormOpen(false);
    } catch (error) {
      setGalleryFormError(error.message || "이미지를 등록하지 못했습니다.");
    } finally {
      setGallerySaving(false);
    }
  }

  async function handleSongbookSubmit(event) {
    event.preventDefault();
    if (songbookSaving) return;

    setSongbookSaving(true);
    setSongbookFormMessage("");
    setSongbookFormError("");
    try {
      const response = await fetch("/api/songbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(songbookForm),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "곡을 등록하지 못했어요.");

      const listResponse = await fetch("/api/songbook", { cache: "no-store" });
      const listData = await listResponse.json();
      if (!listResponse.ok) throw new Error(listData.error || "등록한 곡 목록을 불러오지 못했어요.");
      setSongbookSongs(listData.songs || []);
      setSongbookForm({ category: "", artist: "", title: "", note: "", imageUrl: "" });
      setSongbookFormMessage("노래책에 추가했어요.");
    } catch (error) {
      setSongbookFormError(error.message || "곡을 등록하지 못했어요.");
    } finally {
      setSongbookSaving(false);
    }
  }

  function handleSongbookSelect(song) {
    setSongbookSelectedSong(song);
    setSongbookPanelView("detail");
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
    ...new Set([
      "POP",
      "K-POP",
      "J-POP",
      "기타",
      ...songbookSongs.map((song) => song.category).filter(Boolean),
    ]),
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
            <nav className={`${styles.profileSocialLinks} ${styles.headerSocialLinks}`} aria-label="해블린 채널">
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
            <span className={styles.headerDivider} aria-hidden="true" />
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
                <span
                  className={styles.liveStatusMessage}
                  key={
                    live === null
                      ? "checking"
                      : live.status === "unavailable"
                        ? "unavailable"
                        : live.isLive
                          ? "live"
                          : "offline"
                  }
                >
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

              <section className={styles.todayScheduleCard} aria-label="방송 일정">
                {showTomorrowAlongside ? (
                  <div className={styles.schedulePlanPair}>
                    {[
                      {
                        date: "today",
                        label: "오늘",
                        title: "TODAY PLAN",
                        schedule: todaySchedule,
                      },
                      {
                        date: "tomorrow",
                        label: "내일",
                        title: "TOMORROW PLAN",
                        schedule: tomorrowSchedule,
                      },
                    ].map((plan) => (
                      <section
                        className={styles.schedulePlanPanel}
                        key={plan.date}
                        aria-label={`${plan.label}의 방송 일정`}
                      >
                        <div className={styles.todayScheduleHeader}>
                          <div>
                            <span>{plan.title}</span>
                          </div>
                        </div>
                        <div
                          className={`${styles.todayScheduleBody} ${styles.scheduleState}`}
                        >
                          {renderPlanContent(
                            plan.schedule,
                            plan.label,
                            plan.date === "today",
                          )}
                        </div>
                      </section>
                    ))}
                  </div>
                ) : (
                  <>
                    <div className={styles.todayScheduleHeader}>
                      <div>
                        <span>
                          {planDecisionReady
                            ? "TODAY PLAN"
                            : "PLAN"}
                        </span>
                      </div>
                    </div>
                    <div
                      className={`${styles.todayScheduleBody} ${styles.scheduleState}`}
                      key={
                        scheduleLoading
                          ? "loading"
                          : scheduleError
                            ? "error"
                            : todaySchedule?.isBreakDay
                              ? "break"
                              : todaySchedule
                                ? "loaded"
                                : "empty"
                      }
                    >
                      {renderPlanContent(todaySchedule, "오늘")}
                    </div>
                  </>
                )}
              </section>
            </div>
            <aside
              className={styles.homeFanartSpace}
              aria-label="팬아트와 방송 캡처"
              onMouseEnter={() => setGalleryPaused(true)}
              onMouseLeave={() => setGalleryPaused(false)}
              onFocusCapture={() => setGalleryPaused(true)}
              onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setGalleryPaused(false);
                }
              }}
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
              {galleryItems[galleryIndex] && (
                <a
                  className={styles.homeGalleryLink}
                  href={galleryItems[galleryIndex].post_url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="이미지 원 게시글 새 탭에서 열기"
                >
                  <img
                    className={styles.homeGalleryImage}
                    key={galleryItems[galleryIndex].image_url}
                    src={galleryItems[galleryIndex].image_url}
                    alt="등록된 팬아트 또는 방송 캡처"
                    referrerPolicy="no-referrer"
                  />
                </a>
              )}
              {galleryItems.length > 1 && (
                <div className={styles.homeGalleryControls} aria-label="이미지 슬라이드">
                  <button
                    type="button"
                    aria-label="이전 이미지"
                    onClick={() => setGalleryIndex((index) => (index - 1 + galleryItems.length) % galleryItems.length)}
                  >
                    ‹
                  </button>
                  <span aria-live="polite">
                    {galleryIndex + 1} / {galleryItems.length}
                  </span>
                  <button
                    type="button"
                    aria-label="다음 이미지"
                    onClick={() => setGalleryIndex((index) => (index + 1) % galleryItems.length)}
                  >
                    ›
                  </button>
                </div>
              )}
              {galleryItems.length === 0 && (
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
          <section
            className={styles.profileSection}
            aria-label="해블린 소개"
            onWheel={handleProfileWheel}
            onTouchStart={handleProfileTouchStart}
            onTouchEnd={handleProfileTouchEnd}
          >
            <div className={styles.profileSlideFrame}>
            <article
              className={`${styles.profileSlide} ${profilePage === 2 ? styles.profileSlideCharacter : profilePage === 3 ? styles.profileSlideFanCharacter : ""}`}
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
                        <img
                          src="https://nng-phinf.pstatic.net/MjAyNjEwMDdfODcg/MDAxNzkxMzI3ODA4OTUx.c-5AAKzc-xM2S0Z9ZWMheGLYTFSTepB59HUzHz55FY4g.iukSGBzvqMsx_AmXx5TvI1Jsznan7-an5mRxnN1OUdEg.PNG/image.png"
                          alt=""
                        />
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
                  </>
                ) : profilePage === 2 ? (
                  <div className={styles.profileCharacterPage}>
                    {/* <div className={styles.profileCharacterHeading}>
                      <p>CHARACTER ARCHIVE</p>
                    </div> */}
                    <figure className={styles.profileCharacterFrame}>
                      <button
                        className={styles.profileImageZoom}
                        type="button"
                        aria-label="해블린 캐릭터 프로필 이미지 크게 보기"
                        onClick={() =>
                          setZoomedProfileImage({
                            src: characterProfileImage.src,
                            alt: "해블린 캐릭터 프로필",
                          })
                        }
                      >
                        <img
                          src={characterProfileImage.src}
                          alt=""
                          width={characterProfileImage.width}
                          height={characterProfileImage.height}
                        />
                        <span className={styles.profileImageZoomHint} aria-hidden="true">
                          크게 보기
                        </span>
                      </button>
                    </figure>
                  </div>
                ) : (
                  <div className={styles.profileFanCharacterPage}>
                    <figure className={styles.profileFanImageFrame}>
                      <button
                        className={styles.profileImageZoom}
                        type="button"
                        aria-label="디그단 소개 이미지 크게 보기"
                        onClick={() =>
                          setZoomedProfileImage({
                            src: fanCharacterImage.src,
                            alt: "해블린의 팬 캐릭터 디그단 소개 이미지",
                          })
                        }
                      >
                        <img
                          src={fanCharacterImage.src}
                          alt=""
                          width={fanCharacterImage.width}
                          height={fanCharacterImage.height}
                        />
                        <span className={styles.profileImageZoomHint} aria-hidden="true">
                          크게 보기
                        </span>
                      </button>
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
            <div className={styles.profileScrollHint} aria-hidden="true">
              <span className={styles.profileScrollArrowUp}>↑</span>
              <span className={styles.profileScrollLabel}>SCROLL</span>
              <span className={styles.profileScrollArrowDown}>↓</span>
            </div>
            </div>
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
                    방송에서 함께 부른 노래들을 모아두었어요. 표지는 관리자가 곡마다 이미지 주소를 등록해요.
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
                      <div className={styles.songbookCoverShell}>
                        {songbookSelectedSong.imageUrl ? (
                          <img src={songbookSelectedSong.imageUrl} alt={`${songbookSelectedSong.title} 앨범 표지`} />
                        ) : (
                          <span>등록된 앨범 표지가 없어요.</span>
                        )}
                      </div>
                      <span className={styles.songbookDetailCategory}>{songbookSelectedSong.category}</span>
                      <h2>{songbookSelectedSong.title}</h2>
                      <p className={styles.songbookDetailArtist}>{songbookSelectedSong.artist}</p>
                      {songbookSelectedSong.note && <p className={styles.songbookDetailNote}>{songbookSelectedSong.note}</p>}
                      {admin && (
                        <button
                          className={styles.songbookSheetLink}
                          type="button"
                          onClick={() => {
                            setSongbookSelectedSong(null);
                            setSongbookPanelView("form");
                            setSongbookFormMessage("");
                            setSongbookFormError("");
                          }}
                        >
                          <span>
                            <strong>새 노래 등록</strong>
                            <small>노래책에 곡을 추가해요.</small>
                          </span>
                          <span className={styles.songbookSheetArrow} aria-hidden="true">＋</span>
                        </button>
                      )}
                    </div>
                  ) : admin ? (
                    <>
                      <div className={styles.songbookAdminHeading}>
                        <span>ADMIN</span>
                        <h2>노래 추가</h2>
                        <p>노래 정보를 입력하면 노래책에 바로 등록돼요.</p>
                      </div>
                      <form className={styles.songbookForm} onSubmit={handleSongbookSubmit}>
                        <label>
                          분류 *
                          <select
                            value={songbookForm.category}
                            onChange={(event) => setSongbookForm({ ...songbookForm, category: event.target.value })}
                            required
                          >
                            <option value="" disabled>분류 선택</option>
                            {["POP", "K-POP", "J-POP", "기타"].map((category) => (
                              <option key={category} value={category}>{category}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          가수 *
                          <input
                            type="text"
                            value={songbookForm.artist}
                            onChange={(event) => setSongbookForm({ ...songbookForm, artist: event.target.value })}
                            maxLength={200}
                            required
                          />
                        </label>
                        <label>
                          제목 *
                          <input
                            type="text"
                            value={songbookForm.title}
                            onChange={(event) => setSongbookForm({ ...songbookForm, title: event.target.value })}
                            maxLength={300}
                            required
                          />
                        </label>
                        <label>
                          비고 <span>(선택)</span>
                          <textarea
                            value={songbookForm.note}
                            onChange={(event) => setSongbookForm({ ...songbookForm, note: event.target.value })}
                            maxLength={1000}
                            rows={3}
                            placeholder="곡에 덧붙일 내용을 입력해 주세요."
                          />
                        </label>
                        <label>
                          앨범 표지 <span>(선택)</span>
                          <input
                            type="url"
                            value={songbookForm.imageUrl}
                            onChange={(event) => setSongbookForm({ ...songbookForm, imageUrl: event.target.value })}
                            placeholder="https://..."
                          />
                        </label>
                        {songbookFormError && <p className={styles.songbookArtworkError} role="alert">{songbookFormError}</p>}
                        {songbookFormMessage && <p className={styles.songbookFormSuccess} role="status">{songbookFormMessage}</p>}
                        <div className={styles.songbookFormFooter}>
                          <p>* 분류, 가수, 제목은 필수 입력이에요.</p>
                          <button type="submit" disabled={songbookSaving}>
                            {songbookSaving ? "등록 중..." : "노래 추가"}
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

        {activeTab === "broadcast" && broadcastTool !== "attendance" && (
          <section className={`${styles.broadcastSection} ${broadcastTool === "burger" ? styles.burgerSection : ""}`} aria-label="방송도구">
            {!broadcastTool ? (
              <>
                <h1>방송도구</h1>
                <p>방송에서 사용할 도구를 선택해 주세요.</p>
                <div className={styles.toolButtons}>
                  <button
                    type="button"
                    onClick={() => setBroadcastTool("roulette")}
                  >
                    룰렛 투표
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAttendanceOpened(true);
                      setBroadcastTool("attendance");
                    }}
                  >
                    닉네임 수집
                  </button>
                  <button type="button" onClick={() => setBroadcastTool("burger")}>
                    햄버거 쌓기
                  </button>
                </div>
              </>
            ) : (
              <>
                {broadcastTool !== "burger" && <button
                  className={styles.backButton}
                  type="button"
                  onClick={() => setBroadcastTool(null)}
                >
                  ← 방송도구 목록
                </button>}
                {broadcastTool === "burger" ? <BurgerGame /> : <RouletteTool />}
              </>
            )}
          </section>
        )}

        {attendanceOpened && (
          <section
            className={styles.broadcastSection}
            aria-label="닉네임 수집"
            hidden={activeTab !== "broadcast" || broadcastTool !== "attendance"}
          >
            <button
              className={styles.backButton}
              type="button"
              onClick={() => setBroadcastTool(null)}
            >
              ← 방송도구 목록
            </button>
            <AttendanceTool />
          </section>
        )}
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerLinks}>
          <button type="button" onClick={() => setPrivacyOpen(true)}>
            이 사이트에 대하여
          </button>
          <a
            href="https://docs.google.com/forms/d/e/1FAIpQLSeUBGzNoiWZgaO8qjOtKVhf_mE20K0Yqr2_0i4ykSfeCRxi2w/viewform?usp=publish-editor"
            target="_blank"
            rel="noreferrer"
          >
            건의사항 남기기
          </a>
        </div>
      </footer>

      {zoomedProfileImage && typeof document !== "undefined" &&
        createPortal(
          <div
            className={styles.profileImageLightbox}
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setZoomedProfileImage(null);
              }
            }}
          >
            <div
              className={styles.profileImageDialog}
              role="dialog"
              aria-modal="true"
              aria-label="확대 이미지"
              tabIndex={-1}
              ref={profileImageDialogRef}
            >
              <button
                className={styles.profileImageClose}
                type="button"
                aria-label="이미지 확대 보기 닫기"
                data-dialog-initial-focus
                onClick={() => setZoomedProfileImage(null)}
              >
                ×
              </button>
              <img src={zoomedProfileImage.src} alt={zoomedProfileImage.alt} />
            </div>
          </div>,
          document.body,
        )}

      {privacyOpen && (
        <div
          className={styles.privacyBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPrivacyOpen(false);
          }}
        >
          <section
            className={styles.privacyDialog}
            ref={privacyDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="about-title"
            tabIndex={-1}
          >
            <div className={styles.privacyDialogHeader}>
              <div>
                <span>ABOUT</span>
                <h2 id="about-title">이 사이트에 대하여</h2>
              </div>
              <button
                type="button"
                className={styles.privacyClose}
                data-dialog-initial-focus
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
                월간 일정표를 볼 수 있고, 방송도구에서는 룰렛을 이용할 수 있어요.
              </p>
              <h3>일정과 홈 이미지</h3>
              <p>
                방송 일정과 홈에 소개하는 팬아트·방송 캡처는 관리자가 직접
                등록하고 관리해요. 이미지 주소와 원 게시글 주소를 사용하며,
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
            ref={galleryDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="gallery-dialog-title"
            tabIndex={-1}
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
                이미지 링크
                <input
                  type="url"
                  data-dialog-initial-focus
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
