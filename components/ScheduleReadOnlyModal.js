import styles from "./Calendar.module.css";
import { BREAK_DAY_IMAGES } from "./images";

const EVENT_COLORS = {
  morning: "var(--color-event-morning)",
  evening: "var(--color-event-evening)",
  type1: "var(--color-event-morning)",
  type2: "var(--color-event-evening)",
  type3: "var(--color-event-special)",
  type4: "var(--color-event-other)",
  personal: "var(--color-event-personal)",
};

export default function ScheduleReadOnlyModal({
  dateStr,
  data,
  onClose,
  canEdit = false,
  onRegister,
}) {
  const [year, month, day] = dateStr.split("-").map(Number);

  const events = data?.events || [];
  const memo = data?.memo || "";
  const isBreakDay = data?.isBreakDay || false;

  const broadcastTimes = Array.isArray(data?.broadcastTimes)
    ? data.broadcastTimes
    : [];

  const breakDayImage = BREAK_DAY_IMAGES.find(
    (image) => image.id === data?.breakDayImageId,
  );

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div
        className={`${styles.modalContent} ${styles.readOnlyModal}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 날짜 */}
        <div className={styles.modalHeader}>
          <h3>
            {year}년 {month}월 {day}일
          </h3>

          <div className={styles.modalHeaderActions}>
            {memo.trim() && (
              <details className={styles.legacyMemoDetails}>
                <summary className={styles.legacyMemoButton} aria-label="기존 날짜 메모 보기" title="기존 날짜 메모">
                  📝
                </summary>
                <div className={styles.legacyMemoPopover}>
                  <strong>기존 날짜 메모</strong>
                  <p>{memo}</p>
                </div>
              </details>
            )}
            {canEdit && (
              <button
                className={styles.registerBtn}
                onClick={onRegister}
                type="button"
              >
                일정 등록
              </button>
            )}
            <button className={styles.closeBtn} onClick={onClose}>
              &times;
            </button>
          </div>
        </div>

        <div className={styles.modalBody}>
          {/* 휴방 */}
          {isBreakDay ? (
            <div style={{ textAlign: "center", padding: "20px 0" }}>
              <h3>휴방</h3>

              {breakDayImage && (
                <img
                  src={breakDayImage.url}
                  alt="휴방 이미지"
                  style={{
                    maxWidth: "100%",
                    maxHeight: "200px",
                    objectFit: "contain",
                    marginTop: "15px",
                  }}
                />
              )}
            </div>
          ) : (
            <>
              {/* 방송 시간 */}
              {broadcastTimes.length > 0 && (
                <div className={styles.eventTimeSection}>
                  <h4>방송 시간</h4>

                  <div className={styles.broadcastTimeList}>
                    {broadcastTimes.map((time, index) => (
                      <div
                        key={`${time}-${index}`}
                        className={styles.broadcastTimeChip}
                      >
                        <span>{time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 일정 */}
              <div style={{ marginTop: "20px" }}>
                <h4>🗓️ 일정</h4>

                {events.length > 0 ? (
                  <ul
                    className={styles.readOnlyEventList}
                    style={{
                      listStyle: "none",
                      padding: 0,
                      marginTop: "12px",
                    }}
                  >
                    {events.map((event, index) => (
                      <li
                        key={event.id || index}
                        style={{
                          padding: "4px 0",
                          marginBottom: "4px",
                          backgroundColor: "transparent",
                          color: "var(--color-ink)",
                          "--event-dot-color":
                            EVENT_COLORS[event.scheduleType] ||
                            EVENT_COLORS.type1,
                          overflowWrap: "anywhere",
                        }}
                      >
                        <div className={styles.readOnlyEventContent}>
                          <strong>
                            <span className={styles.eventColorDot} aria-hidden="true" />
                            {event.text}
                          </strong>
                          {event.memo?.trim() && <p>{event.memo}</p>}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p style={{ color: "#999", marginTop: "12px" }}>
                    등록된 일정이 없습니다.
                  </p>
                )}
              </div>
            </>
          )}

        </div>

        {/* 닫기 */}
        <div className={styles.modalFooter}>
          <button className={styles.saveBtn} onClick={onClose}>
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
