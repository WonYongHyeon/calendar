import { useState, useEffect, useRef, useLayoutEffect, useId } from "react";
import styles from "./Calendar.module.css";
import ScheduleModal from "./ScheduleModal";
import ScheduleReadOnlyModal from "./ScheduleReadOnlyModal";
import SearchModal from "./SearchModal";
import { BREAK_DAY_IMAGES } from "./images";
import Swal from "sweetalert2";
import Popover from "@mui/material/Popover";

const PICKER_ROW_HEIGHT = 40;

// 왼쪽 화살표 SVG 컴포넌트
const PrevArrow = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="currentColor"
    width="24px"
    height="24px"
  >
    <path d="M15.41 7.41L14 6L8 12L14 18L15.41 16.59L10.83 12L15.41 7.41Z" />
  </svg>
);

// 오른쪽 화살표 SVG 컴포넌트
const NextArrow = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="currentColor"
    width="24px"
    height="24px"
  >
    <path d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z" />
  </svg>
);

// 검색 아이콘 컴포넌트
const SearchIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="11" cy="11" r="8"></circle>
    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
  </svg>
);

const HamburgerMenu = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="24"
    height="24"
  >
    <path d="M3 12h18M3 6h18M3 18h18" />
  </svg>
);

const getImageUrlById = (id) => {
  const image = BREAK_DAY_IMAGES.find((img) => img.id === id);
  return image ? image.url : null;
};

// 일정 종류별 색상
const EVENT_COLORS = {
  // 기존 데이터 호환
  morning: "var(--color-event-morning)",
  evening: "var(--color-event-evening)",

  // 새로운 일정 색상
  type1: "var(--color-event-morning)",
  type2: "var(--color-event-evening)",
  type3: "var(--color-event-special)",
  type4: "var(--color-event-other)",

  // 개인 일정
  personal: "var(--color-event-personal)",
};

const Calendar = ({ isAdmin = false, fitViewport = false }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [datePickerAnchor, setDatePickerAnchor] = useState(null);
  const [draftYear, setDraftYear] = useState(currentDate.getFullYear());
  const [draftMonth, setDraftMonth] = useState(currentDate.getMonth());
  const [scheduleData, setScheduleData] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isScheduleEditorOpen, setIsScheduleEditorOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [toastMessage, setToastMessage] = useState("");
  const [isSearchModalOpen, setIsSearchModal] = useState(false);
  const [highlightedDate, setHighlightedDate] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [showExpandedMonth, setShowExpandedMonth] = useState(false);
  const [maxEventsToShow, setMaxEventsToShow] = useState({});
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const pickerId = useId();
  const menuRef = useRef(null);
  const calendarRef = useRef(null);
  const yearPickerRef = useRef(null);
  const monthPickerRef = useRef(null);
  const pickerInitialValueRef = useRef({
    year: currentDate.getFullYear(),
    month: currentDate.getMonth(),
  });
  const firstSelectableYear = Math.min(2025, currentDate.getFullYear());
  const lastSelectableYear = Math.max(
    new Date().getFullYear() + 10,
    currentDate.getFullYear(),
  );
  const selectableYears = Array.from(
    { length: lastSelectableYear - firstSelectableYear + 1 },
    (_, index) => firstSelectableYear + index,
  );

  const openDatePicker = (event) => {
    const initialValue = {
      year: currentDate.getFullYear(),
      month: currentDate.getMonth(),
    };
    pickerInitialValueRef.current = initialValue;
    setDraftYear(initialValue.year);
    setDraftMonth(initialValue.month);
    setDatePickerAnchor(event.currentTarget);
  };

  const handleYearScroll = (event) => {
    const index = Math.min(
      selectableYears.length - 1,
      Math.max(
        0,
        Math.round(event.currentTarget.scrollTop / PICKER_ROW_HEIGHT),
      ),
    );
    const year = selectableYears[index];
    setDraftYear((previous) => (previous === year ? previous : year));
  };

  const handleMonthScroll = (event) => {
    const month = Math.min(
      11,
      Math.max(0, Math.round(event.currentTarget.scrollTop / PICKER_ROW_HEIGHT)),
    );
    setDraftMonth((previous) => (previous === month ? previous : month));
  };

  const handlePickerKeyDown = (event, type) => {
    const direction =
      event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!direction) return;

    event.preventDefault();
    const isYear = type === "year";
    const options = isYear
      ? selectableYears
      : Array.from({ length: 12 }, (_, i) => i);
    const currentValue = isYear ? draftYear : draftMonth;
    const currentIndex = options.indexOf(currentValue);
    const nextIndex = Math.min(
      options.length - 1,
      Math.max(0, currentIndex + direction),
    );
    const nextValue = options[nextIndex];
    const pickerRef = isYear ? yearPickerRef : monthPickerRef;

    if (isYear) setDraftYear(nextValue);
    else setDraftMonth(nextValue);

    pickerRef.current?.scrollTo({
      top: nextIndex * PICKER_ROW_HEIGHT,
      behavior: "smooth",
    });
  };

  useLayoutEffect(() => {
    if (!datePickerAnchor) return;

    const frame = requestAnimationFrame(() => {
      const initialValue = pickerInitialValueRef.current;
      yearPickerRef.current?.scrollTo({
        top: (initialValue.year - firstSelectableYear) * PICKER_ROW_HEIGHT,
        behavior: "auto",
      });
      monthPickerRef.current?.scrollTo({
        top: initialValue.month * PICKER_ROW_HEIGHT,
        behavior: "auto",
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [datePickerAnchor, firstSelectableYear]);

  const showToast = (message) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(""), 5000);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 800);
      setShowExpandedMonth(fitViewport && window.innerWidth > 768);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [fitViewport]);

  const fetchSchedules = async () => {
    setIsLoading(true);
    try {
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth() + 1;
      // 현재 연도와 월을 쿼리 파라미터로 추가
      const response = await fetch(
        `/api/schedules?year=${year}&month=${month}`,
      );

      if (!response.ok) {
        throw new Error("Network response was not ok");
      }
      const data = await response.json();
      setScheduleData(data);
    } catch (error) {
      console.error("Failed to fetch schedules from API:", error);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchSchedules();
  }, [currentDate]);

  useEffect(() => {
    if (highlightedDate) {
      const timer = setTimeout(() => {
        setHighlightedDate(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [highlightedDate]);

  useLayoutEffect(() => {
    if (isLoading || showExpandedMonth) return;

    const calculateMaxEvents = () => {
      const calendar = calendarRef.current;
      if (!calendar) return;

      const newMaxEvents = {};

      const dateCells = calendar.querySelectorAll(`.${styles.dateCell}`);

      dateCells.forEach((cell) => {
        const dateStr = cell.getAttribute("data-date");
        if (!dateStr) return;

        const dateHeader = cell.querySelector(`.${styles.dateHeader}`);

        const eventList = cell.querySelector(`.${styles.eventsList}`);

        const cellHeight = cell.clientHeight;

        const cellStyle = window.getComputedStyle(cell);

        const paddingTop = parseFloat(cellStyle.paddingTop) || 0;

        const paddingBottom = parseFloat(cellStyle.paddingBottom) || 0;

        const headerHeight = dateHeader?.getBoundingClientRect().height || 0;

        /*
         * +n개 더보기 버튼이 들어갈 공간을 미리 확보
         */
        const moreButtonSpace =
          window.innerWidth <= 480 ? 15 : window.innerWidth <= 768 ? 18 : 22;

        const availableHeight =
          cellHeight -
          paddingTop -
          paddingBottom -
          headerHeight -
          moreButtonSpace;

        /*
         * 실제 일정 아이템 하나의 높이를 측정
         */
        const firstEvent = eventList?.querySelector("li");

        let eventHeight;

        if (firstEvent) {
          const rect = firstEvent.getBoundingClientRect();

          const eventStyle = window.getComputedStyle(firstEvent);

          const marginTop = parseFloat(eventStyle.marginTop) || 0;

          const marginBottom = parseFloat(eventStyle.marginBottom) || 0;

          eventHeight = rect.height + marginTop + marginBottom;
        } else {
          /*
           * 일정이 없는 셀에서도 계산이 필요하므로
           * 화면 너비별 fallback
           */
          if (window.innerWidth <= 480) {
            eventHeight = 18;
          } else if (window.innerWidth <= 768) {
            eventHeight = 20;
          } else {
            eventHeight = 26;
          }
        }

        const maxEvents = Math.max(
          0,
          Math.floor(availableHeight / eventHeight),
        );

        // 실제 CSS 크기를 기준으로 표시 개수 보정
        let safeMaxEvents = maxEvents;

        const totalEvents = scheduleData[dateStr]?.events?.length ?? 0;

        if (totalEvents > 0 && eventList) {
          const cellRect = cell.getBoundingClientRect();
          const listRect = eventList.getBoundingClientRect();
          const listStyle = window.getComputedStyle(eventList);

          const gap = parseFloat(listStyle.rowGap) || 0;

          // 실제 일정 카드 높이 측정
          const sampleEvent = document.createElement("li");

          sampleEvent.className = styles.eventItemMorning;
          const sampleEventRow = document.createElement("div");
          sampleEventRow.className = styles.eventCellTitleRow;
          const sampleDot = document.createElement("span");
          sampleDot.className = styles.eventColorDot;
          const sampleLabel = document.createElement("span");
          sampleLabel.className = styles.eventLabel;
          sampleLabel.textContent = "높이 측정";
          sampleEventRow.append(sampleDot, sampleLabel);
          sampleEvent.appendChild(sampleEventRow);
          if (
            scheduleData[dateStr]?.events?.some((event) => event.memo?.trim())
          ) {
            const sampleMemo = document.createElement("small");
            sampleMemo.className = styles.eventMemo;
            // 미리보기 메모는 최대 3줄이므로 그 높이를 기준으로 공간을 예약
            sampleMemo.textContent = "메모\n메모\n메모";
            sampleEvent.appendChild(sampleMemo);
          }
          sampleEvent.style.visibility = "hidden";

          eventList.appendChild(sampleEvent);

          const sampleRect = sampleEvent.getBoundingClientRect();
          const sampleStyle = window.getComputedStyle(sampleEvent);

          const itemHeight =
            sampleRect.height +
            (parseFloat(sampleStyle.marginTop) || 0) +
            (parseFloat(sampleStyle.marginBottom) || 0);

          sampleEvent.remove();

          // 실제 더보기 버튼 높이 측정
          const sampleMore = document.createElement("div");

          sampleMore.className = styles.moreButton;
          sampleMore.textContent = "+99개 더보기";
          sampleMore.style.visibility = "hidden";

          cell.appendChild(sampleMore);

          const moreRect = sampleMore.getBoundingClientRect();
          const moreStyle = window.getComputedStyle(sampleMore);

          const moreHeight =
            moreRect.height +
            (parseFloat(moreStyle.marginTop) || 0) +
            (parseFloat(moreStyle.marginBottom) || 0);

          sampleMore.remove();

          const listMarginBottom = parseFloat(listStyle.marginBottom) || 0;

          // 실제 사용할 수 있는 공간
          const realAvailableHeight =
            cellRect.bottom -
            paddingBottom -
            listRect.top -
            listMarginBottom -
            moreHeight -
            2;

          // 실제 카드 높이와 간격으로 계산
          const realMaxEvents =
            itemHeight + gap > 0
              ? Math.max(
                  0,
                  Math.floor((realAvailableHeight + gap) / (itemHeight + gap)),
                )
              : 0;

          // 기존 계산보다 많이 표시하지 않도록 제한
          safeMaxEvents = Math.min(maxEvents, realMaxEvents);
        }

        newMaxEvents[dateStr] = safeMaxEvents;
      });

      setMaxEventsToShow(newMaxEvents);
    };

    /*
     * DOM/CSS 적용이 끝난 다음 계산
     */
    const frame = requestAnimationFrame(calculateMaxEvents);

    /*
     * 화면 크기가 바뀌면 다시 계산
     */
    const resizeObserver = new ResizeObserver(calculateMaxEvents);

    if (calendarRef.current) {
      resizeObserver.observe(calendarRef.current);
    }

    window.addEventListener("resize", calculateMaxEvents);

    return () => {
      cancelAnimationFrame(frame);

      resizeObserver.disconnect();

      window.removeEventListener("resize", calculateMaxEvents);
    };
  }, [currentDate, scheduleData, isLoading, showExpandedMonth]);
  const handlePrevMonth = () => {
    setCurrentDate(
      new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1),
    );
    setHighlightedDate(null);
  };

  const handleNextMonth = () => {
    setCurrentDate(
      new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1),
    );
    setHighlightedDate(null);
  };

  const handleGoToday = () => {
    setCurrentDate(new Date());
    setHighlightedDate(null);
  };

  const handleDateClick = (dateStr) => {
    setSelectedDate(dateStr);
    setIsScheduleEditorOpen(false);
    setIsModalOpen(true);
    setHighlightedDate(null);
  };

  const handleCloseModal = () => {
    setIsScheduleEditorOpen(false);
    setIsModalOpen(false);
    setSelectedDate(null);
  };

  const handleOpenSearchModal = () => {
    setIsSearchModal(true);
    setIsMenuOpen(false);
  };

  const handleCloseSearchModal = () => {
    setIsSearchModal(false);
  };

  const handleGoToDate = (dateStr) => {
    const [year, month, day] = dateStr.split("-").map(Number);
    setCurrentDate(new Date(year, month - 1, day));
    setHighlightedDate(dateStr);
    setIsSearchModal(false);
  };

  const handleActionWithPassword = async (action) => {
    const title = action === "backup" ? "데이터 백업" : "데이터 복원";
    const html =
      action === "backup"
        ? "현재 일정표를 백업합니다.<br>기존 백업 데이터는 덮어쓰여집니다."
        : "<b>경고:</b> 백업된 데이터로 현재 일정표를 덮어쓰시겠습니까?";
    const confirmButtonText = action === "backup" ? "백업" : "복원";
    Swal.fire({
      title,
      html,
      input: "password",
      inputPlaceholder: "비밀번호를 입력하세요",
      showCancelButton: true,
      confirmButtonText,
      cancelButtonText: "취소",
      showLoaderOnConfirm: true,
      preConfirm: async (password) => {
        try {
          const response = await fetch(`/api/backup-restore?action=${action}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password }),
          });
          if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || `${title}에 실패했습니다.`);
          }
          return response.json();
        } catch (error) {
          Swal.showValidationMessage(`요청 실패: ${error.message}`);
        }
      },
      allowOutsideClick: () => !Swal.isLoading(),
    }).then((result) => {
      if (result.isConfirmed) {
        Swal.fire({
          icon: "success",
          title: "완료!",
          text: `일정표 ${
            action === "backup" ? "백업" : "복원"
          }이 성공적으로 완료되었습니다.`,
        });
        if (action === "restore") {
          fetchSchedules();
        }
      }
    });
  };

  const handleSaveSchedule = async (
    dateStr,
    newEvents,
    newMemo,
    isBreakDay,
    breakDayImageId,
    morningTime,
    afternoonTime,
    shouldCloseModal = true,
    broadcastTimes,
  ) => {
    const originalData = scheduleData[dateStr] || {
      events: [],
      memo: "",
      isBreakDay: false,
      version: 0,
      breakDayImageId: null,
      morningTime: "",
      afternoonTime: "",
      broadcastTimes: [],
    };

    // 기존 오전/오후 시간 입력값이 변경되었는지 확인
    const legacyTimesChanged =
      morningTime !== (originalData.morningTime || "") ||
      afternoonTime !== (originalData.afternoonTime || "");

    // 저장할 방송 시간 결정
    const timesToSave = isBreakDay
      ? []
      : Array.isArray(broadcastTimes)
        ? broadcastTimes
        : legacyTimesChanged
          ? [morningTime, afternoonTime]
          : Array.isArray(originalData.broadcastTimes)
            ? originalData.broadcastTimes
            : [morningTime, afternoonTime];

    // 빈 값 제거, 중복 제거, 시간순 정렬
    const normalizedBroadcastTimes = [
      ...new Set(
        timesToSave
          .filter((time) => typeof time === "string")
          .map((time) => time.trim())
          .filter(Boolean),
      ),
    ].sort();

    const optimisticData = { ...scheduleData };

    if (
      newEvents.length > 0 ||
      newMemo.trim() ||
      normalizedBroadcastTimes.length > 0 ||
      isBreakDay
    ) {
      optimisticData[dateStr] = {
        ...originalData,
        events: newEvents,
        memo: newMemo,
        isBreakDay: isBreakDay,
        breakDayImageId: isBreakDay ? breakDayImageId : null,
        version: (originalData.version || 0) + 1,
        morningTime: isBreakDay ? "" : morningTime,
        afternoonTime: isBreakDay ? "" : afternoonTime,
        broadcastTimes: normalizedBroadcastTimes,
      };
    } else {
      delete optimisticData[dateStr];
    }

    setScheduleData(optimisticData);
    if (shouldCloseModal) {
      setIsScheduleEditorOpen(false);
    }

    try {
      const response = await fetch("/api/schedules", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          date: dateStr,
          events: newEvents,
          memo: newMemo,
          isBreakDay: isBreakDay,
          version: originalData.version,
          breakDayImageId: isBreakDay ? breakDayImageId : null,
          morningTime: isBreakDay ? "" : morningTime,
          afternoonTime: isBreakDay ? "" : afternoonTime,
          broadcastTimes: normalizedBroadcastTimes,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        showToast(
          errorData.error || "일정 저장에 실패했습니다. 다시 시도해 주세요.",
        );
        setScheduleData((prevData) => ({
          ...prevData,
          [dateStr]: originalData,
        }));
        fetchSchedules();
      } else {
        const { schedule } = await response.json();
        const formattedSchedule = schedule
          ? {
              events: schedule.events,
              memo: schedule.memo,
              isBreakDay: schedule.is_break_day,
              version: schedule.version,
              breakDayImageId: schedule.break_day_image_id,
              morningTime: schedule.morning_time,
              afternoonTime: schedule.afternoon_time,
              broadcastTimes: Array.isArray(schedule.broadcast_times)
                ? schedule.broadcast_times
                : [],
            }
          : null;

        setScheduleData((prevData) => {
          const newScheduleData = { ...prevData };
          if (formattedSchedule) {
            newScheduleData[dateStr] = formattedSchedule;
          } else {
            delete newScheduleData[dateStr];
          }
          return newScheduleData;
        });
      }
    } catch (error) {
      console.error("Failed to save schedule to API:", error);
      showToast("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
      setScheduleData((prevData) => ({ ...prevData, [dateStr]: originalData }));
      fetchSchedules();
    }
  };

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const lastDateOfMonth = new Date(year, month + 1, 0).getDate();
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  const cells = [];

  for (let i = 0; i < firstDayOfMonth; i++) {
    cells.push(
      <div
        key={`prev-${i}`}
        className={`${styles.dateCell} ${styles.otherMonth}`}
      ></div>,
    );
  }

  for (let day = 1; day <= lastDateOfMonth; day++) {
    const date = new Date(year, month, day);
    const dateStr = `${date.getFullYear()}-${String(
      date.getMonth() + 1,
    ).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const today = new Date();
    const isToday =
      day === today.getDate() &&
      month === today.getMonth() &&
      year === today.getFullYear();
    const cellData = scheduleData[dateStr];
    const events = cellData?.events || [];
    const memo = cellData?.memo || "";
    const breakDayImageId = cellData?.breakDayImageId || null;
    const broadcastTimes = Array.isArray(cellData?.broadcastTimes)
      ? cellData.broadcastTimes
      : [];
    const maxEventsCount = maxEventsToShow[dateStr] || 0;
    const visibleEvents = showExpandedMonth
      ? events.slice(0, 6)
      : events.slice(0, maxEventsCount);
    const displayedEventsCount = visibleEvents.length;
    const remainingEventsCount =
      events.length > displayedEventsCount
        ? events.length - displayedEventsCount
        : 0;
    const isBreakDay = cellData?.isBreakDay === true;
    const isBreakDayWithReason = isBreakDay && memo.trim();
    const isHighlighted = highlightedDate === dateStr;

    cells.push(
      <div
        key={dateStr}
        data-date={dateStr}
        className={`${styles.dateCell} ${isToday ? styles.today : ""} ${
          isBreakDay ? styles.breakDay : ""
        } ${remainingEventsCount > 0 ? styles.hasMore : ""} ${isHighlighted ? styles.highlightedCell : ""}`}
        onClick={() => handleDateClick(dateStr)}
      >
        <div className={styles.dateHeader}>
          <div className={styles.dateNum}>{day}</div>

          {!isBreakDay && broadcastTimes.length > 0 && (
            <div
              className={styles.timeDisplay}
              title={broadcastTimes.join(" · ")}
            >
              {broadcastTimes.join(" · ")}
            </div>
          )}
        </div>
        {isBreakDay && (
          <div className={styles.breakDayContent}>
            {isBreakDayWithReason ? (
              <div className={styles.breakReasonText}>{memo}</div>
            ) : (
              <span className={styles.breakReasonTitle}>휴방</span>
            )}
            {breakDayImageId && (
              <div className={styles.breakDayImageContainer}>
                <img
                  className={styles.breakDayImage}
                  src={getImageUrlById(breakDayImageId)}
                  alt="휴방 이미지"
                />
              </div>
            )}
          </div>
        )}
        {!isBreakDay && (
          <>
            <ul className={styles.eventsList}>
              {visibleEvents.map((evt, idx) => {
                const type = evt.scheduleType;

                const eventColor = EVENT_COLORS[type] || EVENT_COLORS.type1;

                let eventClass = styles.eventItemMorning;

                if (type === "evening" || type === "type2") {
                  eventClass = styles.eventItemEvening;
                }

                if (type === "personal") {
                  eventClass = styles.eventItemPersonal;
                }

                if (type === "type3") eventClass = styles.eventItemType3;
                if (type === "type4") eventClass = styles.eventItemType4;

                return (
                  <li
                    key={evt.id || idx}
                    className={eventClass}
                    style={{
                      "--event-dot-color": eventColor,
                    }}
                  >
                    <span className={styles.eventCellTitleRow}>
                      <span className={styles.eventColorDot} aria-hidden="true" />
                      <span className={styles.eventLabel}>{evt.text}</span>
                    </span>
                    {evt.memo?.trim() && (
                      <small className={styles.eventMemo}>{evt.memo}</small>
                    )}
                  </li>
                );
              })}
            </ul>
            {remainingEventsCount > 0 && (
              <div className={styles.moreButton}>
                +{remainingEventsCount}개 더보기
              </div>
            )}
          </>
        )}
      </div>,
    );
  }

  const totalDaysInGrid = firstDayOfMonth + lastDateOfMonth;
  const requiredCells = Math.ceil(totalDaysInGrid / 7) * 7;
  const remainingCells = requiredCells - cells.length;
  for (let i = 0; i < remainingCells; i++) {
    cells.push(
      <div
        key={`next-${i}`}
        className={`${styles.dateCell} ${styles.otherMonth}`}
        onClick={null}
      ></div>,
    );
  }

  return (
    <div
      className={`${styles.calendarContainer} ${fitViewport ? styles.calendarFitViewport : ""}`}
    >
      <div className={styles.calendarHeader}>
        <>
          <button
            type="button"
            className={styles.currentMonth}
            onClick={openDatePicker}
            aria-haspopup="dialog"
            aria-expanded={Boolean(datePickerAnchor)}
          >
            {currentDate.getFullYear()}년 {currentDate.getMonth() + 1}월
            <span aria-hidden="true">▼</span>
          </button>

          <Popover
            open={Boolean(datePickerAnchor)}
            anchorEl={datePickerAnchor}
            onClose={() => setDatePickerAnchor(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
            transformOrigin={{ vertical: "top", horizontal: "left" }}
            slotProps={{
              paper: {
                sx: {
                  mt: 1,
                  borderRadius: "18px",
                  boxShadow: "0 12px 36px rgba(38, 43, 78, 0.2)",
                  overflow: "hidden",
                },
              },
            }}
          >
            <div
              className={styles.datePickerPanel}
              role="dialog"
              aria-label="연도와 월 선택"
            >
              <div className={styles.datePickerColumns}>
                <section className={styles.datePickerColumn}>
                  <h3>연도</h3>
                  <div
                    ref={yearPickerRef}
                    className={styles.datePickerScroll}
                    role="listbox"
                    aria-label="연도 목록"
                    aria-valuetext={`${draftYear}년`}
                    aria-activedescendant={`${pickerId}-year-${draftYear}`}
                    tabIndex={0}
                    onScroll={handleYearScroll}
                    onKeyDown={(event) => handlePickerKeyDown(event, "year")}
                  >
                    {selectableYears.map((year) => (
                      <div
                        key={year}
                        id={`${pickerId}-year-${year}`}
                        className={`${styles.datePickerOption} ${draftYear === year ? styles.datePickerOptionSelected : ""}`}
                        role="option"
                        aria-selected={draftYear === year}
                        onClick={() => {
                          setDraftYear(year);
                          yearPickerRef.current?.scrollTo({
                            top: (year - firstSelectableYear) * PICKER_ROW_HEIGHT,
                            behavior: "smooth",
                          });
                        }}
                      >
                        {year}년
                      </div>
                    ))}
                  </div>
                </section>

                <section className={styles.datePickerColumn}>
                  <h3>월</h3>
                  <div
                    ref={monthPickerRef}
                    className={styles.datePickerScroll}
                    role="listbox"
                    aria-label="월 목록"
                    aria-valuetext={`${draftMonth + 1}월`}
                    aria-activedescendant={`${pickerId}-month-${draftMonth}`}
                    tabIndex={0}
                    onScroll={handleMonthScroll}
                    onKeyDown={(event) => handlePickerKeyDown(event, "month")}
                  >
                    {Array.from({ length: 12 }, (_, month) => (
                      <div
                        key={month}
                        id={`${pickerId}-month-${month}`}
                        className={`${styles.datePickerOption} ${draftMonth === month ? styles.datePickerOptionSelected : ""}`}
                        role="option"
                        aria-selected={draftMonth === month}
                        onClick={() => {
                          setDraftMonth(month);
                          monthPickerRef.current?.scrollTo({
                            top: month * PICKER_ROW_HEIGHT,
                            behavior: "smooth",
                          });
                        }}
                      >
                        {month + 1}월
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <div className={styles.datePickerActions}>
                <button
                  type="button"
                  className={styles.datePickerCancel}
                  onClick={() => setDatePickerAnchor(null)}
                >
                  취소
                </button>
                <button
                  type="button"
                  className={styles.datePickerApply}
                  onClick={() => {
                    setCurrentDate(new Date(draftYear, draftMonth, 1));
                    setHighlightedDate(null);
                    setDatePickerAnchor(null);
                  }}
                >
                  선택
                </button>
              </div>
            </div>
          </Popover>
        </>
        <div className={styles.navButtons}>
          <button className={styles.navBtn} onClick={handlePrevMonth}>
            <PrevArrow />
          </button>
          <button className={styles.todayBtn} onClick={handleGoToday}>
            오늘
          </button>
          <button className={styles.navBtn} onClick={handleNextMonth}>
            <NextArrow />
          </button>
          <div className={styles.floatingMenuContainer} ref={menuRef}>
            {isMenuOpen && (
              <div className={styles.floatingMenu}>
                <ul>
                  <li onClick={handleOpenSearchModal}>
                    <SearchIcon />
                    <span>일정 검색</span>
                  </li>
                  <li onClick={() => handleActionWithPassword("backup")}>
                    데이터 백업
                  </li>
                  <li onClick={() => handleActionWithPassword("restore")}>
                    데이터 복원
                  </li>
                </ul>
              </div>
            )}
            <button
              className={styles.searchFloatingBtn}
              type="button"
              aria-label={isMenuOpen ? "일정 도구 메뉴 닫기" : "일정 도구 메뉴 열기"}
              aria-expanded={isMenuOpen}
              onClick={() => setIsMenuOpen((prev) => !prev)}
            >
              <HamburgerMenu />
            </button>
          </div>
        </div>
      </div>
      <div className={`${styles.calendarGrid} ${styles.calendarWeekdayGrid}`}>
        {days.map((day) => (
          <div key={day} className={styles.dayName}>
            {day}
          </div>
        ))}
      </div>
      {isLoading ? (
        <div
          className={`${styles.calendarGrid} ${styles.calendarDateGrid} ${
            fitViewport ? styles.calendarLoadingDateGrid : ""
          }`}
          style={
            fitViewport
              ? { "--calendar-week-count": Math.ceil(cells.length / 7) }
              : {
                  minHeight: "500px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }
          }
        >
          <p className={fitViewport ? styles.calendarLoadingMessage : undefined}>
            🗓️ 일정 데이터를 불러오는 중...
          </p>
        </div>
      ) : (
        <div
          ref={calendarRef}
          className={`${styles.calendarGrid} ${styles.calendarDateGrid}`}
          style={{ "--calendar-week-count": Math.ceil(cells.length / 7) }}
        >
          {cells}
        </div>
      )}

      {isModalOpen &&
        (isScheduleEditorOpen ? (
          <ScheduleModal
            dateStr={selectedDate}
            data={
              scheduleData[selectedDate] || {
                events: [],
                memo: "",
                version: 0,
                isBreakDay: false,
                breakDayImageId: null,
                broadcastTimes: [],
              }
            }
            onClose={() => setIsScheduleEditorOpen(false)}
            onSave={handleSaveSchedule}
          />
        ) : (
          <ScheduleReadOnlyModal
            dateStr={selectedDate}
            data={
              scheduleData[selectedDate] || {
                events: [],
                memo: "",
                isBreakDay: false,
                breakDayImageId: null,
                broadcastTimes: [],
              }
            }
            onClose={handleCloseModal}
            canEdit={isAdmin}
            onRegister={() => setIsScheduleEditorOpen(true)}
          />
        ))}

      {isSearchModalOpen && (
        <SearchModal
          onClose={handleCloseSearchModal}
          onSelectDate={handleGoToDate}
        />
      )}

      {toastMessage && (
        <div className={styles.toastContainer}>
          <div className={styles.toastMessage}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>
              {toastMessage.split("\n").map((line, index) => (
                <span key={index}>
                  {line}
                  {index < toastMessage.split("\n").length - 1 && <br />}
                </span>
              ))}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default Calendar;
