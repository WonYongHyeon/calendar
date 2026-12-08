"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import { useChzzkChat } from "../src/app/hooks/useChzzkChat";
import styles from "./AttendanceTool.module.css";

const DEFAULT_CHANNEL_ID = "e14259667937be6e561d28ab156718be";

function formatChatTime(timestamp) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(timestamp);
}

function hasSubscriberBadge(profile) {
  if (profile?.streamingProperty?.subscription) return true;

  const badgeValues = [profile?.badges, profile?.activityBadges, profile?.badge]
    .flatMap((value) => {
      if (Array.isArray(value)) return value;
      return value ? [value] : [];
    });
  const subscriberText = /(구독자?|정기\s*구독|멤버십|subscriber|subscription|membership)/i;

  return badgeValues.some((badge) => {
    if (typeof badge === "string") return subscriberText.test(badge);
    if (!badge || typeof badge !== "object") return false;

    return [
      badge.badgeId,
      badge.badgeName,
      badge.name,
      badge.label,
      badge.title,
      badge.description,
      badge.type,
    ].some((value) => typeof value === "string" && subscriberText.test(value));
  });
}

function getSubscriptionBadgeImage(profile) {
  const imageUrl = profile?.streamingProperty?.subscription?.badge?.imageUrl;
  return typeof imageUrl === "string" ? imageUrl : "";
}

function shuffleItems(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export default function AttendanceTool() {
  const [inputChannelId, setInputChannelId] = useState("");
  const [channelId, setChannelId] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [attendees, setAttendees] = useState([]);
  const [selectedUid, setSelectedUid] = useState(null);
  const [messagesByUid, setMessagesByUid] = useState({});
  const [subscriberOnly, setSubscriberOnly] = useState(false);
  const [excludeWinners, setExcludeWinners] = useState(true);
  const [winners, setWinners] = useState([]);
  const [currentWinner, setCurrentWinner] = useState(null);
  const [tickerNames, setTickerNames] = useState([]);
  const [isSpinning, setIsSpinning] = useState(false);
  const tickerTrackRef = useRef(null);
  const spinTimelineRef = useRef(null);
  const pendingWinnerRef = useRef(null);
  const stopTimerRef = useRef(null);
  const chatMessagesRef = useRef(null);
  const isRecordingRef = useRef(false);

  const handleChatMessage = useCallback(({ uid, nickname, message, profile }) => {
    if (!isRecordingRef.current) return;

    const key = uid || `nickname:${nickname}`;
    const timestamp = Date.now();
    const isSubscriber = hasSubscriberBadge(profile);
    const subscriberBadgeImage = getSubscriptionBadgeImage(profile);

    setAttendees((current) => {
      const existing = current.find((person) => person.key === key);
      if (existing) {
        return current.map((person) =>
          person.key === key
            ? {
                ...person,
                nickname,
                count: person.count + 1,
                lastMessageAt: timestamp,
                isSubscriber: person.isSubscriber || isSubscriber,
                subscriberBadgeImage: subscriberBadgeImage || person.subscriberBadgeImage,
              }
            : person,
        );
      }
      return [...current, {
        key,
        nickname,
        count: 1,
        firstMessageAt: timestamp,
        lastMessageAt: timestamp,
        isSubscriber,
        subscriberBadgeImage,
      }];
    });

    setMessagesByUid((current) => ({
      ...current,
      [key]: [...(current[key] || []), { message, timestamp }],
    }));
  }, []);

  const { status, errorMsg } = useChzzkChat(channelId, handleChatMessage);
  const selectedAttendee = attendees.find((person) => person.key === selectedUid);
  const selectedMessages = messagesByUid[selectedUid] || [];
  const winnerKeys = new Set(winners.map((winner) => winner.key));
  const rouletteCandidates = attendees.filter((person) =>
    (!subscriberOnly || person.isSubscriber) &&
    (!excludeWinners || !winnerKeys.has(person.key)),
  );

  useEffect(() => () => {
    spinTimelineRef.current?.kill();
    if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current);
  }, []);

  useEffect(() => {
    if (!isSpinning || !tickerNames.length || !tickerTrackRef.current) return undefined;

    const track = tickerTrackRef.current;
    const rowHeight = 28;
    const finalCenterIndex = tickerNames.length - 3;
    const rows = Array.from(track.children);
    gsap.set(track, { y: 0 });

    spinTimelineRef.current = gsap.to(track, {
      y: -(finalCenterIndex - 2) * rowHeight,
      duration: 6.3,
      ease: "power4.out",
      onUpdate: () => {
        const y = Number(gsap.getProperty(track, "y")) || 0;
        const centerIndex = Math.round(-y / rowHeight) + 2;
        rows.forEach((row, index) => {
          const distance = Math.abs(index - centerIndex);
          row.classList.toggle(styles.rouletteNameCurrent, distance === 0);
          row.classList.toggle(styles.rouletteNameNeighborNear, distance === 1);
          row.classList.toggle(styles.rouletteNameNeighborFar, distance >= 2);
        });
      },
      onComplete: () => {
        const selectedWinner = pendingWinnerRef.current;
        if (selectedWinner) {
          setCurrentWinner(selectedWinner);
          setWinners((current) => [selectedWinner, ...current]);
        }
        pendingWinnerRef.current = null;
        spinTimelineRef.current = null;
        setIsSpinning(false);
      },
    });

    return () => {
      spinTimelineRef.current?.kill();
      spinTimelineRef.current = null;
    };
  }, [isSpinning, tickerNames]);

  useEffect(() => {
    if (!selectedUid || !chatMessagesRef.current) return;
    chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
  }, [selectedUid, selectedMessages.length]);

  const channelName = useMemo(
    () => (channelId === DEFAULT_CHANNEL_ID ? "해블린" : "입력한 채널"),
    [channelId],
  );

  const startRecording = (event) => {
    event.preventDefault();
    const nextChannelId = inputChannelId.trim() || DEFAULT_CHANNEL_ID;
    isRecordingRef.current = true;
    setIsStopping(false);
    setChannelId(nextChannelId);
    setIsRecording(true);
  };

  const stopRecording = () => {
    isRecordingRef.current = false;
    setIsRecording(false);
    setIsStopping(true);
    setChannelId("");
    stopTimerRef.current = window.setTimeout(() => {
      setIsStopping(false);
      stopTimerRef.current = null;
    }, 800);
  };

  const clearRecords = () => {
    spinTimelineRef.current?.kill();
    spinTimelineRef.current = null;
    pendingWinnerRef.current = null;
    setIsSpinning(false);
    setAttendees([]);
    setMessagesByUid({});
    setSelectedUid(null);
    setWinners([]);
    setCurrentWinner(null);
    setTickerNames([]);
  };

  const spinAttendanceRoulette = () => {
    if (isSpinning || !rouletteCandidates.length) return;

    const selectedWinner = rouletteCandidates[Math.floor(Math.random() * rouletteCandidates.length)];
    const shuffledCandidates = shuffleItems(rouletteCandidates);
    const winnerIndex = shuffledCandidates.findIndex((person) => person.key === selectedWinner.key);
    const wheelOrder = [
      ...shuffledCandidates.slice(winnerIndex + 1),
      ...shuffledCandidates.slice(0, winnerIndex + 1),
    ];
    const cycleCount = Math.max(3, Math.ceil(15 / wheelOrder.length));
    const totalTicks = wheelOrder.length * cycleCount;
    setCurrentWinner(null);
    pendingWinnerRef.current = selectedWinner;
    const sequence = Array.from({ length: totalTicks }, (_, index) => wheelOrder[index % wheelOrder.length]);
    const tickerSequence = [
      wheelOrder[(wheelOrder.length - 2) % wheelOrder.length],
      wheelOrder[(wheelOrder.length - 1) % wheelOrder.length],
      ...sequence,
      wheelOrder[0],
      wheelOrder[1 % wheelOrder.length],
    ];
    setTickerNames(tickerSequence.map((person, index) => ({
      id: `${index}-${person.key}`,
      key: person.key,
      nickname: person.nickname,
      isWinner: index === tickerSequence.length - 3 && person.key === selectedWinner.key,
    })));
    setIsSpinning(true);
  };

  return (
    <div className={styles.attendanceTool}>
      <header className={styles.header}>
        <div>
          <h1>닉네임 수집</h1>
          <p>채팅에 참여한 닉네임과 각 참여자의 채팅 기록을 모아요.</p>
        </div>
        <span className={`${styles.status} ${isRecording ? styles.statusLive : ""}`}>
          <i aria-hidden="true" />
          {isRecording
            ? (status === "CONNECTED" ? "기록 중" : "채팅 연결 중")
            : isStopping
              ? "중지 중"
              : "대기 중"}
        </span>
      </header>

      <form className={styles.connectForm} onSubmit={startRecording}>
        <label htmlFor="attendance-channel-id">치지직 채널 ID</label>
        <div className={styles.formRow}>
          <input
            id="attendance-channel-id"
            value={inputChannelId}
            onChange={(event) => setInputChannelId(event.target.value)}
            placeholder="채널 ID를 비워두면 해블린 채널의 채팅으로 연결됩니다."
            disabled={isRecording}
          />
          {isRecording ? (
            <button className={styles.stopButton} type="button" onClick={stopRecording}>
              기록 중지
            </button>
          ) : isStopping ? (
            <button className={styles.stopButton} type="button" disabled>
              중지 중...
            </button>
          ) : (
            <button className={styles.startButton} type="submit">실행</button>
          )}
        </div>
        {isStopping && <p className={styles.connectionText} role="status">채팅 연결을 종료했어요.</p>}
        {isRecording && (
          <p className={styles.connectionText} role="status">
            {status === "CONNECTED"
              ? `${channelName} 채팅에 연결됐어요.`
              : status === "ERROR"
                ? errorMsg || "채팅 연결에 실패했어요."
                : "치지직 채팅에 연결하고 있어요."}
          </p>
        )}
      </form>

      <div className={styles.recordsHeader}>
        <strong>실시간 채팅 참여자</strong>
        <span>{attendees.length}명 참여 · {attendees.reduce((sum, person) => sum + person.count, 0)}개 메시지</span>
        <button type="button" onClick={clearRecords} disabled={!attendees.length}>기록 비우기</button>
      </div>

      <div className={`${styles.records} ${selectedAttendee ? styles.recordsWithDetail : ""}`}>
        <section className={styles.attendeePane} aria-label="채팅 참여자">
          <h2>참여자 <span>{attendees.length}</span></h2>
          {attendees.length ? (
            <ul>
              {attendees.map((person) => {
                const excludedByFilter =
                  (subscriberOnly && !person.isSubscriber) ||
                  (excludeWinners && winnerKeys.has(person.key));
                const exclusionReason =
                  subscriberOnly && !person.isSubscriber
                    ? "구독자만 추첨 설정으로 제외됨"
                    : excludeWinners && winnerKeys.has(person.key)
                      ? "이미 당첨되어 추첨에서 제외됨"
                      : undefined;

                return (
                  <li key={person.key}>
                    <button
                      type="button"
                      className={excludedByFilter ? styles.attendeeExcluded : ""}
                      title={exclusionReason}
                      onClick={() => setSelectedUid(person.key)}
                    >
                      {person.subscriberBadgeImage && (
                        <img
                          className={styles.subscriberBadgeImage}
                          src={person.subscriberBadgeImage}
                          alt="구독자 배지"
                          title="구독자"
                        />
                      )}
                      <span className={styles.attendeeName}>{person.nickname}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={styles.emptyState}>{isRecording ? "첫 채팅을 기다리고 있어요." : "실행하면 채팅 참여자가 여기에 나타나요."}</p>
          )}
        </section>

        {selectedAttendee && (
          <section className={styles.messagePane} aria-label={`${selectedAttendee.nickname}님의 채팅 기록`}>
            <header className={styles.messagePaneHeader}>
              <div>
                <h2>
                  {selectedAttendee.subscriberBadgeImage && (
                    <img
                      className={styles.subscriberBadgeImage}
                      src={selectedAttendee.subscriberBadgeImage}
                      alt="구독자 배지"
                      title="구독자"
                    />
                  )}
                  {selectedAttendee.nickname}
                </h2>
                <p>채팅 {selectedMessages.length}개</p>
              </div>
              <button type="button" onClick={() => setSelectedUid(null)} aria-label="닉네임 목록으로 돌아가기">×</button>
            </header>
            <ol className={styles.chatMessageList} ref={chatMessagesRef}>
              {selectedMessages.length ? selectedMessages.map((entry, index) => (
                <li key={`${entry.timestamp}-${index}`}>
                  <time>{formatChatTime(entry.timestamp)}</time>
                  <p>{entry.message}</p>
                </li>
              )) : (
                <li className={styles.noMessages}>아직 기록된 채팅이 없어요.</li>
              )}
            </ol>
          </section>
        )}
      </div>

      <section className={styles.roulettePanel} aria-label="참여자 룰렛">
        <div className={styles.rouletteHeader}>
          <div>
            <div className={styles.rouletteTitleRow}>
              <h2>참여자 룰렛</h2>
              <button
                type="button"
                className={styles.rouletteHelpButton}
                aria-label="참여자 룰렛 안내"
                aria-describedby="attendance-roulette-help"
              >
                ?
                <span id="attendance-roulette-help" role="tooltip" className={styles.rouletteHelpTooltip}>
                  <span>당첨자는 추첨에서 제외되지 않은 참여자 중 무작위로 정해져요.</span>
                  <span>닉네임이 지나가는 효과는 결과를 보여주는 시각적 연출이에요.</span>
                </span>
              </button>
            </div>
            <p>{rouletteCandidates.length}명을 대상으로 추첨해요.</p>
          </div>
          {winners.length > 0 && (
            <button type="button" className={styles.clearWinnersButton} onClick={() => {
              setWinners([]);
              setCurrentWinner(null);
            }} disabled={isSpinning}>
              당첨 기록 초기화
            </button>
          )}
        </div>

        <div className={styles.rouletteOptions}>
          <button
            type="button"
            className={subscriberOnly ? styles.rouletteOptionActive : ""}
            aria-pressed={subscriberOnly}
            onClick={() => setSubscriberOnly((value) => !value)}
            disabled={isSpinning}
          >
            <span className={styles.optionCheck}>{subscriberOnly ? "✓" : ""}</span>
            구독자만 추첨
          </button>
          <button
            type="button"
            className={excludeWinners ? styles.rouletteOptionActive : ""}
            aria-pressed={excludeWinners}
            onClick={() => setExcludeWinners((value) => !value)}
            disabled={isSpinning}
          >
            <span className={styles.optionCheck}>{excludeWinners ? "✓" : ""}</span>
            당첨자 제외
          </button>
        </div>

        <div className={`${styles.rouletteResult} ${isSpinning ? styles.rouletteResultSpinning : ""}`} aria-live="polite">
          <span>{isSpinning ? "추첨 중" : currentWinner ? `${winners.length}회 당첨자` : "당첨자를 기다리고 있어요"}</span>
          {isSpinning || currentWinner ? (
            <div
              className={styles.rouletteTickerWindow}
              aria-hidden={isSpinning}
            >
              <div className={styles.rouletteTickerTrack} ref={tickerTrackRef}>
                {tickerNames.map((name, index) => (
                  <strong
                    key={name.id}
                    className={[
                      index === 2 ? styles.rouletteNameCurrent : "",
                      !isSpinning && name.isWinner ? styles.rouletteNameWinner : "",
                    ].filter(Boolean).join(" ")}
                  >
                    {name.nickname}
                  </strong>
                ))}
              </div>
            </div>
          ) : (
            <strong>행운의 주인공은?</strong>
          )}
        </div>

        <button
          type="button"
          className={styles.spinAttendanceButton}
          onClick={spinAttendanceRoulette}
          disabled={isSpinning || rouletteCandidates.length === 0}
        >
          {isSpinning ? "룰렛이 돌아가고 있어요" : "룰렛 돌리기"}
        </button>

        {winners.length > 0 && (
          <div className={styles.winnerHistory}>
            <strong>당첨 기록</strong>
            <ol>
              {winners.map((winner, index) => (
                <li key={`${winner.key}-${index}`}>
                  <span>{winners.length - index}회</span>
                  {winner.subscriberBadgeImage && <img src={winner.subscriberBadgeImage} alt="구독자 배지" />}
                  {winner.nickname}
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

    </div>
  );
}
