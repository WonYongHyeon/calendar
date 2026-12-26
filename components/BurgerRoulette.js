"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import styles from "./BurgerRoulette.module.css";

const ROW_HEIGHT = 36;
const FINAL_INDEX = 45;
const CENTER_ROW = 3;

function randomIndex(length) {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  return Math.floor(value[0] / 4294967296 * length);
}

function shuffledAfter(people, previous) {
  const result = [...people];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (result.length > 1 && result[0].key === previous?.key) {
    const j = 1 + randomIndex(result.length - 1);
    [result[0], result[j]] = [result[j], result[0]];
  }
  return result;
}

function makeDisplayRows(people, selected) {
  const rows = Array(FINAL_INDEX + 3);
  rows[FINAL_INDEX] = selected;
  let previous = selected;
  let index = FINAL_INDEX - 1;
  while (index >= 0) {
    for (const person of shuffledAfter(people, previous)) {
      if (index < 0) break;
      rows[index--] = person;
      previous = person;
    }
  }
  previous = selected;
  index = FINAL_INDEX + 1;
  while (index < rows.length) {
    for (const person of shuffledAfter(people, previous)) {
      if (index >= rows.length) break;
      rows[index++] = person;
      previous = person;
    }
  }
  return rows;
}

export default function BurgerRoulette({ people, onClose }) {
  const dialogRef = useRef(null);
  const trackRef = useRef(null);
  const drumAudio = useRef(null);
  const fanfareAudio = useRef(null);
  const [draw, setDraw] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => {
      dialog.close();
      drumAudio.current?.pause();
      fanfareAudio.current?.pause();
    };
  }, []);

  useEffect(() => {
    if (!draw || !trackRef.current) return;
    const track = trackRef.current;
    gsap.set(track, { y: 0 });
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tween = gsap.to(track, {
      y: -(FINAL_INDEX - CENTER_ROW) * ROW_HEIGHT,
      duration: reduced ? 0 : 6.3,
      ease: "power4.out",
      onComplete: () => {
        if (drumAudio.current) {
          drumAudio.current.pause();
          drumAudio.current.currentTime = 0;
        }
        if (fanfareAudio.current) {
          fanfareAudio.current.currentTime = 0;
          fanfareAudio.current.play().catch(() => {});
        }
        setWinner(draw.winner);
        setSpinning(false);
      },
    });
    return () => tween.kill();
  }, [draw]);

  function spin() {
    if (spinning || !people.length) return;
    if (!drumAudio.current) {
      drumAudio.current = new Audio("/audio/roulette-drum-roll.mp3");
      fanfareAudio.current = new Audio("/audio/roulette-tada.mp3");
    }
    fanfareAudio.current.pause();
    fanfareAudio.current.currentTime = 0;
    drumAudio.current.currentTime = 0;
    drumAudio.current.play().catch(() => {});
    const selected = people[randomIndex(people.length)];
    const rows = makeDisplayRows(people, selected);
    setWinner(null);
    setSpinning(true);
    setDraw({ rows, winner: selected });
  }

  const rows = draw?.rows || Array.from({ length: people.length ? 7 : 0 }, (_, i) => people[i % people.length]);
  return <dialog ref={dialogRef} className={styles.dialog} aria-labelledby="burger-roulette-title"
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className={styles.content}>
      <div className={styles.header}>
        <h2 id="burger-roulette-title">햄버거 참여자 룰렛</h2>
        <button type="button" className={styles.close} aria-label="룰렛 창 닫기" onClick={onClose}>×</button>
      </div>
      <p>방향 채팅 참여자 {people.length}명</p>
      {people.length ? <div className={styles.ticker}>
        <div className={styles.track} ref={trackRef} aria-hidden="true">
          {rows.map((person, index) => <div key={index} className={styles.name}>{person.nickname}</div>)}
        </div>
        <div className={styles.marker} aria-hidden="true" />
      </div> : <p>이번 게임에 방향 채팅 참여자가 없어요.</p>}
      <p className={styles.result} role="status" aria-live="polite">
        {spinning ? "추첨 중..." : winner ? "당첨 · " + winner.nickname : ""}
      </p>
      <button type="button" className={styles.spin} disabled={spinning || !people.length} onClick={spin}>
        {spinning ? "룰렛이 돌아가고 있어요" : winner ? "다시 돌리기" : "룰렛 돌리기"}
      </button>
      <small className={styles.credit}>
        <a href="https://pixabay.com/sound-effects/musical-drum-roll-please-6386/" target="_blank" rel="noopener noreferrer">Drum Roll, Please! — HoBoTrails / Pixabay</a>
        {" · "}<a href="https://pixabay.com/fr/sound-effects/films-et-effets-sp%C3%A9ciaux-tada-fanfare-356032/" target="_blank" rel="noopener noreferrer">Tada Fanfare — KoiRoylers / Pixabay</a>
      </small>
    </div>
  </dialog>;
}
