"use client";

import { useCallback, useRef, useState } from "react";
import { useChzzkChat } from "../src/app/hooks/useChzzkChat";
import { DEFAULT_CHZZK_CHANNEL_ID } from "../src/lib/chzzk";
import styles from "./NumericVoteTool.module.css";

const STATUS_LABEL = {
  IDLE: "대기 중",
  CONNECTING: "연결 중...",
  CONNECTED: "채팅 연결됨",
  ERROR: "연결 오류",
};

export default function NumericVoteTool() {
  const [inputChannel, setInputChannel] = useState("");
  const [channelId, setChannelId] = useState("");
  const [options, setOptions] = useState(["", "", ""]);
  const [votes, setVotes] = useState({});
  const [isVoting, setIsVoting] = useState(false);
  const votingRef = useRef(false);
  const optionCountRef = useRef(0);

  const handleChat = useCallback(({ uid, nickname, message }) => {
    if (!votingRef.current) return;
    const match = /^!투표\s*([1-9]\d*)$/.exec(message.trim());
    if (!match) return;
    const number = Number(match[1]);
    if (number > optionCountRef.current) return;
    const voter = uid || `nickname:${nickname}`;
    setVotes((current) => current[voter] === number ? current : { ...current, [voter]: number });
  }, []);

  const { status, errorMsg } = useChzzkChat(channelId, handleChat, { processRoulette: false });
  const counts = options.map((_, index) =>
    Object.values(votes).filter((number) => number === index + 1).length,
  );
  const total = Object.keys(votes).length;
  const validOptions = options.every((option) => option.trim());

  function connect(event) {
    event.preventDefault();
    votingRef.current = false;
    setIsVoting(false);
    setChannelId(inputChannel.trim() || DEFAULT_CHZZK_CHANNEL_ID);
  }

  function startVoting() {
    if (status !== "CONNECTED" || !validOptions) return;
    optionCountRef.current = options.length;
    setVotes({});
    votingRef.current = true;
    setIsVoting(true);
  }

  function stopVoting() {
    votingRef.current = false;
    setIsVoting(false);
  }

  function updateOption(index, value) {
    setOptions((current) => current.map((option, i) => i === index ? value : option));
    setVotes({});
  }

  return (
    <div className={styles.tool}>
      <h1>번호 투표</h1>
      <p>번호별 항목을 입력하고 채팅으로 투표를 받아요.</p>
      <form onSubmit={connect} className={styles.panel}>
        <label htmlFor="numeric-vote-channel">치지직 채널 ID</label>
        <div className={styles.row}>
          <input
            id="numeric-vote-channel"
            value={inputChannel}
            onChange={(event) => setInputChannel(event.target.value)}
            placeholder="미입력 시 해블린 채널에 자동 연결됩니다."
            disabled={isVoting}
          />
          <button type="submit" disabled={isVoting}>연결</button>
        </div>
        <span role="status" className={styles.status}>{STATUS_LABEL[status] || status}</span>
        {errorMsg && <span role="alert">{errorMsg}</span>}
      </form>
      <section className={styles.panel}>
        <h2>투표 항목</h2>
        <div className={styles.options}>
          {options.map((option, index) => (
            <label key={index} className={styles.row}>
              <strong>{index + 1}번</strong>
              <input
                value={option}
                onChange={(event) => updateOption(index, event.target.value)}
                placeholder="항목 입력"
                disabled={isVoting}
              />
            </label>
          ))}
        </div>
        <div className={styles.row}>
          <button type="button" className={styles.secondary} disabled={isVoting} onClick={() => { setOptions((current) => [...current, ""]); setVotes({}); }}>
            + 항목 추가
          </button>
          {options.length > 2 && (
            <button type="button" className={styles.secondary} disabled={isVoting} onClick={() => { setOptions((current) => current.slice(0, -1)); setVotes({}); }}>
              마지막 항목 삭제
            </button>
          )}
        </div>
        <p>채팅에 <strong>!투표 1</strong> 또는 <strong>!투표1</strong>처럼 입력하면 해당 번호에 투표돼요.</p>
        {isVoting ? (
          <button type="button" onClick={stopVoting}>투표 종료</button>
        ) : (
          <button type="button" onClick={startVoting} disabled={status !== "CONNECTED" || !validOptions}>
            투표 시작
          </button>
        )}
      </section>
      {(isVoting || total > 0) && (
        <section className={styles.panel} aria-live="polite">
          <h2>{isVoting ? "투표 현황" : "투표 결과"}</h2>
          <p>총 {total}표</p>
          {options.map((option, index) => (
            <div className={styles.result} key={index}>
              <div className={styles.row}>
                <strong>{index + 1}번 · {option}</strong>
                <span>{counts[index]}표</span>
              </div>
              <div className={styles.track}><div style={{ width: `${total ? counts[index] / total * 100 : 0}%` }} /></div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
