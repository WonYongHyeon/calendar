"use client";

import { useState } from "react";
import { useRouletteStore } from "../src/app/store/useRouletteStore";
import { DEFAULT_CHZZK_CHANNEL_ID } from "../src/lib/chzzk";
import styles from "./Roulette.module.css";

const STATUS_LABEL = {
  IDLE: "대기 중",
  CONNECTING: "연결 중...",
  CONNECTED: "채팅 연결됨",
  ERROR: "연결 오류",
};

export default function RouletteControls({
  channelId,
  onChangeChannelId,
  connectionStatus,
  errorMsg,
}) {
  const [inputChannel, setInputChannel] = useState(
    channelId === DEFAULT_CHZZK_CHANNEL_ID ? "" : channelId || "",
  );
  const [manualLabel, setManualLabel] = useState("");
  const [expandedItemIds, setExpandedItemIds] = useState(() => new Set());

  const items = useRouletteStore((s) => s.items);
  const sourceMode = useRouletteStore((s) => s.sourceMode);
  const isCollecting = useRouletteStore((s) => s.isCollecting);
  const isSpinning = useRouletteStore((s) => s.isSpinning);
  const settings = useRouletteStore((s) => s.settings);

  const setSettings = useRouletteStore((s) => s.setSettings);
  const setSourceMode = useRouletteStore((s) => s.setSourceMode);
  const toggleCollecting = useRouletteStore((s) => s.toggleCollecting);
  const addManualItem = useRouletteStore((s) => s.addManualItem);
  const adjustItemCount = useRouletteStore((s) => s.adjustItemCount);
  const removeItem = useRouletteStore((s) => s.removeItem);
  const resetVotes = useRouletteStore((s) => s.resetVotes);

  const totalVotes = items.reduce((sum, item) => sum + item.count, 0);

  const toggleExpandItem = (id) => {
    setExpandedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleConnectSubmit = (e) => {
    e.preventDefault();
    const nextChannelId = inputChannel.trim() || DEFAULT_CHZZK_CHANNEL_ID;
    setInputChannel(
      nextChannelId === DEFAULT_CHZZK_CHANNEL_ID ? "" : nextChannelId,
    );
    onChangeChannelId(nextChannelId);
  };

  const handleManualAdd = (e) => {
    e.preventDefault();
    if (!manualLabel.trim()) return;
    addManualItem(manualLabel, 1);
    setManualLabel("");
  };

  return (
    <div className={styles.panel}>
      {/* 1. 치지직 채널 연결 */}
      <form onSubmit={handleConnectSubmit} className={styles.channelForm}>
        <label className={styles.label} htmlFor="chzzk-channel-input">
          치지직 채널 ID
        </label>
        <div className={styles.row}>
          <input
            id="chzzk-channel-input"
            type="text"
            value={inputChannel}
            onChange={(e) => setInputChannel(e.target.value)}
            placeholder="미입력 시 해블린 채널에 자동 연결됩니다."
            className={styles.input}
          />
          <button type="submit" className={styles.primaryBtn}>
            연결
          </button>
        </div>
        <div className={styles.statusRow}>
          <span
            className={`${styles.badge} ${
              styles[`status_${connectionStatus}`] || ""
            }`}
          >
            {STATUS_LABEL[connectionStatus] || connectionStatus}
          </span>
          {errorMsg && <span className={styles.errorText}>{errorMsg}</span>}
        </div>
      </form>

      {/* 2. 투표 규칙 설정 */}
      <div className={styles.optionsBox}>
        <div className={styles.row}>
          <label className={styles.smallLabel}>
            명령어
            <input
              type="text"
              value={settings.commandPrefix}
              onChange={(e) => setSettings({ commandPrefix: e.target.value })}
              className={styles.miniInput}
            />
          </label>

          <button
            type="button"
            aria-pressed={settings.allowDuplicateUser}
            onClick={() =>
              setSettings({ allowDuplicateUser: !settings.allowDuplicateUser })
            }
            className={`${styles.secondaryBtn} ${
              settings.allowDuplicateUser ? styles.duplicateVoteOn : styles.duplicateVoteOff
            }`}
          >
            {settings.allowDuplicateUser ? "중복 투표: ON" : "중복 투표: OFF"}
          </button>
        </div>

        <div className={styles.sourceModeBlock}>
          <span className={styles.label}>룰렛 항목 추가 방식</span>
          <div
            className={styles.sourceModeSwitch}
            role="tablist"
            aria-label="룰렛 항목 추가 방식"
          >
            <span
              className={`${styles.sourceModeIndicator} ${
                sourceMode === "cheese" ? styles.sourceModeIndicatorCheese : ""
              }`}
              aria-hidden="true"
            />
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === "chat"}
              onClick={() => setSourceMode("chat")}
              className={`${styles.sourceModeOption} ${
                sourceMode === "chat" ? styles.sourceModeOptionActive : ""
              }`}
            >
              채팅 전용
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === "cheese"}
              onClick={() => setSourceMode("cheese")}
              className={`${styles.sourceModeOption} ${
                sourceMode === "cheese" ? styles.sourceModeOptionActive : ""
              }`}
            >
              치즈 전용
            </button>
          </div>
          <p className={styles.sourceModeHint}>
            {sourceMode === "chat"
              ? `${settings.commandPrefix} 항목으로 채팅 투표를 모아요.`
              : `치즈 후원 메시지에 ${settings.commandPrefix} 항목을 입력하면 투표로 모아요. 익명 후원은 제외돼요.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => toggleCollecting(true)}
          disabled={connectionStatus !== "CONNECTED" || isCollecting}
          className={styles.startVoteBtn}
        >
          {isCollecting ? "투표 수집 중" : "투표 시작"}
        </button>

        <div className={styles.row}>
          <button
            type="button"
            onClick={() => toggleCollecting(false)}
            disabled={!isCollecting}
            className={styles.secondaryBtn}
          >
            투표 수집 일시정지
          </button>
          <button
            type="button"
            onClick={resetVotes}
            disabled={isSpinning}
            className={styles.dangerBtn}
          >
            전체 초기화
          </button>
        </div>
        {connectionStatus !== "CONNECTED" && (
          <p className={styles.sourceModeHint}>
            치지직 채널에 연결하면 투표를 시작할 수 있어요.
          </p>
        )}
      </div>

      {/* 3. 항목 수동 추가 */}
      <form onSubmit={handleManualAdd} className={styles.row}>
        <input
          type="text"
          value={manualLabel}
          onChange={(e) => setManualLabel(e.target.value)}
          placeholder="항목 직접 추가 (예: 치킨)"
          className={styles.input}
        />
        <button type="submit" className={styles.secondaryBtn}>
          추가
        </button>
      </form>

      {/* 4. 집계된 항목 목록 */}
      <div className={styles.listHeader}>
        <span>집계 항목 ({items.length}개)</span>
        <span>총 {totalVotes}표</span>
      </div>

      <ul
        key={sourceMode}
        className={`${styles.itemList} ${
          sourceMode === "chat" ? styles.itemsEnterFromLeft : styles.itemsEnterFromRight
        }`}
      >
        {items.length === 0 ? (
          <li className={styles.emptyItem}>
            {sourceMode === "chat" ? (
              <>
                채팅에 <strong>{settings.commandPrefix} 치킨</strong>처럼 입력하면
                항목이 쌓여요.
              </>
            ) : (
              <>
                치즈 후원 메시지에 <strong>{settings.commandPrefix} 치킨</strong>처럼
                입력하면 항목이 쌓여요. 익명 후원은 제외돼요.
              </>
            )}
          </li>
        ) : (
          items.map((item) => {
            const pct =
              totalVotes > 0 ? Math.round((item.count / totalVotes) * 100) : 0;
            const details = item.votersDetail || [];
            const isExpanded = expandedItemIds.has(item.id);
            const voterSummary = details
              .map((v) =>
                v.count > 1 ? `${v.nickname}(${v.count}표)` : v.nickname,
              )
              .join(", ");

            return (
              <li key={item.id} className={styles.itemRow}>
                <div className={styles.itemInfo}>
                  <span className={styles.itemLabel}>{item.label}</span>
                  <span className={styles.itemMeta}>
                    {item.count}표 ({pct}%)
                  </span>

                  {details.length > 0 && (
                    <div style={{ marginTop: "4px" }}>
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => toggleExpandItem(item.id)}
                        className={styles.secondaryBtn}
                        style={{
                          padding: "2px 8px",
                          fontSize: "12px",
                        }}
                      >
                        {isExpanded
                          ? `투표자 접기 (${details.length}명)`
                          : `투표자 보기 (${details.length}명) ▾`}
                      </button>

                      {isExpanded && (
                        <div
                          className={styles.itemMeta}
                          style={{
                            marginTop: "6px",
                            fontSize: "12px",
                            lineHeight: 1.45,
                            wordBreak: "break-word",
                          }}
                        >
                          {voterSummary}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className={styles.itemActions}>
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={() => adjustItemCount(item.id, -1)}
                    className={styles.iconBtn}
                  >
                    -
                  </button>
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={() => adjustItemCount(item.id, 1)}
                    className={styles.iconBtn}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={() => removeItem(item.id)}
                    className={styles.iconBtn}
                  >
                    ×
                  </button>
                </div>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
