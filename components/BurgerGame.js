"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useChzzkChat } from "../src/app/hooks/useChzzkChat";
import { DEFAULT_CHZZK_CHANNEL_ID } from "../src/lib/chzzk";
import { BurgerDefs, Ingredient, INGREDIENTS, supportHalfWidth } from "./BurgerArt";
import { beginCollapse, advanceCollapse, collapseSnapshot } from "./BurgerCollapse";
import BurgerRoulette from "./BurgerRoulette";
import styles from "./BurgerGame.module.css";

const PLATE_Y = 486;
const START_Y = 94;
const FALL_DURATION = 10;
const RECIPE = INGREDIENTS;
const DEFAULT_MAX_FALLS = 4;
const FAILURE_SOURCES = ["/audio/글렀구만.mp3", "/audio/우우 루저.mp3", "/audio/죽었어.mp3"];
const STATUS = { IDLE: "연결 대기", CONNECTING: "연결 중", CONNECTED: "채팅 연결됨", ERROR: "연결 오류" };
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

function freshGame(maxFalls = DEFAULT_MAX_FALLS) {
  return { phase: "ready", maxFalls, stack: [], active: null, nextIngredientIndex: 0, collapse: null, stability: null, lastCommand: "", message: "" };
}

function spawn(index, previous = null) {
  const ingredient = RECIPE[index];
  const half = ingredient.width / 2;
  const x = !previous ? 220 + Math.random() * 200
    : ingredient.kind === "sauce" ? previous.x
      : previous.x + (Math.random() * 2 - 1) * 55;
  return { kind: ingredient.kind, x: clamp(x, half + 8, 632 - half), bottom: START_Y };
}

function ingredientFor(kind) {
  return INGREDIENTS.find((item) => item.kind === kind);
}

function spawnNext(current) {
  const index = current.nextIngredientIndex;
  if (index >= RECIPE.length) return;
  current.active = spawn(index, current.stack[current.stack.length - 1]);
  current.nextIngredientIndex = index + 1;
}

function advanceAfterAttempt(current, afterCollapse = false) {
  const remaining = RECIPE.length - current.nextIngredientIndex;
  if (current.stack.length + remaining < RECIPE.length - current.maxFalls) {
    current.phase = "failed";
    current.message = "저런... 실패!";
    return;
  }
  if (remaining === 0) {
    current.phase = "complete";
    current.message = "햄버거 완성!";
    return;
  }
  current.phase = "running";
  current.message = afterCollapse ? "다음 재료부터 이어서 쌓아주세요!" : "";
  spawnNext(current);
}

function resumeAfterCollapse(current, splitIndex) {
  current.stack = current.stack.slice(0, splitIndex);
  current.collapse = null;
  current.stability = current.stack.length ? evaluateStability(current.stack) : null;
  advanceAfterAttempt(current, true);
}

const MIN_OVERLAP_RATIO = 0.30;

function evaluateStability(stack) {
  let weakest = null;
  let maxRisk = -1;
  let mass = 0;
  let moment = 0;
  for (let i = stack.length - 1; i >= 0; i--) {
    const piece = stack[i];
    const below = stack[i - 1];
    const supportX = below ? below.x : 320;
    const supportHalf = below ? supportHalfWidth(ingredientFor(below.kind)) : 145;
    const ingredient = ingredientFor(piece.kind);
    const pieceHalf = supportHalfWidth(ingredient);
    const left = Math.max(supportX - supportHalf, piece.x - pieceHalf);
    const right = Math.min(supportX + supportHalf, piece.x + pieceHalf);
    const overlap = Math.max(0, Math.min(supportX + supportHalf, piece.x + ingredient.width / 2)
      - Math.max(supportX - supportHalf, piece.x - ingredient.width / 2));
    const overlapRatio = overlap / Math.min(supportHalf * 2, ingredient.width);
    const weight = ingredient.mass;
    mass += weight;
    moment += weight * piece.x;
    const center = moment / mass;
    if (overlapRatio < MIN_OVERLAP_RATIO || left >= right) {
      return { failed: true, direction: piece.x < supportX ? -1 : 1, splitIndex: i };
    }
    if (center < left || center > right) {
      return { failed: true, direction: center < left ? -1 : 1, splitIndex: i };
    }
    const midpoint = (left + right) / 2;
    const risk = Math.abs(center - midpoint) / ((right - left) / 2);
    if (risk > maxRisk) {
      maxRisk = risk;
      weakest = {
        splitIndex: i,
        pivotX: center < midpoint ? left : right,
        pivotY: piece.bottom,
        amplitude: clamp((risk - 0.55) / 0.45, 0, 1) * 3,
      };
    }
  }
  return { failed: false, ...weakest };
}

function LooseIngredient({ piece, id }) {
  return <g transform={"translate(" + piece.x + " " + piece.y + ") rotate(" + piece.angle + ")"}>
    <Ingredient kind={piece.kind} x={0} bottom={0} id={id} />
  </g>;
}

function Kitchen({ game }) {
  const id = "burger" + useId().replace(/:/g, "");
  return <svg className={styles.scene} viewBox="0 0 640 550" role="img" aria-label="재료를 접시 위에 쌓는 햄버거 게임 화면">
    <BurgerDefs id={id} />
    <defs>
      <linearGradient id={id + "wall"} x2="0" y2="1">
        <stop stopColor="#fff1cf" /><stop offset="1" stopColor="#f5d7a6" />
      </linearGradient>
      <pattern id={id + "tile"} width="64" height="42" patternUnits="userSpaceOnUse">
        <path d="M0 0 H64 V42 H0Z M32 0 V21 M0 21 H64" fill="none" stroke="#c99563" strokeWidth="1" opacity=".28" />
      </pattern>
      <pattern id={id + "check"} width="40" height="40" patternUnits="userSpaceOnUse">
        <rect width="40" height="40" fill="#e9a675" />
        <path d="M0 0 H20 V40 H0Z M20 0 H40 V20 H20Z" fill="#f4c492" opacity=".65" />
      </pattern>
      <linearGradient id={id + "plate"} x2="0" y2="1">
        <stop stopColor="#fffdf1" /><stop offset="1" stopColor="#c9b9a1" />
      </linearGradient>
    </defs>
    <rect width="640" height="550" fill={"url(#" + id + "wall)"} />
    <rect width="640" height="452" fill={"url(#" + id + "tile)"} />
    <path d="M0 450 H640 V550 H0Z" fill={"url(#" + id + "check)"} />
    <path d="M0 450 H640" stroke="#bb8056" strokeWidth="4" />
    <path d="M320 106 V445" stroke="#ab794e" strokeDasharray="5 8" strokeWidth="2" opacity=".38" />
    <ellipse cx="320" cy="515" rx="161" ry="12" fill="#925f42" opacity=".28" />
    <path d="M169 486 Q176 513 320 514 Q464 513 471 486Z" fill={"url(#" + id + "plate)"} stroke="#b8a58d" strokeWidth="2" />
    <ellipse cx="320" cy="485" rx="151" ry="15" fill="#fff9e9" stroke="#b8a58d" strokeWidth="2" />
    <ellipse cx="320" cy="485" rx="124" ry="9" fill="#eee0c9" stroke="#d8c5a8" />
    {game.collapse
      ? <>
          {game.stack.slice(0, game.collapse.splitIndex).map((piece, index) => <Ingredient key={index} {...piece} id={id} />)}
          {game.collapse.loose
            ? game.collapse.loose.map((piece, index) => <LooseIngredient key={index} piece={piece} id={id} />)
            : <g transform={"rotate(" + game.collapse.tilt + " " + game.collapse.pivotX + " " + game.collapse.pivotY + ")"}>
                {game.stack.slice(game.collapse.splitIndex).map((piece, index) => <Ingredient key={index} {...piece} id={id} />)}
              </g>}
        </>
      : game.stability && game.stability.amplitude > 0
        ? <>
            {game.stack.slice(0, game.stability.splitIndex).map((piece, index) => <Ingredient key={index} {...piece} id={id} />)}
            <g className={styles.wobble} data-paused={game.phase !== "running"} style={{
              "--wobble-angle": game.stability.amplitude + "deg",
              transformOrigin: game.stability.pivotX + "px " + game.stability.pivotY + "px",
            }}>
              {game.stack.slice(game.stability.splitIndex).map((piece, index) => <Ingredient key={index} {...piece} id={id} />)}
            </g>
          </>
        : game.stack.map((piece, index) => <Ingredient key={index} {...piece} id={id} />)}
    {game.collapse?.falling && <LooseIngredient piece={game.collapse.falling} id={id} />}
    {game.active && <Ingredient {...game.active} id={id} />}
    {game.phase === "ready" && <g opacity=".9"><Ingredient kind="top" x={320} bottom={112} id={id} /></g>}
  </svg>;
}

export default function BurgerGame() {
  const gameRef = useRef(freshGame());
  const [game, setGame] = useState(gameRef.current);
  const [inputChannel, setInputChannel] = useState("");
  const [channelId, setChannelId] = useState("");
  const [chatLog, setChatLog] = useState([]);
  const [rouletteOpen, setRouletteOpen] = useState(false);
  const [roulettePeople, setRoulettePeople] = useState([]);
  const [maxFalls, setMaxFalls] = useState(DEFAULT_MAX_FALLS);
  const participants = useRef(new Map());
  const failureAudio = useRef(null);
  const failureClips = useRef([]);
  const failureQueue = useRef([]);
  const lastFailure = useRef(null);
  const successAudio = useRef(null);
  const gameMusic = useRef(null);
  const chatSequence = useRef(0);
  const chatListRef = useRef(null);
  const followChat = useRef(true);
  const publish = useCallback(() => {
    const current = gameRef.current;
    setGame({
      ...current,
      stack: [...current.stack],
      active: current.active ? { ...current.active } : null,
      collapse: collapseSnapshot(current.collapse),
    });
  }, []);

  const move = useCallback((direction, fromChat = false) => {
    const current = gameRef.current;
    if (current.phase !== "running" || !current.active) return;
    const half = ingredientFor(current.active.kind).width / 2;
    current.active.x = clamp(current.active.x + direction * 26, half + 8, 632 - half);
    if (fromChat) current.lastCommand = direction < 0 ? "왼쪽" : "오른쪽";
    publish();
  }, [publish]);

  const handleChat = useCallback(({ uid, nickname, message }) => {
    const now = new Date();
    const match = /^!?\s*(왼쪽|왼|오른쪽|오)$/.exec(message.trim());
    const applied = Boolean(match && gameRef.current.phase === "running" && gameRef.current.active);
    const entry = {
      id: ++chatSequence.current,
      nickname,
      message,
      applied,
      time: [now.getHours(), now.getMinutes(), now.getSeconds()].map((part) => String(part).padStart(2, "0")).join(":"),
    };
    setChatLog((previous) => [...previous.slice(-99), entry]);
    if (applied) {
      const key = uid || "nickname:" + nickname;
      participants.current.set(key, { key, nickname });
      move(match[1] === "왼쪽" || match[1] === "왼" ? -1 : 1, true);
    }
  }, [move]);
  const { status, errorMsg } = useChzzkChat(channelId, handleChat, { processRoulette: false });

  useEffect(() => {
    const list = chatListRef.current;
    if (list && followChat.current) list.scrollTop = list.scrollHeight;
  }, [chatLog]);

  useEffect(() => () => {
    failureAudio.current?.pause();
    failureAudio.current = null;
    failureClips.current.forEach((audio) => audio.pause());
    failureClips.current = [];
    successAudio.current?.pause();
    successAudio.current = null;
    gameMusic.current?.pause();
    gameMusic.current = null;
  }, []);

  useEffect(() => {
    const audio = gameMusic.current;
    if (!audio) return;
    if (game.phase === "running" || game.phase === "collapsing") {
      audio.play().catch(() => {});
    } else {
      audio.pause();
      if (game.phase !== "paused") audio.currentTime = 0;
    }
  }, [game.phase]);

  useEffect(() => {
    if (game.message !== "저런... 실패!") return;
    if (!failureQueue.current.length) {
      const order = FAILURE_SOURCES.map((_, index) => index);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      if (order[0] === lastFailure.current) {
        [order[0], order[1]] = [order[1], order[0]];
      }
      failureQueue.current = order;
    }
    const index = failureQueue.current.shift();
    lastFailure.current = index;
    failureAudio.current?.pause();
    const audio = failureClips.current[index];
    if (!audio) return;
    failureAudio.current = audio;
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }, [game.message]);

  useEffect(() => {
    if (game.phase !== "complete" || !successAudio.current) return;
    successAudio.current.currentTime = 0;
    successAudio.current.play().catch(() => {});
  }, [game.phase]);

  useEffect(() => {
    if (game.phase !== "running" && game.phase !== "collapsing") return;
    let frame;
    let last;
    const tick = (now) => {
      const current = gameRef.current;
      const dt = last == null ? 0 : Math.min((now - last) / 1000, 0.05);
      last = now;
      if (current.phase === "collapsing") {
        advanceCollapse(current.collapse, current.stack, dt);
        if (current.collapse.elapsed >= 2.6) {
          resumeAfterCollapse(current, current.collapse.splitIndex);
          if (current.phase === "complete") {
            setRoulettePeople([...participants.current.values()]);
            setRouletteOpen(true);
          }
        }
        publish();
        if (current.phase === "collapsing" || current.phase === "running") frame = requestAnimationFrame(tick);
        return;
      }
      if (current.phase !== "running" || !current.active) return;
      const previous = current.stack[current.stack.length - 1];
      const target = previous ? previous.bottom - ingredientFor(previous.kind).height + 3 : PLATE_Y;
      current.active.bottom += ((target - START_Y) / FALL_DURATION) * dt;
      if (current.active.bottom >= target) {
        current.active.bottom = target;
        const nextStack = [...current.stack, { ...current.active }];
        const stability = evaluateStability(nextStack);
        current.stack = nextStack;
        current.active = null;
        current.message = "";
        current.stability = stability.failed ? null : stability;
        if (stability.failed) {
          if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            resumeAfterCollapse(current, stability.splitIndex);
          } else {
            current.collapse = beginCollapse(current.stack, null, stability.direction, stability.splitIndex);
            current.phase = "collapsing";
            const remaining = RECIPE.length - current.nextIngredientIndex;
            if (stability.splitIndex + remaining < RECIPE.length - current.maxFalls) {
              current.message = "저런... 실패!";
            }
          }
        } else {
          advanceAfterAttempt(current);
        }
        if (current.phase === "complete") {
          setRoulettePeople([...participants.current.values()]);
          setRouletteOpen(true);
        }
      }
      publish();
      if (current.phase === "running" || current.phase === "collapsing") frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [game.phase, publish]);

  useEffect(() => {
    function onKey(event) {
      if (event.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(event.target.tagName)) return;
      if (gameRef.current.phase !== "running") return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        move(event.key === "ArrowLeft" ? -1 : 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move]);

  function start() {
    if (!successAudio.current) {
      successAudio.current = new Audio("/audio/cute-level-up-2.mp3");
      successAudio.current.preload = "auto";
    }
    successAudio.current.pause();
    successAudio.current.currentTime = 0;
    if (!gameMusic.current) {
      gameMusic.current = new Audio("/audio/cooking.mp3");
      gameMusic.current.loop = true;
      gameMusic.current.volume = 0.3;
    }
    gameMusic.current.currentTime = 0;
    gameMusic.current.play().catch(() => {});
    if (!failureClips.current.length) {
      failureClips.current = FAILURE_SOURCES.map((src) => {
        const audio = new Audio(src);
        audio.preload = "auto";
        return audio;
      });
    }
    if (failureAudio.current) {
      failureAudio.current.pause();
      failureAudio.current.currentTime = 0;
    }
    participants.current.clear();
    setRoulettePeople([]);
    setRouletteOpen(false);
    gameRef.current = { ...freshGame(maxFalls), phase: "running" };
    spawnNext(gameRef.current);
    publish();
  }

  function togglePause() {
    const current = gameRef.current;
    if (current.phase !== "running" && current.phase !== "paused") return;
    current.phase = current.phase === "running" ? "paused" : "running";
    publish();
  }

  function reset() {
    if (successAudio.current) {
      successAudio.current.pause();
      successAudio.current.currentTime = 0;
    }
    if (gameMusic.current) {
      gameMusic.current.pause();
      gameMusic.current.currentTime = 0;
    }
    if (failureAudio.current) {
      failureAudio.current.pause();
      failureAudio.current.currentTime = 0;
    }
    participants.current.clear();
    setRoulettePeople([]);
    setRouletteOpen(false);
    gameRef.current = freshGame(maxFalls);
    publish();
  }

  function connect(event) {
    event.preventDefault();
    if (channelId) setChannelId("");
    else {
      setChatLog([]);
      followChat.current = true;
      setChannelId(inputChannel.trim() || DEFAULT_CHZZK_CHANNEL_ID);
    }
  }

  const running = game.phase === "running";
  const paused = game.phase === "paused";
  const collapsing = game.phase === "collapsing";
  const stackedCount = game.collapse ? game.collapse.splitIndex : game.stack.length;
  return <div className={styles.tool}>
    <h1>햄버거 쌓기</h1>
    <div className={styles.layout}>
      <div className={styles.board}><Kitchen game={game} /></div>
      <div className={styles.controls}>
      <form className={styles.panel} onSubmit={connect}>
        <label htmlFor="burger-channel">치지직 채널 ID</label>
        <div className={styles.row}>
          <input id="burger-channel" value={inputChannel} onChange={(e) => setInputChannel(e.target.value)}
            placeholder="미입력 시 해블린 채널에 자동 연결됩니다." disabled={!!channelId} />
          <button type="submit">{channelId ? "연결 해제" : "연결"}</button>
        </div>
        <span role="status">{STATUS[status]}</span>
        {errorMsg && <span role="alert">{errorMsg}</span>}
      </form>
      <section className={styles.panel}>
        <h2>게임 조작</h2>
        <p className={styles.instructions}>채팅에 <strong>왼쪽</strong> 또는 <strong>오른쪽</strong>을 입력해 떨어지는 재료를 움직여요. 재료를 순서대로 쌓아주세요. 무게중심이 안맞으면 햄버거가 쓰려져요!</p>
        <div className={styles.row}>
          {running || paused ? <button type="button" onClick={togglePause}>{paused ? "계속하기" : "일시 정지"}</button>
            : <button type="button" disabled={collapsing} onClick={start}>{collapsing ? "쓰러지는 중..." : game.phase === "ready" ? "게임 시작" : "다시 시작"}</button>}
          <button type="button" className={styles.secondary} onClick={reset}>초기화</button>
          <label className={styles.limitSelect}>쓰러짐 허용
            <select value={maxFalls} disabled={running || paused || collapsing} onChange={(event) => setMaxFalls(Number(event.target.value))}>
              {Array.from({ length: RECIPE.length }, (_, i) => i).map((count) => <option key={count} value={count}>최대 {count}개</option>)}
            </select>
          </label>
          <button type="button" aria-label="왼쪽으로 이동" disabled={!running} onClick={() => move(-1)}>←</button>
          <button type="button" aria-label="오른쪽으로 이동" disabled={!running} onClick={() => move(1)}>→</button>
        </div>
        {game.phase === "complete" && <button type="button" onClick={() => setRouletteOpen(true)}>참여자 룰렛 열기</button>}
        <p role="status" className={styles.message}>
          {game.message || (collapsing ? "햄버거가 쓰러지고 있어요!" : paused ? "일시 정지 중" : running ? "재료를 접시 위에 맞춰 주세요." : "게임 시작을 눌러 주세요.")}
        </p>
        <p>쌓은 재료 {stackedCount}개 · 성공 기준 {RECIPE.length - (game.phase === "ready" ? maxFalls : game.maxFalls)}개 이상</p>
        <div className={styles.gameDetails}>
          <p>현재 재료 · {game.active ? ingredientFor(game.active.kind).name : "—"}</p>
          <p>최근 채팅 · {game.lastCommand || "—"}</p>
        </div>
        <ol className={styles.ingredients}>
          {RECIPE.map((item) => <li key={item.kind} data-stacked={game.stack.slice(0, stackedCount).some((piece) => piece.kind === item.kind)}>
            {item.name}{game.stack.slice(0, stackedCount).some((piece) => piece.kind === item.kind) ? " ✓" : ""}
          </li>)}
        </ol>
      </section>
      <section className={styles.chatPanel} aria-label="현재 채팅 내역">
        <h2>현재 채팅 내역</h2>
        <div className={styles.chatList} ref={chatListRef} onScroll={(event) => {
          const list = event.currentTarget;
          followChat.current = list.scrollHeight - list.scrollTop - list.clientHeight < 32;
        }}>
          {chatLog.length ? <ol>
            {chatLog.map((entry) => <li key={entry.id}>
              <time>{entry.time}</time> <strong>{entry.nickname}</strong> <span>{entry.message}</span>
              {entry.applied && <span className={styles.chatCheck} aria-label="게임에 반영됨"> ✓</span>}
            </li>)}
          </ol> : <p>{status === "CONNECTED" ? "아직 들어온 채팅이 없어요." : "채널을 연결하면 채팅이 표시돼요."}</p>}
        </div>
      </section>
      </div>
    </div>
    <small className={styles.musicCredit}>
      Music: <a href="https://pixabay.com/music/happy-childrens-tunes-cooking-301820/" target="_blank" rel="noopener noreferrer">Cooking — LP-Studio-music / Pixabay</a>
      {" · "}<a href="https://pixabay.com/sound-effects/film-special-effects-cute-level-up-2-189851/" target="_blank" rel="noopener noreferrer">Cute Level Up 2 — floraphonic / Pixabay</a>
    </small>
    {rouletteOpen && <BurgerRoulette people={roulettePeople} onClose={() => setRouletteOpen(false)} />}
  </div>;
}
