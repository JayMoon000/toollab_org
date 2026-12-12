// /party/exporter.js
// [결과 출력 및 공유 모듈] 카톡 공지 텍스트 생성 및 HTML5 Canvas 영수증 PNG 렌더링 (Toollab by RB 라이트 CI)

(function (global) {
  function fmt(num) {
    return `${Number(num || 0).toLocaleString("ko-KR")}원`;
  }

  function getTodayString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    return `${y}-${m}-${d} ${hh}:${mm}`;
  }

  /**
   * 카카오톡 공지방 붙여넣기용 정산 안내문 생성
   */
  function buildKakaoNoticeText({ title, summary, surplusMode, bankInfo }) {
    const safeTitle = title && title.trim() ? title.trim() : "모임·회비 N빵 정산 내역";
    const isPrepaid = summary.mode === "prepaid";
    const lines = [];

    lines.push(`[${safeTitle}]`);
    lines.push(`결산일시: ${getTodayString()}`);
    lines.push(`정산방식: ${isPrepaid ? "선회비 예치 정산" : "사후 N빵 차등 정산"}`);
    lines.push("────────────────────");

    // 1. 지출 내역
    lines.push("■ 지출 내역");
    if (summary.expenseDetails.length === 0) {
      lines.push("- 등록된 지출 없음");
    } else {
      summary.expenseDetails.forEach((exp, idx) => {
        lines.push(
          `${idx + 1}. ${exp.name}: ${fmt(exp.amount)} (${exp.validCount}명 / 1인 ${fmt(exp.perPerson)})`
        );
      });
    }
    lines.push(`▶ 총 지출 합계: ${fmt(summary.totalSpent)}`);
    if (isPrepaid) {
      lines.push(`▶ 총 선납 회비: ${fmt(summary.totalPrepaid)}`);
    }
    lines.push("────────────────────");

    // 2. 개인별 정산 결과
    lines.push("■ 개인별 정산 내역");
    summary.rows.forEach((row) => {
      if (isPrepaid) {
        if (row.status === "collect") {
          lines.push(`- ${row.name}: +${fmt(row.finalAmount)} 추가 입금 (선납 ${fmt(row.prepaid)} / 사용 ${fmt(row.used)})`);
        } else if (row.status === "refund") {
          lines.push(`- ${row.name}: -${fmt(row.finalAmount)} 환급 대상 (선납 ${fmt(row.prepaid)} / 사용 ${fmt(row.used)})`);
        } else if (row.status === "carry") {
          lines.push(`- ${row.name}: ${fmt(row.finalAmount)} 차기 공금 이월 (선납 ${fmt(row.prepaid)} / 사용 ${fmt(row.used)})`);
        } else {
          lines.push(`- ${row.name}: 0원 정산 완료 (선납 ${fmt(row.prepaid)} / 사용 ${fmt(row.used)})`);
        }
      } else {
        lines.push(`- ${row.name}: ${fmt(row.finalAmount)}`);
      }
    });

    lines.push("────────────────────");
    if (isPrepaid) {
      lines.push(`▶ 추가 징수 합계: ${fmt(summary.totalCollect)}`);
      if (surplusMode === "carryover") {
        lines.push(`▶ 차기 공금 이월 잔액: ${fmt(summary.netCashInHand)}`);
      } else {
        lines.push(`▶ 총 환급액: ${fmt(summary.totalRefund)} (잔여 차액 ${fmt(summary.netCashInHand)})`);
      }
    } else {
      lines.push(`▶ 총 수납 예정액: ${fmt(summary.totalCollect)} (절사/반올림 차액 ${fmt(summary.netCashInHand)})`);
    }

    // 3. 입금 계좌 안내 (입력된 경우만)
    const { bankName, accountNumber, accountHolder, easyPayNote } = bankInfo || {};
    const hasAccount =
      (bankName && bankName.trim()) ||
      (accountNumber && accountNumber.trim()) ||
      (accountHolder && accountHolder.trim());
    const hasEasyPay = easyPayNote && easyPayNote.trim();

    if (hasAccount || hasEasyPay) {
      lines.push("────────────────────");
      lines.push("■ 입금 안내");
      if (hasAccount) {
        const accStr = [
          bankName?.trim(),
          accountNumber?.trim(),
          accountHolder?.trim() ? `(${accountHolder.trim()})` : "",
        ]
          .filter(Boolean)
          .join(" ");
        lines.push(`계좌: ${accStr}`);
      }
      if (hasEasyPay) {
        lines.push(`간편송금: ${easyPayNote.trim()}`);
      }
    }

    lines.push("────────────────────");
    lines.push("모임·회비 N빵 정산기 | Toollab by RB: https://toollab.org/party");

    return lines.join("\n");
  }

  /**
   * HTML5 Canvas로 고해상도 영수증형 결산 리포트 PNG 생성 및 다운로드
   */
  function downloadReceiptImage({ title, summary, surplusMode, bankInfo }) {
    const safeTitle = title && title.trim() ? title.trim() : "모임·회비 N빵 결산 리포트";
    const isPrepaid = summary.mode === "prepaid";
    const { bankName, accountNumber, accountHolder, easyPayNote } = bankInfo || {};
    const hasAccount =
      (bankName && bankName.trim()) ||
      (accountNumber && accountNumber.trim()) ||
      (accountHolder && accountHolder.trim());
    const hasEasyPay = easyPayNote && easyPayNote.trim();

    const width = 760;
    const scale = 2;
    const padX = 42;

    const expenseCount = Math.max(1, summary.expenseDetails.length);
    const rowCount = Math.max(1, summary.rows.length);
    let height = 286;
    height += 65 + expenseCount * 36;
    height += 85 + rowCount * 40;
    if (hasAccount || hasEasyPay) {
      height += 116;
    }
    height += 70;

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;

    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    // 스노우 아이보리 외곽 배경
    ctx.fillStyle = "#FCFCFA";
    ctx.fillRect(0, 0, width, height);

    // 순백색 영수증 카드 + 1px 연회색 테두리
    ctx.fillStyle = "#FFFFFF";
    roundRect(ctx, 20, 20, width - 40, height - 40, 10, true, false);
    ctx.strokeStyle = "#E5E7EB";
    ctx.lineWidth = 1.5;
    roundRect(ctx, 20, 20, width - 40, height - 40, 10, false, true);

    // 에디토리얼 상단 먹색 3px 괘선
    ctx.fillStyle = "#1F1F1F";
    ctx.fillRect(padX, 38, width - padX * 2, 3);

    let y = 62;

    ctx.fillStyle = "#0E9F6E";
    ctx.font = "bold 12px 'Malgun Gothic', sans-serif";
    ctx.fillText("TOOLLAB BY RB · N빵 정산 영수증", padX, y);

    y += 30;
    ctx.fillStyle = "#1F1F1F";
    ctx.font = "bold 24px 'Malgun Gothic', sans-serif";
    ctx.fillText(truncateText(ctx, safeTitle, width - padX * 2), padX, y);

    y += 24;
    ctx.fillStyle = "#52525B";
    ctx.font = "13px 'Malgun Gothic', sans-serif";
    const modeLabel = isPrepaid ? "선회비 예치 정산" : "사후 N빵 차등 정산";
    ctx.fillText(`결산 일시: ${getTodayString()}  |  정산 방식: ${modeLabel}`, padX, y);

    y += 20;
    drawDashedLine(ctx, padX, y, width - padX, y);
    y += 24;

    const boxGap = 12;
    const stats = isPrepaid
      ? [
          { label: "총 선납 회비", val: fmt(summary.totalPrepaid), color: "#1F1F1F", highlight: false },
          { label: "총 지출 금액", val: fmt(summary.totalSpent), color: "#1F1F1F", highlight: false },
          { label: "추가 징수 합계", val: `+${fmt(summary.totalCollect)}`, color: "#DB2777", highlight: true },
          {
            label: surplusMode === "carryover" ? "차기 공금 이월" : "환급 후 잔액",
            val: fmt(summary.netCashInHand),
            color: "#0E9F6E",
            highlight: false,
          },
        ]
      : [
          { label: "총 지출 금액", val: fmt(summary.totalSpent), color: "#1F1F1F", highlight: false },
          { label: "총 걷을 금액", val: fmt(summary.totalCollect), color: "#DB2777", highlight: true },
          { label: "절사/반올림 차액", val: fmt(summary.netCashInHand), color: "#52525B", highlight: false },
        ];

    const boxW = (width - padX * 2 - boxGap * (stats.length - 1)) / stats.length;
    stats.forEach((st, i) => {
      const bx = padX + i * (boxW + boxGap);
      ctx.fillStyle = st.highlight ? "#FFFFFF" : "#FCFCFA";
      roundRect(ctx, bx, y, boxW, 68, 8, true, false);
      ctx.strokeStyle = st.highlight ? "#DB2777" : "#E5E7EB";
      ctx.lineWidth = st.highlight ? 1.5 : 1;
      roundRect(ctx, bx, y, boxW, 68, 8, false, true);

      ctx.fillStyle = "#52525B";
      ctx.font = "12px 'Malgun Gothic', sans-serif";
      ctx.fillText(st.label, bx + 12, y + 24);

      ctx.fillStyle = st.color;
      ctx.font = "bold 16px 'Malgun Gothic', sans-serif";
      ctx.fillText(st.val, bx + 12, y + 50);
    });

    y += 96;

    ctx.fillStyle = "#1F1F1F";
    ctx.font = "bold 15px 'Malgun Gothic', sans-serif";
    ctx.fillText("1. 차수별 지출 상세 내역", padX, y);
    y += 24;

    if (summary.expenseDetails.length === 0) {
      ctx.fillStyle = "#52525B";
      ctx.font = "13px 'Malgun Gothic', sans-serif";
      ctx.fillText("등록된 지출 내역이 없습니다.", padX, y + 8);
      y += 36;
    } else {
      summary.expenseDetails.forEach((exp, idx) => {
        ctx.fillStyle = "#1F1F1F";
        ctx.font = "14px 'Malgun Gothic', sans-serif";
        const leftLabel = `${idx + 1}. ${exp.name} (${exp.validCount}명 참석 · 1인 ${fmt(exp.perPerson)})`;
        ctx.fillText(truncateText(ctx, leftLabel, 470), padX, y + 10);

        ctx.fillStyle = "#1F1F1F";
        ctx.font = "bold 14px 'Malgun Gothic', sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(fmt(exp.amount), width - padX, y + 10);
        ctx.textAlign = "left";

        y += 34;
      });
    }

    y += 10;
    drawDashedLine(ctx, padX, y, width - padX, y);
    y += 28;

    ctx.fillStyle = "#1F1F1F";
    ctx.font = "bold 15px 'Malgun Gothic', sans-serif";
    ctx.fillText("2. 참석자별 개인 정산 결과", padX, y);
    y += 24;

    ctx.fillStyle = "#F5F5F3";
    ctx.fillRect(padX, y, width - padX * 2, 32);
    ctx.strokeStyle = "#E5E7EB";
    ctx.lineWidth = 1;
    ctx.strokeRect(padX, y, width - padX * 2, 32);

    ctx.fillStyle = "#52525B";
    ctx.font = "bold 12px 'Malgun Gothic', sans-serif";
    ctx.fillText("이름", padX + 12, y + 21);

    if (isPrepaid) {
      ctx.textAlign = "right";
      ctx.fillText("선납액", width - padX - 290, y + 21);
      ctx.fillText("실제 사용액", width - padX - 185, y + 21);
      ctx.fillText("정산 구분", width - padX - 95, y + 21);
      ctx.fillText("최종 정산액", width - padX - 12, y + 21);
      ctx.textAlign = "left";
    } else {
      ctx.textAlign = "right";
      ctx.fillText("실제 사용액", width - padX - 200, y + 21);
      ctx.fillText("정산 구분", width - padX - 105, y + 21);
      ctx.fillText("최종 정산액", width - padX - 12, y + 21);
      ctx.textAlign = "left";
    }

    y += 32;

    summary.rows.forEach((row, idx) => {
      if (idx % 2 === 1) {
        ctx.fillStyle = "#FCFCFA";
        ctx.fillRect(padX, y, width - padX * 2, 38);
      }

      const statusColor =
        row.status === "collect"
          ? "#DB2777"
          : row.status === "refund"
          ? "#0E9F6E"
          : row.status === "carry"
          ? "#C94E0C"
          : "#52525B";

      ctx.fillStyle = "#1F1F1F";
      ctx.font = "bold 14px 'Malgun Gothic', sans-serif";
      ctx.fillText(row.name, padX + 12, y + 24);

      ctx.textAlign = "right";
      if (isPrepaid) {
        ctx.fillStyle = "#52525B";
        ctx.font = "13px 'Malgun Gothic', sans-serif";
        ctx.fillText(fmt(row.prepaid), width - padX - 290, y + 24);
        ctx.fillText(fmt(row.used), width - padX - 185, y + 24);

        ctx.fillStyle = statusColor;
        ctx.font = "bold 13px 'Malgun Gothic', sans-serif";
        ctx.fillText(row.statusLabel, width - padX - 95, y + 24);
        ctx.fillText(fmt(row.finalAmount), width - padX - 12, y + 24);
      } else {
        ctx.fillStyle = "#52525B";
        ctx.font = "13px 'Malgun Gothic', sans-serif";
        ctx.fillText(fmt(row.used), width - padX - 200, y + 24);

        ctx.fillStyle = statusColor;
        ctx.font = "bold 13px 'Malgun Gothic', sans-serif";
        ctx.fillText(row.statusLabel, width - padX - 105, y + 24);
        ctx.fillText(fmt(row.finalAmount), width - padX - 12, y + 24);
      }
      ctx.textAlign = "left";

      ctx.strokeStyle = "#E5E7EB";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, y + 38);
      ctx.lineTo(width - padX, y + 38);
      ctx.stroke();

      y += 38;
    });

    if (hasAccount || hasEasyPay) {
      y += 16;
      ctx.fillStyle = "#ECFDF5";
      roundRect(ctx, padX, y, width - padX * 2, 82, 8, true, false);
      ctx.strokeStyle = "#0E9F6E";
      ctx.lineWidth = 1.2;
      roundRect(ctx, padX, y, width - padX * 2, 82, 8, false, true);

      ctx.fillStyle = "#065F46";
      ctx.font = "bold 13px 'Malgun Gothic', sans-serif";
      ctx.fillText("입금 계좌 및 송금 안내", padX + 16, y + 26);

      ctx.fillStyle = "#1F1F1F";
      ctx.font = "bold 14px 'Malgun Gothic', sans-serif";
      const accLine = hasAccount
        ? [
            bankName?.trim(),
            accountNumber?.trim(),
            accountHolder?.trim() ? `(예금주: ${accountHolder.trim()})` : "",
          ]
            .filter(Boolean)
            .join(" ")
        : "";
      if (accLine) {
        ctx.fillText(accLine, padX + 16, y + 50);
      }
      if (hasEasyPay) {
        ctx.fillStyle = "#52525B";
        ctx.font = "12px 'Malgun Gothic', sans-serif";
        ctx.fillText(
          truncateText(ctx, easyPayNote.trim(), width - padX * 2 - 32),
          padX + 16,
          accLine ? y + 70 : y + 52
        );
      }
      y += 94;
    }

    y += 22;
    ctx.fillStyle = "#52525B";
    ctx.font = "12px 'Malgun Gothic', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Toollab by RB (https://toollab.org/party) · 모임·회비 N빵 정산기", width / 2, y);
    ctx.textAlign = "left";

    const link = document.createElement("a");
    const fileDate = new Date().toISOString().slice(0, 10);
    link.download = `모임정산리포트_${fileDate}.png`;
    link.href = canvas.toDataURL("image/png");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  function drawDashedLine(ctx, x1, y1, x2, y2) {
    ctx.save();
    ctx.strokeStyle = "#D1D5DB";
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function truncateText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let str = text;
    while (str.length > 0 && ctx.measureText(str + "...").width > maxWidth) {
      str = str.slice(0, -1);
    }
    return str + "...";
  }

  global.PartyExporter = {
    buildKakaoNoticeText,
    downloadReceiptImage,
  };
})(window);
