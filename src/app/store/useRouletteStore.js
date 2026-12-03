import { create } from "zustand";

function currentItemsPatch(state, items) {
  return {
    items,
    itemsBySource: {
      ...state.itemsBySource,
      [state.sourceMode]: items,
    },
  };
}

export const useRouletteStore = create((set, get) => ({
  items: [], // { id, label, count, voters, votersDetail }
  itemsBySource: { chat: [], cheese: [] },
  sourceMode: "chat",
  votedUserIds: new Set(),
  votedUserIdsBySource: { chat: new Set(), cheese: new Set() },
  isCollecting: false,
  isSpinning: false,
  winner: null,
  settings: {
    commandPrefix: "!투표",
    allowDuplicateUser: false,
    maxLabelLength: 16,
  },

  setSettings: (partial) =>
    set((state) => ({
      settings: { ...state.settings, ...partial },
    })),

  setSourceMode: (sourceMode) =>
    set((state) => {
      if (state.isSpinning || state.sourceMode === sourceMode) return state;
      const itemsBySource = {
        ...state.itemsBySource,
        [state.sourceMode]: state.items,
      };
      const votedUserIdsBySource = {
        ...state.votedUserIdsBySource,
        [state.sourceMode]: state.votedUserIds,
      };
      return {
        sourceMode,
        items: itemsBySource[sourceMode] || [],
        itemsBySource,
        votedUserIds: votedUserIdsBySource[sourceMode] || new Set(),
        votedUserIdsBySource,
        winner: null,
      };
    }),

  toggleCollecting: (active) =>
    set((state) => ({
      isCollecting: typeof active === "boolean" ? active : !state.isCollecting,
    })),

  processChatMessage: (uid, nickname, message, source = "chat") => {
    const { isCollecting, isSpinning, sourceMode, settings, votedUserIds, items } = get();
    const safeNickname = (nickname || "").trim();
    if (
      !isCollecting ||
      isSpinning ||
      sourceMode !== source ||
      !message ||
      (source === "cheese" &&
        (!uid || !safeNickname || /^(익명|anonymous|anon)/i.test(safeNickname)))
    ) return;

    const trimmed = message.trim();
    const prefix = settings.commandPrefix.trim();
    if (!prefix || !trimmed.startsWith(`${prefix} `)) return;

    const rawLabel = trimmed.slice(prefix.length).trim().replace(/\s+/g, " ");
    if (!rawLabel || rawLabel.length > settings.maxLabelLength) return;

    const normalizedId = rawLabel.toLowerCase();
    const hasVoted = Boolean(uid && votedUserIds.has(uid));
    const alreadyVotedForTarget =
      !settings.allowDuplicateUser &&
      hasVoted &&
      items.some((item) => item.id === normalizedId && item.voters?.includes(uid));

    // 중복 투표가 꺼져 있을 때 다른 항목으로 투표하면 기존 표를 먼저 옮깁니다.
    if (alreadyVotedForTarget) return;

    const itemsWithoutPreviousVote =
      !settings.allowDuplicateUser && hasVoted
      ? items
          .map((item) => {
            const voters = Array.isArray(item.voters) ? item.voters : [];
            const removedVotes = voters.filter((voterId) => voterId === uid).length;
            if (!removedVotes) return item;

            const votersDetail = (item.votersDetail || [])
              .map((voter) =>
                voter.key === uid
                  ? { ...voter, count: voter.count - removedVotes }
                  : voter,
              )
              .filter((voter) => voter.count > 0);

            return {
              ...item,
              count: Math.max(0, item.count - removedVotes),
              voters: voters.filter((voterId) => voterId !== uid),
              votersDetail,
            };
          })
          .filter((item) => item.count > 0)
      : items;

    const nextVoted = new Set(votedUserIds);
    if (uid) nextVoted.add(uid);

    const displayNickname = safeNickname || "시청자";
    const voterKey = uid || displayNickname;

    const idx = itemsWithoutPreviousVote.findIndex((item) => item.id === normalizedId);
    const prevItem = idx > -1 ? itemsWithoutPreviousVote[idx] : null;
    const nextCount = prevItem ? prevItem.count + 1 : 1;

    const prevDetails = prevItem?.votersDetail || [];
    const voterIdx = prevDetails.findIndex((v) => v.key === voterKey);
    const nextVotersDetail =
      voterIdx > -1
      ? prevDetails.map((v, i) =>
          i === voterIdx
            ? { ...v, nickname: displayNickname, count: v.count + 1 }
            : v,
        )
        : [...prevDetails, { key: voterKey, nickname: displayNickname, count: 1 }];

    const nextItems =
      idx > -1
        ? itemsWithoutPreviousVote.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  count: nextCount,
                  voters: uid ? [...(item.voters || []), uid] : item.voters,
                  votersDetail: nextVotersDetail,
                }
              : item,
          )
        : [
            ...itemsWithoutPreviousVote,
            {
              id: normalizedId,
              label: rawLabel,
              count: 1,
              voters: uid ? [uid] : [],
              votersDetail: nextVotersDetail,
            },
          ];

    console.log(
      `[투표 반영] ${displayNickname} -> "${rawLabel}" (현재 ${nextCount}표) | 원본: "${trimmed}"`,
    );

    set((state) => ({
      ...currentItemsPatch(state, nextItems),
      votedUserIds: nextVoted,
      votedUserIdsBySource: {
        ...state.votedUserIdsBySource,
        [source]: nextVoted,
      },
    }));
  },

  addManualItem: (label, count = 1) => {
    const clean = (label || "").trim().replace(/\s+/g, " ");
    const safeCount = Math.max(1, Number(count) || 1);
    if (!clean) return;

    const normalizedId = clean.toLowerCase();
    set((state) => {
      const existingItem = state.items.find((item) => item.id === normalizedId);
      const previousDetails = existingItem?.votersDetail || [];
      const adminEntry = previousDetails.find((voter) => voter.key === "__admin__");
      const votersDetail = adminEntry
        ? previousDetails.map((voter) =>
            voter.key === "__admin__"
              ? { ...voter, nickname: "관리자", count: voter.count + safeCount }
              : voter,
          )
        : [...previousDetails, { key: "__admin__", nickname: "관리자", count: safeCount }];

      return {
        ...currentItemsPatch(state, existingItem
          ? state.items.map((item) =>
              item.id === normalizedId
                ? { ...item, count: item.count + safeCount, votersDetail }
                : item,
            )
          : [
              ...state.items,
              {
                id: normalizedId,
                label: clean,
                count: safeCount,
                voters: [],
                votersDetail,
              },
            ]),
      };
    });
  },

  adjustItemCount: (id, delta) =>
    set((state) => currentItemsPatch(state,
      state.items
        .map((item) =>
          item.id === id
            ? { ...item, count: Math.max(0, item.count + delta) }
            : item,
        )
        .filter((item) => item.count > 0),
    )),

  removeItem: (id) =>
    set((state) => currentItemsPatch(state,
      state.items.filter((item) => item.id !== id),
    )),

  startSpin: () => {
    const { items, isSpinning } = get();
    if (isSpinning || items.length === 0) return null;

    const total = items.reduce((acc, cur) => acc + cur.count, 0);
    if (total <= 0) return null;

    let r = Math.random() * total;
    let selected = items[0];

    for (const item of items) {
      if (r < item.count) {
        selected = item;
        break;
      }
      r -= item.count;
    }

    set({ isSpinning: true, winner: selected });
    return selected;
  },

  finishSpin: () => set({ isSpinning: false }),

  clearWinner: () => set({ winner: null }),

  resetVotes: () =>
    set((state) => ({
      ...currentItemsPatch(state, []),
      votedUserIds: new Set(),
      votedUserIdsBySource: {
        ...state.votedUserIdsBySource,
        [state.sourceMode]: new Set(),
      },
      winner: null,
      isSpinning: false,
      isCollecting: false,
    })),
}));
