"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  const [rollingNames, setRollingNames] = useState([]);
  const [isSpinning, setIsSpinning] = useState(false);
  const spinTimerRef = useRef(null);
  const stopTimerRef = useRef(null);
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
    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current);
  }, []);

  useEffect(() => {
    if (!selectedUid) return;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSelectedUid(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedUid]);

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
    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = null;
    setIsSpinning(false);
    setAttendees([]);
    setMessagesByUid({});
    setSelectedUid(null);
    setWinners([]);
    setCurrentWinner(null);
    setRollingNames([]);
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
    setIsSpinning(true);

    const finishSpin = () => {
      setCurrentWinner(selectedWinner);
      setWinners((current) => [selectedWinner, ...current]);
      setIsSpinning(false);
      spinTimerRef.current = null;
    };

    const frameAt = (centerIndex, tickIndex) =>
      [-2, -1, 0, 1, 2].map((offset, slot) => {
        const personIndex = (centerIndex + offset + wheelOrder.length) % wheelOrder.length;
        const person = wheelOrder[personIndex];
        return {
          id: `${tickIndex}-${slot}`,
          nickname: person.nickname,
          slot,
          isWinner: slot === 2 && tickIndex === totalTicks - 1 && person.key === selectedWinner.key,
        };
      });

    const intervalCount = totalTicks - 1;
    const baseDelay = 35;
    const targetRollDuration = 4600;
    const weights = Array.from({ length: intervalCount }, (_, index) =>
      Math.pow((index + 1) / intervalCount, 2.6),
    );
    const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
    const delays = weights.map(
      (weight) => baseDelay + ((targetRollDuration - baseDelay * weights.length) * weight) / weightTotal,
    );

    let tickIndex = 0;
    const advanceFrame = () => {
      tickIndex += 1;
      setRollingNames(frameAt(tickIndex % wheelOrder.length, tickIndex));

      if (tickIndex >= totalTicks - 1) {
        spinTimerRef.current = window.setTimeout(finishSpin, 720);
        return;
      }

      spinTimerRef.current = window.setTimeout(
        advanceFrame,
        delays[tickIndex - 1],
      );
    };

    setRollingNames(frameAt(0, 0));
    spinTimerRef.current = window.setTimeout(advanceFrame, delays[0]);
  };

  return (
    <div className={styles.attendanceTool}>
      <header className={styles.header}>
        <div>
          <h1>채팅 출석표</h1>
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
        <strong>실시간 출석 기록</strong>
        <span>{attendees.length}명 참여 · {attendees.reduce((sum, person) => sum + person.count, 0)}개 메시지</span>
        <button type="button" onClick={clearRecords} disabled={!attendees.length}>기록 비우기</button>
      </div>

      <div className={styles.records}>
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
      </div>

      <section className={styles.roulettePanel} aria-label="출석자 룰렛">
        <div className={styles.rouletteHeader}>
          <div>
            <h2>출석자 룰렛</h2>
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
              className={styles.rouletteNameTrail}
              aria-hidden={isSpinning}
              key={rollingNames[2]?.id || "roulette-idle"}
            >
              {rollingNames.map((name) => (
                <strong
                  key={name.id}
                  className={
                    !isSpinning && name.isWinner
                      ? styles.rouletteNameWinner
                      : name.slot === 2
                        ? styles.rouletteNameCurrent
                        : name.slot === 0 || name.slot === 4
                          ? styles.rouletteNameNeighborFar
                          : styles.rouletteNameNeighborNear
                  }
                >
                  {name.nickname}
                </strong>
              ))}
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

      {selectedAttendee && (
        <div
          className={styles.chatDialogBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedUid(null);
          }}
        >
          <section className={styles.chatDialog} role="dialog" aria-modal="true" aria-label={`${selectedAttendee.nickname}님의 채팅 기록`}>
            <header className={styles.chatDialogHeader}>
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
              <button type="button" onClick={() => setSelectedUid(null)} aria-label="채팅 기록 닫기">×</button>
            </header>
            {selectedMessages.length ? (
              <ol>
                {selectedMessages.map((entry, index) => (
                  <li key={`${entry.timestamp}-${index}`}>
                    <time>{formatChatTime(entry.timestamp)}</time>
                    <p>{entry.message}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className={styles.emptyState}>아직 기록된 채팅이 없어요.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
