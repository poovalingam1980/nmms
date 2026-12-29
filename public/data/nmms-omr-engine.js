// ============================================================================
// NMMS Sivagangai — Zero-Hardware OMR Sheet Generator, Printer & Canvas Optical Scanner
// Version: v1.53 | Chief Educational Office, Sivagangai (nmms.ceosvg.in)
// 100% Client-Side (No external hardware, no external APIs, works offline on mobile/desktop)
// ============================================================================
(function () {
  "use strict";

  // Fixed normalized coordinate geometry inside the 4 corner fiducial centers (TL=0,0 to BR=1,1)
  // Master 3 columns x 30 rows = supports 1 to 90 questions on a single A4 sheet
  const GRID = {
    cols: 3,
    rowsPerCol: 30,
    // Normalized X centers of the 4 bubbles (options 1..4) inside each column [0..2]
    // Each column spans ~0.312 width with small gap; inside each column: QNo on left, 4 bubbles on right
    colStartU: [0.035, 0.365, 0.695],
    bubbleRelU: [0.088, 0.145, 0.202, 0.259], // relative to colStartU
    topV: 0.036,
    bottomV: 0.964,
    bubbleRadiusU: 0.0155
  };

  function _escHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getAllPapersCatalog() {
    const out = [];
    const pyqs = Array.isArray(window.NMMS_PYQ_PAPERS) ? window.NMMS_PYQ_PAPERS : [];
    const mats = Array.isArray(window.NMMS_MAT_TOPIC_PAPERS) ? window.NMMS_MAT_TOPIC_PAPERS : [];
    const sats = Array.isArray(window.NMMS_SAT_CHAPTER_PAPERS) ? window.NMMS_SAT_CHAPTER_PAPERS : [];
    const satAdvs = Array.isArray(window.NMMS_SAT_ADVANCED_PAPERS) ? window.NMMS_SAT_ADVANCED_PAPERS : [];

    pyqs.forEach(p => {
      if (!p || !Array.isArray(p.questions) || !p.questions.length) return;
      out.push({
        id: p.id,
        group: "PYQ",
        groupLabelTa: "📜 அசல் PYQ முழு வினாத்தாள்கள் (90 வினா)",
        titleTa: p.titleTa || p.titleEn || p.id,
        titleEn: p.titleEn || p.titleTa || p.id,
        code: p.code || `${p.year || ""} ${p.paper || ""}`,
        paper: p.paper || "SAT",
        durationMin: p.durationMin || 90,
        questions: p.questions
      });
    });

    mats.forEach(p => {
      if (!p || !Array.isArray(p.questions) || !p.questions.length) return;
      out.push({
        id: p.id,
        group: "MAT",
        groupLabelTa: "🧠 MAT தலைப்பு வாரியான தேர்வுகள் (16)",
        titleTa: p.titleTa || p.titleEn || p.id,
        titleEn: p.titleEn || p.titleTa || p.id,
        code: p.code || "MAT",
        paper: "MAT",
        durationMin: p.durationMin || p.questions.length,
        questions: p.questions
      });
    });

    sats.forEach(p => {
      if (!p || !Array.isArray(p.questions) || !p.questions.length) return;
      out.push({
        id: p.id,
        group: "SAT",
        groupLabelTa: "📘 SAT 7 & 8 சமச்சீர் அலகுகள் (18)",
        titleTa: `${p.code ? p.code + " — " : ""}${p.titleTa || p.titleEn || p.id}`,
        titleEn: `${p.codeEn ? p.codeEn + " — " : ""}${p.titleEn || p.titleTa || p.id}`,
        code: p.code || p.subject || "SAT",
        paper: "SAT",
        durationMin: p.durationMin || p.questions.length,
        questions: p.questions
      });
    });

    satAdvs.forEach(p => {
      if (!p || !Array.isArray(p.questions) || !p.questions.length) return;
      out.push({
        id: p.id,
        group: "SAT_ADV",
        groupLabelTa: "🏆 SAT நிலை 2 — NMMS உயர்நிலை 30 நிமி. (18)",
        titleTa: `[நிலை 2] ${p.code ? p.code + " — " : ""}${p.titleTa || p.titleEn || p.id}`,
        titleEn: `[Level 2] ${p.codeEn ? p.codeEn + " — " : ""}${p.titleEn || p.titleTa || p.id}`,
        code: p.code || p.subject || "SAT-L2",
        paper: "SAT",
        durationMin: p.durationMin || 30,
        questions: p.questions
      });
    });

    return out;
  }

  function findPaperById(paperId) {
    return getAllPapersCatalog().find(p => p.id === paperId) || null;
  }

  // Normalized (u, v) in [0,1]x[0,1] for question index qIdx (0-based) and option optIdx (0..3)
  function getBubbleNormalizedUV(qIdx, optIdx) {
    const col = Math.floor(qIdx / GRID.rowsPerCol);
    const row = qIdx % GRID.rowsPerCol;
    const u = GRID.colStartU[col] + GRID.bubbleRelU[optIdx];
    const v = GRID.topV + (row / (GRID.rowsPerCol - 1)) * (GRID.bottomV - GRID.topV);
    return { u, v };
  }

  // 1. PRINTABLE BILINGUAL QUESTION PAPER (PDF / Direct Print)
  function printQuestionPaper(paperId, langMode) {
    const p = findPaperById(paperId);
    if (!p) return false;
    const win = window.open("", "_blank");
    if (!win) return false;

    const baseHref = window.location.href.replace(/[^/]*$/, "");
    const qs = p.questions || [];
    const showTa = langMode !== "EN";
    const showEn = langMode !== "TA";
    const optLabels = ["(1)", "(2)", "(3)", "(4)"];

    const rowsHtml = qs.map((q, idx) => {
      const qNo = q.qNo || (idx + 1);
      const qTa = q.qTa || q.ta || "";
      const qEn = q.qEn || q.en || "";
      const optsTa = Array.isArray(q.optsTa) ? q.optsTa : [];
      const optsEn = Array.isArray(q.optsEn) ? q.optsEn : [];
      const diagHtml = q.diagramImg
        ? `<div class="q-diag"><img src="${_escHtml(baseHref + q.diagramImg.replace(/^\.?\//, ""))}" alt="Diagram Q${qNo}"></div>`
        : (q.svg ? `<div class="q-diag">${q.svg}</div>` : "");
      const optsHtml = [0, 1, 2, 3].map(oi => {
        const t = optsTa[oi] || "";
        const e = optsEn[oi] || "";
        const txt = (showTa && showEn && t && e && t !== e)
          ? `${_escHtml(t)} <span class="en-opt">/ ${_escHtml(e)}</span>`
          : _escHtml(showTa ? (t || e) : (e || t));
        return `<div class="opt-item"><b>${optLabels[oi]}</b> ${txt}</div>`;
      }).join("");

      return `
        <div class="q-card">
          <div class="q-head">
            <span class="q-num">${qNo}.</span>
            <div class="q-text">
              ${showTa && qTa ? `<div class="q-ta">${_escHtml(qTa).replace(/\n/g, "<br>")}</div>` : ""}
              ${showEn && qEn && qEn !== qTa ? `<div class="q-en">${_escHtml(qEn).replace(/\n/g, "<br>")}</div>` : ""}
            </div>
          </div>
          ${diagHtml}
          <div class="opt-grid">${optsHtml}</div>
        </div>`;
    }).join("");

    win.document.write(`<!DOCTYPE html>
<html lang="ta">
<head>
<meta charset="utf-8">
<title>${_escHtml(p.titleTa)} — NMMS Question Paper</title>
<style>
  @page { size: A4 portrait; margin: 12mm 11mm; }
  * { box-sizing: border-box; }
  body { font-family: "Noto Sans Tamil", "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; font-size: 10.5pt; line-height: 1.42; }
  .hdr { border: 2px solid #0f294a; border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; background: #f8fafc; }
  .hdr-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px; margin-bottom: 6px; }
  .hdr-org { font-weight: 800; font-size: 10pt; color: #0f294a; }
  .hdr-title { font-weight: 900; font-size: 12pt; color: #1e3a8a; }
  .hdr-meta { display: flex; flex-wrap: wrap; gap: 14px; font-size: 9pt; font-weight: 700; color: #334155; }
  .stu-strip { display: grid; grid-template-columns: 1.6fr 1.1fr 0.8fr; gap: 10px; margin-top: 8px; padding-top: 7px; border-top: 1px dashed #94a3b8; font-size: 9pt; font-weight: 700; }
  .q-card { break-inside: avoid; page-break-inside: avoid; border-bottom: 1px solid #e2e8f0; padding: 7px 2px 8px; }
  .q-head { display: flex; gap: 7px; align-items: flex-start; }
  .q-num { font-weight: 900; color: #0f294a; min-width: 24px; }
  .q-ta { font-weight: 700; color: #0f172a; }
  .q-en { font-size: 9.5pt; color: #334155; margin-top: 2px; }
  .q-diag { margin: 6px 0 6px 26px; }
  .q-diag img { max-width: 280px; max-height: 165px; border: 1px solid #cbd5e1; border-radius: 4px; padding: 3px; background: #fff; }
  .opt-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 14px; margin: 5px 0 0 26px; font-size: 9.5pt; }
  .opt-item { padding: 1px 0; }
  .en-opt { color: #475569; font-size: 9pt; }
  .no-print { position: sticky; top: 0; background: #0f294a; color: #fff; padding: 8px 14px; display: flex; justify-content: space-between; align-items: center; gap: 10px; z-index: 10; }
  .no-print button { background: #22c55e; color: #fff; border: none; border-radius: 6px; padding: 7px 14px; font-weight: 800; cursor: pointer; font-size: 10pt; }
  @media print { .no-print { display: none !important; } }
</style>
</head>
<body>
  <div class="no-print">
    <span>📄 ${_escHtml(p.titleTa)} (${qs.length} வினாக்கள்) — அச்சிட அல்லது PDF-ஆகச் சேமிக்கவும்</span>
    <button onclick="window.print()">🖨️ அச்சிடு / Save as PDF</button>
  </div>
  <div class="hdr">
    <div class="hdr-top">
      <div class="hdr-org">பள்ளிக்கல்வித்துறை • முதன்மைக் கல்வி அலுவலகம், சிவகங்கை — NMMS பயிற்சித் தேர்வு</div>
      <div style="font-size:9pt;font-weight:800;color:#0f294a;">nmms.ceosvg.in</div>
    </div>
    <div class="hdr-title">${_escHtml(p.titleTa)}</div>
    <div class="hdr-meta">
      <span>📝 மொத்த வினாக்கள்: ${qs.length}</span>
      <span>⏱️ நேரம்: ${p.durationMin || qs.length} நிமிடம்</span>
      <span>📌 குறியீடு: ${_escHtml(p.code || p.id)}</span>
    </div>
    <div class="stu-strip">
      <div>மாணவர் பெயர்: ___________________________</div>
      <div>EMIS எண்: ___________________</div>
      <div>தேதி: ___/___/202__</div>
    </div>
  </div>
  ${rowsHtml}
</body>
</html>`);
    win.document.close();
    return true;
  }

  // 2. PRECISION-CALIBRATED SINGLE-PAGE A4 OMR ANSWER SHEET (4-Corner Fiducials)
  function printStandardOmrSheet(paperId, studentInfo) {
    const p = findPaperById(paperId);
    if (!p) return false;
    const win = window.open("", "_blank");
    if (!win) return false;

    const qCount = Math.min(90, (p.questions || []).length);
    const stuName = (studentInfo && studentInfo.name) ? studentInfo.name : "";
    const stuEmis = (studentInfo && studentInfo.emis) ? studentInfo.emis : "";
    const schoolName = (studentInfo && studentInfo.schoolName) ? studentInfo.schoolName : "";

    // Build exact SVG OMR grid so print geometry matches GRID normalized coordinates to sub-millimeter precision!
    // SVG inner fiducial box: fiducial centers at (40, 40) .. (760, 880) => width=720, height=840
    const F_X0 = 40, F_Y0 = 40, F_W = 720, F_H = 840;
    const fidSize = 24;
    const r = Math.round(GRID.bubbleRadiusU * F_W); // ~11px radius

    let svgParts = [];
    // Light outer guide border connecting fiducials (very faint so it never confuses scanner)
    svgParts.push(`<rect x="${F_X0}" y="${F_Y0}" width="${F_W}" height="${F_H}" fill="none" stroke="#e2e8f0" stroke-width="1"/>`);

    // Column dividers (very faint)
    svgParts.push(`<line x1="${F_X0 + Math.round(F_W * 0.345)}" y1="${F_Y0 + 12}" x2="${F_X0 + Math.round(F_W * 0.345)}" y2="${F_Y0 + F_H - 12}" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="4 4"/>`);
    svgParts.push(`<line x1="${F_X0 + Math.round(F_W * 0.675)}" y1="${F_Y0 + 12}" x2="${F_X0 + Math.round(F_W * 0.675)}" y2="${F_Y0 + F_H - 12}" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="4 4"/>`);

    // 4 Solid Black Corner Fiducial Squares (centered at F_X0/F_X0+F_W, F_Y0/F_Y0+F_H)
    const corners = [
      [F_X0, F_Y0],
      [F_X0 + F_W, F_Y0],
      [F_X0, F_Y0 + F_H],
      [F_X0 + F_W, F_Y0 + F_H]
    ];
    corners.forEach(([cx, cy]) => {
      svgParts.push(`<rect x="${cx - fidSize / 2}" y="${cy - fidSize / 2}" width="${fidSize}" height="${fidSize}" fill="#000000"/>`);
    });

    // Draw Bubbles for 1..qCount using exact GRID normalized coordinates
    for (let qi = 0; qi < qCount; qi++) {
      const col = Math.floor(qi / GRID.rowsPerCol);
      const row = qi % GRID.rowsPerCol;
      const v = GRID.topV + (row / (GRID.rowsPerCol - 1)) * (GRID.bottomV - GRID.topV);
      const cy = +(F_Y0 + v * F_H).toFixed(1);
      const qNumX = +(F_X0 + (GRID.colStartU[col] + 0.036) * F_W).toFixed(1);

      // Subtle alternating row band for human readability (very light gray so it does not affect darkness score)
      if (row % 2 === 1) {
        const bandX = +(F_X0 + (GRID.colStartU[col] - 0.008) * F_W).toFixed(1);
        svgParts.push(`<rect x="${bandX}" y="${(cy - 12.5).toFixed(1)}" width="${Math.round(F_W * 0.298)}" height="25" rx="3" fill="#f8fafc"/>`);
      }

      svgParts.push(`<text x="${qNumX}" y="${(cy + 4.5).toFixed(1)}" text-anchor="end" font-family="Arial,sans-serif" font-size="11.5" font-weight="700" fill="#0f172a">${qi + 1}.</text>`);

      for (let oi = 0; oi < 4; oi++) {
        const { u } = getBubbleNormalizedUV(qi, oi);
        const cx = +(F_X0 + u * F_W).toFixed(1);
        svgParts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff" stroke="#64748b" stroke-width="1.4"/>`);
        svgParts.push(`<text x="${cx}" y="${(cy + 3.8).toFixed(1)}" text-anchor="middle" font-family="Arial,sans-serif" font-size="9.5" font-weight="700" fill="#64748b">${oi + 1}</text>`);
      }
    }

    const omrSvg = `<svg viewBox="0 0 800 920" width="100%" style="display:block;max-width:740px;margin:0 auto;">${svgParts.join("")}</svg>`;

    win.document.write(`<!DOCTYPE html>
<html lang="ta">
<head>
<meta charset="utf-8">
<title>OMR Answer Sheet — ${_escHtml(p.titleTa)}</title>
<style>
  @page { size: A4 portrait; margin: 7mm 9mm; }
  * { box-sizing: border-box; }
  body { font-family: "Noto Sans Tamil", "Segoe UI", Arial, sans-serif; margin: 0; color: #0f172a; background: #fff; }
  .omr-page { max-width: 760px; margin: 0 auto; }
  .omr-hdr { border: 1.8px solid #0f294a; border-radius: 8px; padding: 7px 12px; margin-bottom: 6px; }
  .omr-top { display: flex; justify-content: space-between; align-items: center; font-size: 9pt; font-weight: 800; color: #0f294a; }
  .omr-paper { font-size: 10.5pt; font-weight: 900; color: #1e3a8a; margin: 2px 0 5px; }
  .omr-fields { display: grid; grid-template-columns: 1.5fr 1fr 0.7fr; gap: 8px; font-size: 8.5pt; font-weight: 700; color: #334155; }
  .omr-inst { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 5px; padding-top: 5px; border-top: 1px dashed #cbd5e1; font-size: 8pt; font-weight: 700; color: #475569; }
  .no-print { background: #0f294a; color: #fff; padding: 8px 14px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
  .no-print button { background: #22c55e; color: #fff; border: none; border-radius: 6px; padding: 7px 14px; font-weight: 800; cursor: pointer; }
  @media print { .no-print { display: none !important; } }
</style>
</head>
<body>
  <div class="no-print">
    <span>📋 NMMS OMR விடைத்தாள் (${qCount} வினாக்கள்) — 100% அளவில் A4 தாளில் அச்சிடவும்</span>
    <button onclick="window.print()">🖨️ OMR அச்சிடு / Save as PDF</button>
  </div>
  <div class="omr-page">
    <div class="omr-hdr">
      <div class="omr-top">
        <span>முதன்மைக் கல்வி அலுவலகம், சிவகங்கை — NMMS OMR விடைத்தாள்</span>
        <span>${qCount} வினாக்கள் • ID: ${_escHtml(p.id)}</span>
      </div>
      <div class="omr-paper">${_escHtml(p.titleTa)}</div>
      <div class="omr-fields">
        <div>மாணவர்: <b>${stuName ? _escHtml(stuName) : "_________________________"}</b></div>
        <div>EMIS: <b>${stuEmis ? _escHtml(stuEmis) : "________________"}</b></div>
        <div>தேதி: ___/___/202__</div>
      </div>
      ${schoolName ? `<div style="font-size:8pt;color:#475569;font-weight:700;margin-top:2px;">பள்ளி: ${_escHtml(schoolName)}</div>` : ""}
      <div class="omr-inst">
        <span>● கருப்பு/நீலப் பேனா அல்லது HB பென்சிலால் வட்டத்தை முழுமையாக நிரப்பவும்</span>
        <span>📷 4 கருப்பு மூலைச் சதுரங்களும் தெரியும்படி நேராகப் புகைப்படம் எடுக்கவும்</span>
      </div>
    </div>
    ${omrSvg}
  </div>
</body>
</html>`);
    win.document.close();
    return true;
  }

  // 3. ZERO-HARDWARE CLIENT-SIDE CANVAS OMR OPTICAL SCANNER
  function _findCornerFiducial(gray, W, H, x0, y0, x1, y1, darkThresh) {
    const winR = Math.max(4, Math.round(Math.min(W, H) * 0.011));
    const step = Math.max(2, Math.floor(winR / 2));
    let bestScore = -1, bestX = (x0 + x1) / 2, bestY = (y0 + y1) / 2;

    for (let y = y0 + winR; y <= y1 - winR; y += step) {
      for (let x = x0 + winR; x <= x1 - winR; x += step) {
        let darkCnt = 0, tot = 0;
        for (let dy = -winR; dy <= winR; dy += 2) {
          const rowOff = (y + dy) * W;
          for (let dx = -winR; dx <= winR; dx += 2) {
            tot++;
            if (gray[rowOff + x + dx] < darkThresh) darkCnt++;
          }
        }
        const innerRatio = darkCnt / Math.max(1, tot);
        if (innerRatio < 0.58) continue;

        // Check outer ring is lighter (quiet zone around black fiducial square)
        const outR = Math.round(winR * 1.9);
        let lightRing = 0, ringTot = 0;
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          const rx = Math.round(x + Math.cos(ang) * outR);
          const ry = Math.round(y + Math.sin(ang) * outR);
          if (rx >= 0 && rx < W && ry >= 0 && ry < H) {
            ringTot++;
            if (gray[ry * W + rx] > darkThresh + 22) lightRing++;
          }
        }
        const ringRatio = lightRing / Math.max(1, ringTot);
        const score = innerRatio * 0.65 + ringRatio * 0.35;
        if (score > bestScore && ringRatio >= 0.45) {
          bestScore = score;
          bestX = x;
          bestY = y;
        }
      }
    }

    if (bestScore < 0.62) return null;

    // Refine exact centroid of dark pixels in neighborhood
    const refR = Math.round(winR * 1.6);
    let sx = 0, sy = 0, cnt = 0;
    for (let y = Math.max(0, bestY - refR); y <= Math.min(H - 1, bestY + refR); y++) {
      const rowOff = y * W;
      for (let x = Math.max(0, bestX - refR); x <= Math.min(W - 1, bestX + refR); x++) {
        if (gray[rowOff + x] < darkThresh) {
          sx += x; sy += y; cnt++;
        }
      }
    }
    return cnt > 10 ? { x: sx / cnt, y: sy / cnt, score: bestScore } : { x: bestX, y: bestY, score: bestScore };
  }

  function _bilinearMap(u, v, TL, TR, BL, BR) {
    const topX = TL.x + (TR.x - TL.x) * u;
    const topY = TL.y + (TR.y - TL.y) * u;
    const botX = BL.x + (BR.x - BL.x) * u;
    const botY = BL.y + (BR.y - BL.y) * u;
    return {
      x: topX + (botX - topX) * v,
      y: topY + (botY - topY) * v
    };
  }

  function _sampleBubbleDarkness(gray, W, H, cx, cy, rad) {
    const r = Math.max(3, Math.round(rad));
    const r2 = r * r;
    let sum = 0, cnt = 0;
    const yMin = Math.max(0, Math.round(cy - r));
    const yMax = Math.min(H - 1, Math.round(cy + r));
    const xMin = Math.max(0, Math.round(cx - r));
    const xMax = Math.min(W - 1, Math.round(cx + r));
    for (let y = yMin; y <= yMax; y++) {
      const dy = y - cy;
      const rowOff = y * W;
      for (let x = xMin; x <= xMax; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= r2) {
          sum += (255 - gray[rowOff + x]); // higher = darker
          cnt++;
        }
      }
    }
    return cnt ? (sum / cnt) : 0;
  }

  function scanOmrPhotoFile(file, qCount, previewCanvasEl) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error("புகைப்படம் தேர்ந்தெடுக்கப்படவில்லை."));
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          URL.revokeObjectURL(url);
          const maxDim = 1350;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const W = Math.max(320, Math.round(img.width * scale));
          const H = Math.max(320, Math.round(img.height * scale));

          const off = document.createElement("canvas");
          off.width = W;
          off.height = H;
          const ctx = off.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, W, H);
          const imgData = ctx.getImageData(0, 0, W, H).data;

          // Build grayscale luminance array + histogram for adaptive darkness threshold
          const gray = new Uint8Array(W * H);
          const hist = new Uint32Array(256);
          for (let i = 0, p = 0; i < imgData.length; i += 4, p++) {
            const g = (imgData[i] * 77 + imgData[i + 1] * 150 + imgData[i + 2] * 29) >> 8;
            gray[p] = g;
            hist[g]++;
          }
          // Compute 12th percentile darkness threshold for robust fiducial detection in varied lighting
          const targetPx = Math.floor(W * H * 0.10);
          let acc = 0, p10 = 75;
          for (let v = 0; v < 256; v++) {
            acc += hist[v];
            if (acc >= targetPx) { p10 = v; break; }
          }
          const darkThresh = Math.min(135, Math.max(55, p10 + 28));

          // Detect 4 corner fiducials in outer quadrants (header occupies top ~16% of printed sheet)
          const TL = _findCornerFiducial(gray, W, H, 0, Math.floor(H * 0.08), Math.floor(W * 0.32), Math.floor(H * 0.42), darkThresh);
          const TR = _findCornerFiducial(gray, W, H, Math.floor(W * 0.68), Math.floor(H * 0.08), W - 1, Math.floor(H * 0.42), darkThresh);
          const BL = _findCornerFiducial(gray, W, H, 0, Math.floor(H * 0.64), Math.floor(W * 0.32), H - 1, darkThresh);
          const BR = _findCornerFiducial(gray, W, H, Math.floor(W * 0.68), Math.floor(H * 0.64), W - 1, H - 1, darkThresh);

          let cTL = TL, cTR = TR, cBL = BL, cBR = BR;
          const foundCnt = [TL, TR, BL, BR].filter(Boolean).length;

          // Reconstruct 1 missing corner via parallelogram geometry if 3 corners found
          if (foundCnt === 3) {
            if (!cTL) cTL = { x: cTR.x + cBL.x - cBR.x, y: cTR.y + cBL.y - cBR.y };
            if (!cTR) cTR = { x: cTL.x + cBR.x - cBL.x, y: cTL.y + cBR.y - cBL.y };
            if (!cBL) cBL = { x: cTL.x + cBR.x - cTR.x, y: cTL.y + cBR.y - cTR.y };
            if (!cBR) cBR = { x: cTR.x + cBL.x - cTL.x, y: cTR.y + cBL.y - cTL.y };
          }
          const fiducialsFound = foundCnt >= 3;

          // Fallback proportional bounding box if photo was cropped tightly without fiducials
          if (!fiducialsFound) {
            cTL = { x: W * 0.06, y: H * 0.18 };
            cTR = { x: W * 0.94, y: H * 0.18 };
            cBL = { x: W * 0.06, y: H * 0.95 };
            cBR = { x: W * 0.94, y: H * 0.95 };
          }

          const gridW = Math.hypot(cTR.x - cTL.x, cTR.y - cTL.y);
          const coreRad = Math.max(3, gridW * GRID.bubbleRadiusU * 0.66);

          const answers = new Array(qCount).fill(-1);
          const statuses = new Array(qCount).fill("blank");
          const bubbleCoords = [];

          let okCount = 0, warnCount = 0, blankCount = 0;

          for (let qi = 0; qi < qCount; qi++) {
            const scores = [];
            const pts = [];
            for (let oi = 0; oi < 4; oi++) {
              const { u, v } = getBubbleNormalizedUV(qi, oi);
              const pt = _bilinearMap(u, v, cTL, cTR, cBL, cBR);
              pts.push(pt);
              scores.push(_sampleBubbleDarkness(gray, W, H, pt.x, pt.y, coreRad));
            }
            bubbleCoords.push(pts);

            const sorted = scores.map((val, idx) => ({ val, idx })).sort((a, b) => b.val - a.val);
            const best = sorted[0];
            const second = sorted[1];
            const baseline = (sorted[2].val + sorted[3].val) / 2;
            const deltaAboveBase = best.val - baseline;
            const deltaOverSecond = best.val - second.val;

            if (deltaAboveBase >= 22 && deltaOverSecond >= 14) {
              answers[qi] = best.idx;
              statuses[qi] = "ok";
              okCount++;
            } else if (deltaAboveBase >= 16) {
              // Either light fill or double-mark — pick darkest and flag amber for 1-click user check
              answers[qi] = best.idx;
              statuses[qi] = "warn";
              warnCount++;
            } else {
              answers[qi] = -1;
              statuses[qi] = "blank";
              blankCount++;
            }
          }

          // Render annotated visual verification preview on previewCanvasEl
          if (previewCanvasEl) {
            previewCanvasEl.width = W;
            previewCanvasEl.height = H;
            const pctx = previewCanvasEl.getContext("2d");
            pctx.drawImage(off, 0, 0);

            // Draw fiducial frame & corners
            pctx.strokeStyle = fiducialsFound ? "#06b6d4" : "#f59e0b";
            pctx.lineWidth = Math.max(2, W * 0.0028);
            pctx.beginPath();
            pctx.moveTo(cTL.x, cTL.y); pctx.lineTo(cTR.x, cTR.y);
            pctx.lineTo(cBR.x, cBR.y); pctx.lineTo(cBL.x, cBL.y);
            pctx.closePath();
            pctx.stroke();

            [cTL, cTR, cBL, cBR].forEach(c => {
              pctx.fillStyle = fiducialsFound ? "#06b6d4" : "#f59e0b";
              pctx.beginPath();
              pctx.arc(c.x, c.y, Math.max(5, W * 0.007), 0, Math.PI * 2);
              pctx.fill();
            });

            // Draw detected bubbles
            const drawR = Math.max(5, gridW * GRID.bubbleRadiusU * 1.05);
            for (let qi = 0; qi < qCount; qi++) {
              const ans = answers[qi];
              if (ans < 0) continue;
              const pt = bubbleCoords[qi][ans];
              pctx.strokeStyle = statuses[qi] === "ok" ? "#16a34a" : "#f59e0b";
              pctx.lineWidth = Math.max(2.2, W * 0.003);
              pctx.beginPath();
              pctx.arc(pt.x, pt.y, drawR, 0, Math.PI * 2);
              pctx.stroke();
            }
          }

          resolve({
            answers,
            statuses,
            fiducialsFound,
            foundCorners: foundCnt,
            okCount,
            warnCount,
            blankCount
          });
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("புகைப்படத்தைப் படிக்க முடியவில்லை. தெளிவான JPG/PNG படத்தைப் பதிவேற்றவும்."));
      };
      img.src = url;
    });
  }

  // 4. EVALUATE OMR ANSWERS AGAINST OFFICIAL KEY
  function evaluateAnswers(paper, answers, cutoff) {
    const qs = (paper && Array.isArray(paper.questions)) ? paper.questions : [];
    let score = 0, matScore = 0, matTot = 0, satScore = 0, satTot = 0;
    let mScore = 0, mTot = 0, sciScore = 0, sciTot = 0, socScore = 0, socTot = 0;
    let attempted = 0;

    qs.forEach((q, i) => {
      const chosen = answers[i];
      if (chosen !== null && chosen !== undefined && chosen >= 0) attempted++;
      const ok = (chosen !== null && chosen !== undefined && chosen >= 0) && (
        (Array.isArray(q.altAns) && q.altAns.length) ? q.altAns.includes(chosen) : (chosen === q.ans)
      );
      if (ok) score++;
      const isMat = (q.paper || paper.paper || "").toUpperCase() === "MAT";
      if (isMat) { matTot++; if (ok) matScore++; }
      else { satTot++; if (ok) satScore++; }
      if (q.subject === "Maths") { mTot++; if (ok) mScore++; }
      else if (q.subject === "Science") { sciTot++; if (ok) sciScore++; }
      else if (q.subject === "Social") { socTot++; if (ok) socScore++; }
    });

    const total = qs.length || 1;
    const pct = Math.round((score / total) * 100);
    const passed = pct >= (cutoff || 40);
    return {
      score, total, attempted, pct, passed,
      matScore, matTot, satScore, satTot,
      mScore, mTot, sciScore, sciTot, socScore, socTot
    };
  }

  window.NMMS_OMR = {
    GRID,
    getAllPapersCatalog,
    findPaperById,
    getBubbleNormalizedUV,
    printQuestionPaper,
    printStandardOmrSheet,
    scanOmrPhotoFile,
    evaluateAnswers
  };
})();
