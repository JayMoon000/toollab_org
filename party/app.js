// /party/app.js
// [UI 상태 관리, localStorage 자동 저장, 영수증 인쇄 및 이벤트 바인딩]

const {
  parseParticipants,
  parseCardMessages,
  calculateSettlement,
} = window.PartyCalc;

const {
  buildKakaoNoticeText,
  downloadReceiptImage,
} = window.PartyExporter;

const STORAGE_KEY = "toollab_party_state_v1";

const VALID_MODES = ["post", "prepaid"];
const VALID_ROUND_UNITS = ["exact", "trunc_10", "round_10", "trunc_100", "round_100"];
const VALID_SURPLUS_MODES = ["refund", "carryover"];

const ROUND_UNIT_LABELS = {
  exact: "1원 단위",
  trunc_10: "10원 단위 절사",
  round_10: "10원 단위 반올림",
  trunc_100: "100원 단위 절사",
  round_100: "100원 단위 반올림",
};

function createId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatKRW(num) {
  return `${Number(num || 0).toLocaleString("ko-KR")}원`;
}

function getTimestampText() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

function getClockText() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

const state = {
  mode: "post", // 'post' | 'prepaid'
  participants: [],
  prepaidMap: {},
  expenses: [], // { id, name, amount, attendees: [] }
  roundUnit: "trunc_100",
  surplusMode: "refund",
};

const eventTitleInput = document.getElementById("eventTitle");
const resetAllBtn = document.getElementById("resetAllBtn");
const autosaveStatus = document.getElementById("autosaveStatus");
const modeBtns = document.querySelectorAll(".mode-btn");
const participantInput = document.getElementById("participantInput");
const addParticipantsBtn = document.getElementById("addParticipantsBtn");
const registeredParticipantsBar = document.getElementById("registeredParticipantsBar");
const prepaidPanel = document.getElementById("prepaidPanel");
const bulkPrepaidAmount = document.getElementById("bulkPrepaidAmount");
const applyBulkPrepaidBtn = document.getElementById("applyBulkPrepaidBtn");
const prepaidList = document.getElementById("prepaidList");

const smsInput = document.getElementById("smsInput");
const parseSmsBtn = document.getElementById("parseSmsBtn");
const expenseName = document.getElementById("expenseName");
const expenseAmount = document.getElementById("expenseAmount");
const addExpenseBtn = document.getElementById("addExpenseBtn");
const expenseList = document.getElementById("expenseList");

const roundUnitSelect = document.getElementById("roundUnit");
const surplusOptionBox = document.getElementById("surplusOptionBox");
const surplusModeSelect = document.getElementById("surplusMode");
const summaryCards = document.getElementById("summaryCards");
const resultBody = document.getElementById("resultBody");
const printReceiptBtn = document.getElementById("printReceiptBtn");
const printReceiptEl = document.getElementById("printReceipt");

const bankNameInput = document.getElementById("bankName");
const accountNumberInput = document.getElementById("accountNumber");
const accountHolderInput = document.getElementById("accountHolder");
const easyPayNoteInput = document.getElementById("easyPayNote");
const copyNoticeBtn = document.getElementById("copyNoticeBtn");
const downloadReceiptBtn = document.getElementById("downloadReceiptBtn");
const exportToast = document.getElementById("exportToast");

let toastTimer = null;
function showToast(msg) {
  exportToast.textContent = msg;
  exportToast.classList.remove("hidden");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    exportToast.classList.add("hidden");
  }, 3000);
}

function updateAutosaveIndicator(savedText) {
  if (!autosaveStatus) return;
  if (savedText) {
    autosaveStatus.textContent = savedText;
    autosaveStatus.classList.add("is-saved");
  } else {
    autosaveStatus.textContent = "로컬 자동 저장 활성화";
    autosaveStatus.classList.remove("is-saved");
  }
}

function saveState() {
  const payload = {
    eventTitle: eventTitleInput.value,
    participantInput: participantInput.value,
    mode: state.mode,
    participants: state.participants,
    bulkPrepaidAmount: bulkPrepaidAmount.value,
    prepaidMap: state.prepaidMap,
    expenses: state.expenses,
    roundUnit: state.roundUnit,
    surplusMode: state.surplusMode,
    bankName: bankNameInput.value,
    accountNumber: accountNumberInput.value,
    accountHolder: accountHolderInput.value,
    easyPayNote: easyPayNoteInput.value,
  };

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    updateAutosaveIndicator(`자동 저장됨 · ${getClockText()}`);
  } catch (_) {
    // Private browsing or storage quota exceeded: continue without blocking UI
  }
}

function syncModeUI() {
  const isPrepaid = state.mode === "prepaid";
  modeBtns.forEach((btn) => {
    const active = btn.dataset.mode === state.mode;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
  prepaidPanel.classList.toggle("hidden", !isPrepaid);
  surplusOptionBox.classList.toggle("hidden", !isPrepaid);
  document.querySelectorAll(".col-prepaid").forEach((el) => {
    el.classList.toggle("hidden", !isPrepaid);
  });
}

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== "object") return;

    eventTitleInput.value = typeof saved.eventTitle === "string" ? saved.eventTitle : "";
    participantInput.value = typeof saved.participantInput === "string" ? saved.participantInput : "";
    bulkPrepaidAmount.value =
      saved.bulkPrepaidAmount !== undefined && saved.bulkPrepaidAmount !== ""
        ? String(saved.bulkPrepaidAmount)
        : "50000";

    state.mode = VALID_MODES.includes(saved.mode) ? saved.mode : "post";
    state.participants = Array.isArray(saved.participants)
      ? saved.participants.filter((p) => typeof p === "string" && p.trim())
      : [];

    state.prepaidMap = {};
    if (saved.prepaidMap && typeof saved.prepaidMap === "object") {
      Object.keys(saved.prepaidMap).forEach((name) => {
        const val = Number(saved.prepaidMap[name]);
        state.prepaidMap[name] = Number.isFinite(val) && val >= 0 ? val : 0;
      });
    }

    state.expenses = Array.isArray(saved.expenses)
      ? saved.expenses
          .filter((exp) => exp && typeof exp === "object" && Number(exp.amount) > 0)
          .map((exp) => ({
            id: typeof exp.id === "string" && exp.id ? exp.id : createId(),
            name: typeof exp.name === "string" && exp.name.trim() ? exp.name.trim() : "지출 내역",
            amount: Math.round(Number(exp.amount)),
            attendees: Array.isArray(exp.attendees)
              ? exp.attendees.filter((a) => typeof a === "string")
              : [...state.participants],
          }))
      : [];

    state.roundUnit = VALID_ROUND_UNITS.includes(saved.roundUnit) ? saved.roundUnit : "trunc_100";
    state.surplusMode = VALID_SURPLUS_MODES.includes(saved.surplusMode) ? saved.surplusMode : "refund";

    roundUnitSelect.value = state.roundUnit;
    surplusModeSelect.value = state.surplusMode;

    bankNameInput.value = typeof saved.bankName === "string" ? saved.bankName : "";
    accountNumberInput.value = typeof saved.accountNumber === "string" ? saved.accountNumber : "";
    accountHolderInput.value = typeof saved.accountHolder === "string" ? saved.accountHolder : "";
    easyPayNoteInput.value = typeof saved.easyPayNote === "string" ? saved.easyPayNote : "";

    syncModeUI();
    if (
      state.participants.length > 0 ||
      state.expenses.length > 0 ||
      eventTitleInput.value.trim() ||
      bankNameInput.value.trim() ||
      accountNumberInput.value.trim()
    ) {
      updateAutosaveIndicator("이전 입력 내역 복원됨");
    }
  } catch (_) {
    // Ignore corrupted storage gracefully
  }
}

function getCurrentSummary() {
  return calculateSettlement({
    mode: state.mode,
    participants: state.participants,
    prepaidMap: state.prepaidMap,
    expenses: state.expenses,
    roundUnit: state.roundUnit,
    surplusMode: state.surplusMode,
  });
}

function getBankInfo() {
  return {
    bankName: bankNameInput.value,
    accountNumber: accountNumberInput.value,
    accountHolder: accountHolderInput.value,
    easyPayNote: easyPayNoteInput.value,
  };
}

// 전체 초기화
resetAllBtn.addEventListener("click", () => {
  const hasAnyData =
    eventTitleInput.value.trim() ||
    participantInput.value.trim() ||
    state.participants.length > 0 ||
    state.expenses.length > 0 ||
    bankNameInput.value.trim() ||
    accountNumberInput.value.trim() ||
    accountHolderInput.value.trim() ||
    easyPayNoteInput.value.trim();

  if (hasAnyData && !window.confirm("입력한 전체 명단, 차수별 지출 내역, 계좌 정보를 모두 초기화할까요?")) {
    return;
  }

  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (_) {}

  state.mode = "post";
  state.participants = [];
  state.prepaidMap = {};
  state.expenses = [];
  state.roundUnit = "trunc_100";
  state.surplusMode = "refund";

  eventTitleInput.value = "";
  participantInput.value = "";
  bulkPrepaidAmount.value = "50000";
  smsInput.value = "";
  expenseName.value = "";
  expenseAmount.value = "";
  roundUnitSelect.value = "trunc_100";
  surplusModeSelect.value = "refund";
  bankNameInput.value = "";
  accountNumberInput.value = "";
  accountHolderInput.value = "";
  easyPayNoteInput.value = "";

  syncModeUI();
  renderAll();
  updateAutosaveIndicator("");
  showToast("모든 입력값이 초기화되었습니다.");
});

// 정산 모드 전환
modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.mode = btn.dataset.mode;
    syncModeUI();
    saveState();
    renderAll();
  });
});

// 참석자 일괄 등록
function applyParticipants() {
  const parsed = parseParticipants(participantInput.value);
  if (parsed.length === 0) {
    alert("참석자 이름을 한 명 이상 입력해 주세요.");
    return;
  }

  const prevParticipants = new Set(state.participants);
  state.participants = parsed;
  const defaultPrepaid = Math.max(0, Number(bulkPrepaidAmount.value) || 0);

  parsed.forEach((name) => {
    if (state.prepaidMap[name] === undefined) {
      state.prepaidMap[name] = defaultPrepaid;
    }
  });

  // 기존 차수의 불참 체크 상태는 보존하고, 새로 추가된 인원은 자동 참석 처리
  state.expenses.forEach((exp) => {
    const prevAttendees = new Set(exp.attendees);
    exp.attendees = parsed.filter((name) => {
      if (!prevParticipants.has(name)) return true;
      return prevAttendees.has(name);
    });
  });

  saveState();
  renderAll();
}

addParticipantsBtn.addEventListener("click", applyParticipants);
participantInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    applyParticipants();
  }
});

// 일괄 선납 회비 적용
applyBulkPrepaidBtn.addEventListener("click", () => {
  const val = Math.max(0, Number(bulkPrepaidAmount.value) || 0);
  state.participants.forEach((name) => {
    state.prepaidMap[name] = val;
  });
  saveState();
  renderPrepaidInputs();
  renderResults();
});

// 카드 승인 문자 자동 추출
parseSmsBtn.addEventListener("click", () => {
  const extracted = parseCardMessages(smsInput.value);
  if (extracted.length === 0) {
    alert("금액('원' 앞의 숫자)이 포함된 승인 내역을 찾지 못했습니다.");
    return;
  }

  extracted.forEach((item) => {
    state.expenses.push({
      id: createId(),
      name: item.name,
      amount: item.amount,
      attendees: [...state.participants],
    });
  });

  smsInput.value = "";
  saveState();
  renderAll();
});

// 지출 내역 수동 추가
function addManualExpense() {
  const name = expenseName.value.trim() || `${state.expenses.length + 1}차 지출`;
  const amount = parseInt(expenseAmount.value, 10);

  if (isNaN(amount) || amount <= 0) {
    alert("올바른 금액을 입력해 주세요.");
    return;
  }

  state.expenses.push({
    id: createId(),
    name,
    amount,
    attendees: [...state.participants],
  });

  expenseName.value = "";
  expenseAmount.value = "";
  saveState();
  renderAll();
}

addExpenseBtn.addEventListener("click", addManualExpense);
expenseAmount.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addManualExpense();
  }
});

roundUnitSelect.addEventListener("change", (e) => {
  state.roundUnit = e.target.value;
  saveState();
  renderResults();
});

surplusModeSelect.addEventListener("change", (e) => {
  state.surplusMode = e.target.value;
  saveState();
  renderResults();
});

// 텍스트 입력 필드 자동 저장 바인딩
[
  eventTitleInput,
  participantInput,
  bulkPrepaidAmount,
  bankNameInput,
  accountNumberInput,
  accountHolderInput,
  easyPayNoteInput,
].forEach((el) => {
  el.addEventListener("input", () => {
    saveState();
    renderPrintReceipt(getCurrentSummary());
  });
});

// 영수증 인쇄 / PDF 저장
function handlePrintReceipt() {
  // 아직 [명단 적용] 또는 [추가]를 누르지 않은 입력값이 있으면 자동 반영 후 계산
  if (state.participants.length === 0 && participantInput && participantInput.value.trim()) {
    const parsed = parseParticipants(participantInput.value);
    if (parsed.length > 0) {
      state.participants = parsed;
      const defaultPrepaid = Math.max(0, Number(bulkPrepaidAmount.value) || 0);
      parsed.forEach((name) => {
        if (state.prepaidMap[name] === undefined) {
          state.prepaidMap[name] = defaultPrepaid;
        }
      });
      state.expenses.forEach((exp) => {
        if (!Array.isArray(exp.attendees) || exp.attendees.length === 0) {
          exp.attendees = [...parsed];
        }
      });
    }
  }

  if (state.expenses.length === 0 && expenseAmount) {
    const pendingAmount = parseInt(expenseAmount.value, 10);
    if (!isNaN(pendingAmount) && pendingAmount > 0) {
      const pendingName = (expenseName && expenseName.value.trim()) || "1차 지출";
      state.expenses.push({
        id: createId(),
        name: pendingName,
        amount: pendingAmount,
        attendees: [...state.participants],
      });
      if (expenseName) expenseName.value = "";
      expenseAmount.value = "";
    }
  }

  saveState();
  renderAll();
  const latestSummary = getCurrentSummary();
  renderPrintReceipt(latestSummary);

  window.print();
}

if (printReceiptBtn) {
  printReceiptBtn.addEventListener("click", handlePrintReceipt);
}

window.addEventListener("beforeprint", () => {
  renderPrintReceipt(getCurrentSummary());
});

// 카톡 공지방 텍스트 클립보드 복사 (HTTPS + file:// 로컬 폴백 지원)
copyNoticeBtn.addEventListener("click", async () => {
  if (state.participants.length === 0) {
    alert("먼저 참석자 명단을 등록해 주세요.");
    return;
  }

  const noticeText = buildKakaoNoticeText({
    title: eventTitleInput.value,
    summary: getCurrentSummary(),
    surplusMode: state.surplusMode,
    bankInfo: getBankInfo(),
  });

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(noticeText);
    } else {
      const tempArea = document.createElement("textarea");
      tempArea.value = noticeText;
      tempArea.style.position = "fixed";
      tempArea.style.left = "-9999px";
      document.body.appendChild(tempArea);
      tempArea.select();
      document.execCommand("copy");
      document.body.removeChild(tempArea);
    }
    showToast("카톡 공지방 안내문이 클립보드에 복사되었습니다! 단톡방에 바로 붙여넣으세요.");
  } catch (err) {
    alert("클립보드 복사에 실패했습니다. 브라우저 권한을 확인해 주세요.");
  }
});

// 영수증형 결산 리포트 PNG 다운로드
downloadReceiptBtn.addEventListener("click", () => {
  if (state.participants.length === 0) {
    alert("먼저 참석자 명단을 등록해 주세요.");
    return;
  }

  downloadReceiptImage({
    title: eventTitleInput.value,
    summary: getCurrentSummary(),
    surplusMode: state.surplusMode,
    bankInfo: getBankInfo(),
  });

  showToast("영수증형 결산 리포트(PNG) 이미지가 저장되었습니다!");
});

function renderRegisteredBar() {
  if (!registeredParticipantsBar) return;
  if (state.participants.length === 0) {
    registeredParticipantsBar.classList.add("hidden");
    registeredParticipantsBar.innerHTML = "";
    return;
  }

  registeredParticipantsBar.classList.remove("hidden");
  registeredParticipantsBar.innerHTML = `<strong>등록 명단 (${state.participants.length}명):</strong> ${state.participants
    .map((name) => escapeHtml(name))
    .join(", ")}`;
}

function renderPrepaidInputs() {
  if (state.participants.length === 0) {
    prepaidList.innerHTML = `<p class="empty-msg">먼저 참석자 명단을 등록해 주세요.</p>`;
    return;
  }

  prepaidList.innerHTML = state.participants
    .map(
      (name) => `
      <div class="prepaid-item">
        <span>${escapeHtml(name)}</span>
        <input type="number" data-name="${escapeHtml(name)}" value="${state.prepaidMap[name] ?? 0}" step="1000" min="0" />
      </div>
    `
    )
    .join("");

  prepaidList.querySelectorAll("input").forEach((inp) => {
    inp.addEventListener("input", (e) => {
      const targetName = e.target.dataset.name;
      state.prepaidMap[targetName] = Math.max(0, Number(e.target.value) || 0);
      saveState();
      renderResults();
    });
  });
}

function renderExpenses() {
  if (state.expenses.length === 0) {
    expenseList.innerHTML = `<p class="empty-msg">등록된 지출 내역이 없습니다.</p>`;
    return;
  }

  expenseList.innerHTML = state.expenses
    .map((exp) => {
      const validAttendeeCount = exp.attendees.filter((p) => state.participants.includes(p)).length;
      const chipsHtml =
        state.participants.length === 0
          ? `<span class="hint">※ 참석자 명단을 먼저 등록하면 인원 체크가 가능합니다.</span>`
          : state.participants
              .map((person) => {
                const isChecked = exp.attendees.includes(person);
                const stateClass = isChecked ? "checked" : "unchecked";
                const iconChar = isChecked ? "✓" : "○";
                const ariaLabel = `${person} ${isChecked ? "참석 (클릭해 제외)" : "불참 (클릭해 복구)"}`;
                return `<button type="button" class="chip ${stateClass}" aria-pressed="${isChecked ? "true" : "false"}" aria-label="${escapeHtml(ariaLabel)}" data-exp-id="${escapeHtml(exp.id)}" data-person="${escapeHtml(person)}"><span class="chip-icon" aria-hidden="true">${iconChar}</span><span class="chip-name">${escapeHtml(person)}</span></button>`;
              })
              .join("");

      return `
        <div class="expense-card">
          <div class="expense-top">
            <span class="expense-title">${escapeHtml(exp.name)}<small class="expense-count">(${validAttendeeCount}명 참석)</small></span>
            <div class="expense-meta">
              <span class="expense-price">${formatKRW(exp.amount)}</span>
              <button type="button" class="btn-del" data-del-id="${escapeHtml(exp.id)}">삭제</button>
            </div>
          </div>
          <div class="attendee-chips">${chipsHtml}</div>
        </div>
      `;
    })
    .join("");

  expenseList.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const { expId, person } = chip.dataset;
      const targetExp = state.expenses.find((e) => e.id === expId);
      if (!targetExp) return;

      if (targetExp.attendees.includes(person)) {
        targetExp.attendees = targetExp.attendees.filter((p) => p !== person);
      } else {
        targetExp.attendees.push(person);
      }
      saveState();
      renderExpenses();
      renderResults();
    });
  });

  expenseList.querySelectorAll(".btn-del").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.delId;
      state.expenses = state.expenses.filter((e) => e.id !== id);
      saveState();
      renderExpenses();
      renderResults();
    });
  });
}

function renderResults() {
  const isPrepaid = state.mode === "prepaid";
  const summary = getCurrentSummary();

  if (isPrepaid) {
    summaryCards.innerHTML = `
      <div class="stat-box"><div class="label">총 선납 회비</div><div class="val">${formatKRW(summary.totalPrepaid)}</div></div>
      <div class="stat-box"><div class="label">총 지출 금액</div><div class="val">${formatKRW(summary.totalSpent)}</div></div>
      <div class="stat-box stat-box--highlight"><div class="label">추가 징수 합계</div><div class="val val-orange">+${formatKRW(summary.totalCollect)}</div></div>
      <div class="stat-box"><div class="label">${state.surplusMode === "carryover" ? "차기 공금 이월액" : "환급 후 잔액(차액)"}</div><div class="val val-green">${formatKRW(summary.netCashInHand)}</div></div>
    `;
  } else {
    summaryCards.innerHTML = `
      <div class="stat-box"><div class="label">총 지출 금액</div><div class="val">${formatKRW(summary.totalSpent)}</div></div>
      <div class="stat-box stat-box--highlight"><div class="label">총 걷을 금액</div><div class="val val-orange">${formatKRW(summary.totalCollect)}</div></div>
      <div class="stat-box"><div class="label">절사/반올림 차액</div><div class="val">${summary.netCashInHand >= 0 ? "+" : ""}${formatKRW(summary.netCashInHand)}</div></div>
    `;
  }

  if (summary.rows.length === 0) {
    resultBody.innerHTML = `<tr><td colspan="5" class="empty-cell">참석자 명단을 입력하면 계산 결과가 표시됩니다.</td></tr>`;
    renderPrintReceipt(summary);
    return;
  }

  resultBody.innerHTML = summary.rows
    .map((row) => {
      const tagClass =
        row.status === "collect"
          ? "tag-collect"
          : row.status === "refund"
          ? "tag-refund"
          : row.status === "carry"
          ? "tag-carry"
          : "tag-done";

      return `
        <tr>
          <td>${escapeHtml(row.name)}</td>
          <td class="col-prepaid ${isPrepaid ? "" : "hidden"}">${formatKRW(row.prepaid)}</td>
          <td>${formatKRW(row.used)}</td>
          <td class="col-status"><span class="${tagClass}">${escapeHtml(row.statusLabel)}</span></td>
          <td class="col-final"><strong class="${tagClass}">${formatKRW(row.finalAmount)}</strong></td>
        </tr>
      `;
    })
    .join("");

  renderPrintReceipt(summary);
}

function renderPrintReceipt(summary) {
  if (!printReceiptEl) return;
  const safeTitle = eventTitleInput.value.trim() || "모임·회비 N빵 정산 영수증";
  const isPrepaid = summary.mode === "prepaid";
  const modeLabel = isPrepaid ? "선회비 예치 정산" : "사후 N빵 차등 정산";
  const roundLabel = ROUND_UNIT_LABELS[state.roundUnit] || "100원 단위 절사";
  const bankInfo = getBankInfo();
  const hasAccount =
    bankInfo.bankName.trim() || bankInfo.accountNumber.trim() || bankInfo.accountHolder.trim();
  const hasEasyPay = bankInfo.easyPayNote.trim();

  const summaryHtml = isPrepaid
    ? `
      <div class="pr-stat"><div class="pr-stat-label">총 선납 회비</div><div class="pr-stat-val">${formatKRW(summary.totalPrepaid)}</div></div>
      <div class="pr-stat"><div class="pr-stat-label">총 지출 금액</div><div class="pr-stat-val">${formatKRW(summary.totalSpent)}</div></div>
      <div class="pr-stat"><div class="pr-stat-label">추가 징수 합계</div><div class="pr-stat-val pr-stat-val--accent">+${formatKRW(summary.totalCollect)}</div></div>
      <div class="pr-stat"><div class="pr-stat-label">${state.surplusMode === "carryover" ? "차기 공금 이월액" : "환급 후 잔액(차액)"}</div><div class="pr-stat-val">${formatKRW(summary.netCashInHand)}</div></div>
    `
    : `
      <div class="pr-stat"><div class="pr-stat-label">총 지출 금액</div><div class="pr-stat-val">${formatKRW(summary.totalSpent)}</div></div>
      <div class="pr-stat"><div class="pr-stat-label">총 걷을 금액</div><div class="pr-stat-val pr-stat-val--accent">${formatKRW(summary.totalCollect)}</div></div>
      <div class="pr-stat"><div class="pr-stat-label">절사/반올림 차액</div><div class="pr-stat-val">${summary.netCashInHand >= 0 ? "+" : ""}${formatKRW(summary.netCashInHand)}</div></div>
    `;

  const expenseRowsHtml =
    summary.expenseDetails.length === 0
      ? `<tr><td colspan="4" class="center">등록된 지출 내역이 없습니다.</td></tr>`
      : summary.expenseDetails
          .map((exp, idx) => {
            const validNames = exp.attendees.filter((n) => state.participants.includes(n));
            const namesText = validNames.length > 0 ? validNames.map(escapeHtml).join(", ") : "참석자 없음";
            return `
              <tr>
                <td>
                  <strong>${idx + 1}. ${escapeHtml(exp.name)}</strong>
                  <div class="pr-attendee-note">참석(${exp.validCount}명): ${namesText}</div>
                </td>
                <td class="center">${exp.validCount}명</td>
                <td class="num">${formatKRW(exp.perPerson)}</td>
                <td class="num"><strong>${formatKRW(exp.amount)}</strong></td>
              </tr>
            `;
          })
          .join("");

  const memberRowsHtml =
    summary.rows.length === 0
      ? `<tr><td colspan="${isPrepaid ? 5 : 4}" class="center">등록된 참석자가 없습니다.</td></tr>`
      : summary.rows
          .map((row) => {
            const tagClass =
              row.status === "collect"
                ? "tag-collect"
                : row.status === "refund"
                ? "tag-refund"
                : row.status === "carry"
                ? "tag-carry"
                : "tag-done";
            return `
              <tr>
                <td class="center"><strong>${escapeHtml(row.name)}</strong></td>
                ${isPrepaid ? `<td class="num">${formatKRW(row.prepaid)}</td>` : ""}
                <td class="num">${formatKRW(row.used)}</td>
                <td class="center"><span class="${tagClass}">${escapeHtml(row.statusLabel)}</span></td>
                <td class="num"><strong class="${tagClass}">${formatKRW(row.finalAmount)}</strong></td>
              </tr>
            `;
          })
          .join("");

  const accountLine = hasAccount
    ? [
        bankInfo.bankName.trim(),
        bankInfo.accountNumber.trim(),
        bankInfo.accountHolder.trim() ? `(예금주: ${bankInfo.accountHolder.trim()})` : "",
      ]
        .filter(Boolean)
        .join(" ")
    : "";

  const bankHtml =
    hasAccount || hasEasyPay
      ? `
      <div class="pr-bank">
        <div class="pr-bank-title">입금 계좌 및 송금 안내</div>
        ${accountLine ? `<div class="pr-bank-line">${escapeHtml(accountLine)}</div>` : ""}
        ${hasEasyPay ? `<div class="pr-bank-note">${escapeHtml(bankInfo.easyPayNote.trim())}</div>` : ""}
      </div>
    `
      : "";

  printReceiptEl.innerHTML = `
    <div class="pr-header">
      <div class="pr-brand">TOOLLAB BY RB · 모임·회비 N빵 정산 영수증</div>
      <div class="pr-title">${escapeHtml(safeTitle)}</div>
      <div class="pr-meta">결산 일시: ${getTimestampText()} &nbsp;|&nbsp; 정산 방식: ${modeLabel} &nbsp;|&nbsp; 단위 옵션: ${roundLabel}</div>
    </div>

    <div class="pr-summary">${summaryHtml}</div>

    <div class="pr-section">
      <h3>1. 차수별 지출 상세 내역</h3>
      <table class="pr-table">
        <thead>
          <tr>
            <th>차수 / 내역</th>
            <th>참석 인원</th>
            <th>1인당 금액</th>
            <th>결제 금액</th>
          </tr>
        </thead>
        <tbody>${expenseRowsHtml}</tbody>
      </table>
    </div>

    <div class="pr-section">
      <h3>2. 참석자별 개인 정산 결과</h3>
      <table class="pr-table">
        <thead>
          <tr>
            <th>이름</th>
            ${isPrepaid ? "<th>선납액</th>" : ""}
            <th>실제 사용액</th>
            <th>정산 구분</th>
            <th>최종 정산액</th>
          </tr>
        </thead>
        <tbody>${memberRowsHtml}</tbody>
      </table>
    </div>

    ${bankHtml}

    <div class="pr-footer">
      Toollab by RB (https://toollab.org/party) · 서버 전송 없는 100% 브라우저 연산 모임·회비 N빵 정산기
    </div>
  `;
}

function renderAll() {
  renderRegisteredBar();
  renderPrepaidInputs();
  renderExpenses();
  renderResults();
}

loadState();
renderAll();
