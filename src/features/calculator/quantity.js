// Unit & Quantity Converter from unitrix2/panel index.html @ a359ba4
// ===================== UNIT & QUANTITY CONVERTER =====================
// Quantity rule (tender note: "paid as per actual size multiplied by unit rate"):
//   equivalent quantity = pieces x (area of one piece / area of one standard unit)
const QC_UNITS = {
  mm: { f: 1, name: "Millimetre" },
  cm: { f: 10, name: "Centimetre" },
  m: { f: 1000, name: "Metre" },
  inch: { f: 25.4, name: "Inch" },
  ft: { f: 304.8, name: "Foot" },
  px: { f: 25.4 / 96, name: "Pixel (96 dpi)" },
};
const QC_SQFT_MM2 = 304.8 * 304.8; // 92,903.04 mm2
const QC_SHAPES = {
  rect: "Rectangle",
  circle: "Circle",
  triangle: "Triangle",
  ellipse: "Ellipse",
};
const QC_DEFAULT_ITEMS = [
  {
    id: "dest",
    name: "Destination Board Sticker",
    w: 1220,
    h: 153,
    unit: "Numbers",
    rate: 73.55,
    boq: 37145,
  },
  {
    id: "panel",
    name: "Panel Board Sticker",
    w: 1220,
    h: 457,
    unit: "Numbers",
    rate: 181.08,
    boq: 2376,
  },
  {
    id: "coach",
    name: "Coach Indication / Triangular Number Plate",
    w: 320,
    h: 250,
    unit: "Numbers",
    rate: 44.13,
    boq: 12381,
  },
  {
    id: "bio",
    name: "Bio Toilet Sticker",
    w: 230,
    h: 315,
    unit: "Numbers",
    rate: 9.6,
    boq: 22968,
  },
  {
    id: "aware",
    name: "Other Awareness Sticker",
    w: 225,
    h: 150,
    unit: "Numbers",
    rate: 7.16,
    boq: 22968,
  },
  {
    id: "led",
    name: "LED Backlit Wall Poster (per sq ft)",
    w: 0,
    h: 0,
    unit: "Sq Feet",
    rate: 545.85,
    boq: 60,
  },
];
const QC_KEY = "panel_new_qc_v1",
  QC_ROWS_KEY = "panel_new_qc_rows";
let qc = {
  items: [],
  form: {
    item: "dest",
    label: "",
    orderType: "new",
    shape: "rect",
    circleBy: "diameter",
    unit: "mm",
    a: "1220",
    b: "153",
    pieces: "1",
    basis: "actual",
    rate: null,
  },
  tender: { pct: 0, dir: "below" },
  gst: { mode: "off", pct: 18 },
  roundRate: true,
  rows: [],
  itemsOpen: false,
  conv: { cat: "length", val: "1000", unit: "mm" },
};

// ---------- helpers ----------
const qcR2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
function qcNum(v) {
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}
function qcFmt(n, d) {
  if (!isFinite(n)) return "—";
  return Number(n).toLocaleString("en-IN", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}
function qcMoney(n) {
  return "₹ " + qcFmt(n, 2);
}
function qcQty(n) {
  if (!isFinite(n)) return "—";
  const a = Math.abs(n);
  const d = a >= 100 ? 2 : a >= 1 ? 3 : 4;
  return qcFmt(n, d);
}
function qcItem(id) {
  return qc.items.find((i) => i.id === id) || qc.items[0];
}
function qcStdArea(it) {
  return it.unit === "Sq Feet" ? QC_SQFT_MM2 : qcNum(it.w) * qcNum(it.h);
}
function qcStdText(it) {
  if (it.unit === "Sq Feet") return "1 sq ft";
  return qcFmt(qcNum(it.w), 0) + " × " + qcFmt(qcNum(it.h), 0) + " mm";
}
function qcSignedPct() {
  return (
    (qc.tender.dir === "below" ? -1 : 1) * Math.max(0, qcNum(qc.tender.pct))
  );
}
function qcEffRate(base) {
  const v = base * (1 + qcSignedPct() / 100);
  return qc.roundRate ? qcR2(v) : v;
}
function qcTenderText() {
  const p = Math.max(0, qcNum(qc.tender.pct));
  return p === 0
    ? "At par (no adjustment)"
    : qcFmt(p, 2) +
        "% " +
        (qc.tender.dir === "below" ? "below" : "above") +
        " the department rate";
}

// ---------- persistence ----------
function qcSanItem(it, i) {
  return {
    id: String(it.id || "i" + Date.now() + i),
    name: String(it.name || "Item"),
    w: Math.max(0, qcNum(it.w)),
    h: Math.max(0, qcNum(it.h)),
    unit: it.unit === "Sq Feet" ? "Sq Feet" : "Numbers",
    rate: Math.max(0, qcNum(it.rate)),
    boq: Math.max(0, qcNum(it.boq)),
  };
}
function qcSanRow(r) {
  const name = String(r.name || "Item");
  return {
    itemId: String(r.itemId || ""),
    name,
    itemType: String(r.itemType || name),
    unit: String(r.unit || "Numbers"),
    shape: String(r.shape || "Rectangle"),
    sizeText: String(r.sizeText || ""),
    pieces: Math.max(0, qcNum(r.pieces)),
    area: Math.max(0, qcNum(r.area)),
    std: Math.max(1e-9, qcNum(r.std) || 1),
    rateBase: Math.max(0, qcNum(r.rateBase)),
    orderType: r.orderType === "warranty" ? "warranty" : "new",
  };
}
function qcLoad() {
  try {
    const o = JSON.parse(localStorage.getItem(QC_KEY) || "null");
    if (o) {
      if (Array.isArray(o.items) && o.items.length)
        qc.items = o.items.map(qcSanItem);
      if (o.form) Object.assign(qc.form, o.form);
      if (o.tender) Object.assign(qc.tender, o.tender);
      if (o.gst) Object.assign(qc.gst, o.gst);
      if (o.roundRate !== undefined) qc.roundRate = !!o.roundRate;
      if (o.conv) Object.assign(qc.conv, o.conv);
    }
    const r = JSON.parse(localStorage.getItem(QC_ROWS_KEY) || "null");
    if (Array.isArray(r)) qc.rows = r.map(qcSanRow);
  } catch (e) {}
  if (!qc.items.length) qc.items = QC_DEFAULT_ITEMS.map(qcSanItem);
  qcFixForm();
}
function qcFixForm() {
  const f = qc.form;
  if (!qc.items.some((i) => i.id === f.item)) f.item = qc.items[0].id;
  if (!QC_UNITS[f.unit]) f.unit = "mm";
  if (!QC_SHAPES[f.shape]) f.shape = "rect";
  if (f.circleBy !== "radius") f.circleBy = "diameter";
  if (f.basis !== "box") f.basis = "actual";
  if (typeof f.label !== "string") f.label = "";
  if (f.orderType !== "warranty") f.orderType = "new";
  if (f.rate !== null && isNaN(parseFloat(f.rate))) f.rate = null;
  if (!QC_UNITS[qc.conv.unit] && !/^sq /.test(qc.conv.unit))
    qc.conv.unit = "mm";
  if (qc.tender.dir !== "above") qc.tender.dir = "below";
  if (["off", "incl", "add"].indexOf(qc.gst.mode) < 0) qc.gst.mode = "off";
}
function qcSave() {
  qcPersist();
}
function qcPersist() {
  if (window.__skipSave) return;
  try {
    localStorage.setItem(
      QC_KEY,
      JSON.stringify({
        items: qc.items,
        form: qc.form,
        tender: qc.tender,
        gst: qc.gst,
        roundRate: qc.roundRate,
        conv: qc.conv,
      }),
    );
    localStorage.setItem(QC_ROWS_KEY, JSON.stringify(qc.rows));
  } catch (e) {
    showToast("Storage unavailable", true);
  }
}
function getQcData() {
  return {
    version: "1.0",
    type: "quantity_converter",
    items: qc.items,
    form: qc.form,
    conv: qc.conv,
    tender: qc.tender,
    gst: qc.gst,
    roundRate: qc.roundRate,
    rows: qc.rows,
  };
}
function applyQcImport(d) {
  if (!d) return;
  if (Array.isArray(d.items) && d.items.length)
    qc.items = d.items.map(qcSanItem);
  if (d.form) Object.assign(qc.form, d.form);
  if (d.conv) Object.assign(qc.conv, d.conv);
  if (d.tender) Object.assign(qc.tender, d.tender);
  if (d.gst) Object.assign(qc.gst, d.gst);
  if (d.roundRate !== undefined) qc.roundRate = !!d.roundRate;
  if (Array.isArray(d.rows)) qc.rows = d.rows.map(qcSanRow);
  qcFixForm();
  qcSave();
  qcRenderAll();
}
qcLoad();

// ---------- core calculation ----------
function qcCompute(f) {
  const it = qcItem(f.item),
    k = QC_UNITS[f.unit].f;
  const A = qcNum(f.a),
    B = qcNum(f.b);
  let area = 0,
    box = 0,
    w = 0,
    h = 0,
    sizeText = "";
  const u = f.unit;
  if (f.shape === "rect") {
    area = A * B * k * k;
    box = area;
    w = A * k;
    h = B * k;
    sizeText =
      qcFmt(A, 4).replace(/\.?0+$/, "") +
      " × " +
      qcFmt(B, 4).replace(/\.?0+$/, "") +
      " " +
      u;
  } else if (f.shape === "circle") {
    const d = (f.circleBy === "radius" ? A * 2 : A) * k;
    area = (Math.PI * d * d) / 4;
    box = d * d;
    w = d;
    h = d;
    sizeText =
      "Ø " + qcFmt(d / k, 4).replace(/\.?0+$/, "") + " " + u + " (circle)";
  } else if (f.shape === "triangle") {
    area = 0.5 * A * B * k * k;
    box = A * B * k * k;
    w = A * k;
    h = B * k;
    sizeText =
      "base " +
      qcFmt(A, 4).replace(/\.?0+$/, "") +
      " × height " +
      qcFmt(B, 4).replace(/\.?0+$/, "") +
      " " +
      u;
  } else {
    area = (Math.PI / 4) * A * B * k * k;
    box = A * B * k * k;
    w = A * k;
    h = B * k;
    sizeText =
      qcFmt(A, 4).replace(/\.?0+$/, "") +
      " × " +
      qcFmt(B, 4).replace(/\.?0+$/, "") +
      " " +
      u +
      " (ellipse)";
  }
  const used = f.basis === "box" ? box : area;
  const std = qcStdArea(it);
  const pieces = Math.max(0, qcNum(f.pieces));
  const valid = used > 0 && std > 0;
  const perPiece = valid ? used / std : 0;
  const total = perPiece * pieces;
  const rateBase =
    f.rate !== null && f.rate !== "" && !isNaN(parseFloat(f.rate))
      ? Math.max(0, parseFloat(f.rate))
      : it.rate;
  const rateEff = qcEffRate(rateBase);
  return {
    it,
    valid,
    area,
    box,
    used,
    std,
    perPiece,
    total,
    pieces,
    piecesPerUnit: valid ? std / used : 0,
    rateBase,
    rateEff,
    amount: qcR2(total * rateEff),
    w,
    h,
    sizeText,
    shapeName: QC_SHAPES[f.shape],
    label: String(f.label || "").trim(),
  };
}

// ---------- calculator form ----------
const QC_SHAPE_SVG = {
  rect: '<svg viewBox="0 0 26 20" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="22" height="14" rx="1.5"/></svg>',
  circle:
    '<svg viewBox="0 0 26 20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="13" cy="10" r="8"/></svg>',
  triangle:
    '<svg viewBox="0 0 26 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M13 2 L24 18 H2 Z"/></svg>',
  ellipse:
    '<svg viewBox="0 0 26 20" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="13" cy="10" rx="11" ry="7"/></svg>',
};
function qcStep(eid, val, min, step, oninput, ph) {
  return awStepRaw(eid, val, min, step, oninput, ph);
}
function qcRenderForm() {
  const host = document.getElementById("qc-form-card");
  if (!host) return;
  const f = qc.form,
    it = qcItem(f.item);
  const unitKeys = Object.keys(QC_UNITS);
  const itemList = qc.items.map((i) => ({
    label: i.name,
    sub:
      qcStdText(i) +
      " · ₹ " +
      qcFmt(i.rate, 2) +
      " / " +
      (i.unit === "Sq Feet" ? "sq ft" : "number"),
  }));
  const itemIdx = Math.max(
    0,
    qc.items.findIndex((i) => i.id === f.item),
  );
  const unitList = unitKeys.map((k) => ({ label: k, sub: QC_UNITS[k].name }));
  let la = "Length",
    lb = "Width";
  if (f.shape === "circle") {
    la = f.circleBy === "radius" ? "Radius" : "Diameter";
    lb = "";
  } else if (f.shape === "triangle") {
    la = "Base";
    lb = "Height";
  } else if (f.shape === "ellipse") {
    la = "Major axis (width)";
    lb = "Minor axis (height)";
  }
  const rateVal = f.rate !== null && f.rate !== "" ? f.rate : it.rate;
  const edited = f.rate !== null && qcNum(f.rate) !== it.rate;
  host.innerHTML =
    '<div class="ctitle"><span class="cti">1</span>Calculator</div><div class="qc-stack">' +
    awF(
      "Item",
      '<div class="aw-cs">' +
        cSelectHTML("qc:item", itemList, itemIdx, "📦", "Select item") +
        "</div>",
    ) +
    '<div class="qc-note">Standard unit for this item: <b>' +
    esc(qcStdText(it)) +
    "</b> = <b>1 " +
    (it.unit === "Sq Feet" ? "sq ft" : "number") +
    "</b>" +
    (it.unit === "Sq Feet" ? " (billed by area)" : "") +
    "</div>" +
    awF(
      'Sticker name / label <span style="font-weight:500;text-transform:none;letter-spacing:0">(optional)</span>',
      '<input type="text" id="qc_label" value="' +
        esc(f.label) +
        '" maxlength="80" placeholder="e.g. ' +
        esc(it.name) +
        ' - Coach S1" oninput="qcSetForm(\'label\',this.value)">',
    ) +
    '<div class="qc-mini">Useful when you have several different sizes of the same item — this name is what shows in the estimate.</div>' +
    awF(
      "Order Type",
      awSeg([
        {
          t: "New Order",
          on: f.orderType !== "warranty",
          js: "qcSetForm('orderType','new')",
        },
        {
          t: "Warranty Replacement",
          on: f.orderType === "warranty",
          js: "qcSetForm('orderType','warranty')",
        },
      ]),
    ) +
    awF(
      "Shape",
      '<div class="qc-shapes">' +
        Object.keys(QC_SHAPES)
          .map(
            (k) =>
              '<button type="button" class="qc-shape' +
              (f.shape === k ? " on" : "") +
              "\" onclick=\"qcSetForm('shape','" +
              k +
              "',true)\">" +
              QC_SHAPE_SVG[k] +
              QC_SHAPES[k] +
              "</button>",
          )
          .join("") +
        "</div>",
    ) +
    '<div class="aw-g ' +
    (f.shape === "circle" ? "aw-g2" : "aw-g3") +
    '">' +
    awF(
      "Unit",
      '<div class="aw-cs aw-cs-unit">' +
        cSelectHTML(
          "qc:unit",
          unitList,
          unitKeys.indexOf(f.unit),
          "📐",
          "Unit",
        ) +
        "</div>",
    ) +
    awF(la, qcStep("qc_a", esc(f.a), 0, 1, "qcSetNum('a',this.value)")) +
    (f.shape === "circle"
      ? ""
      : awF(lb, qcStep("qc_b", esc(f.b), 0, 1, "qcSetNum('b',this.value)"))) +
    "</div>" +
    (f.shape === "circle"
      ? '<div class="aw-f"><label>Circle size given as</label>' +
        awSeg([
          {
            t: "Diameter",
            on: f.circleBy !== "radius",
            js: "qcSetForm('circleBy','diameter',true)",
          },
          {
            t: "Radius",
            on: f.circleBy === "radius",
            js: "qcSetForm('circleBy','radius',true)",
          },
        ]) +
        "</div>"
      : "") +
    '<div class="aw-g aw-g2">' +
    awF(
      "Number of pieces",
      qcStep("qc_pieces", esc(f.pieces), 0, 1, "qcSetNum('pieces',this.value)"),
    ) +
    (f.shape === "rect"
      ? "<div></div>"
      : awF(
          "Billing basis",
          awSeg([
            {
              t: "Actual area",
              on: f.basis !== "box",
              js: "qcSetForm('basis','actual',true)",
            },
            {
              t: "Bounding box",
              on: f.basis === "box",
              js: "qcSetForm('basis','box',true)",
            },
          ]),
        )) +
    "</div>" +
    (f.shape === "rect"
      ? ""
      : '<div class="qc-mini">' +
        (f.basis === "box"
          ? "Bounding box = the rectangle needed to cut this shape (material actually used)."
          : "Actual area = the true area of the shape (e.g. π × r² for a circle).") +
        "</div>") +
    '<div class="qc-rate-row">' +
    awF(
      "Departmental rate (₹ per " +
        (it.unit === "Sq Feet" ? "sq ft" : "number") +
        ")",
      qcStep("qc_rate", esc(rateVal), 0, 0.01, "qcSetNum('rate',this.value)"),
    ) +
    (edited
      ? '<button type="button" class="qc-link" onclick="qcResetRate()">Reset to ₹ ' +
        qcFmt(it.rate, 2) +
        "</button>"
      : '<span class="qc-mini" style="padding-bottom:7px">default</span>') +
    "</div>" +
    '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn btn-p" onclick="qcAddRow()"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg><span>Add to estimate</span></button>' +
    '<button type="button" class="btn btn-s" onclick="qcResetForm()"><span>Reset form</span></button></div>' +
    "</div>";
  qcUpdateResult();
}
function qcSetNum(k, v) {
  qc.form[k] = k === "rate" && v === "" ? null : v;
  if (k === "rate") qcRefreshRateLink();
  qcUpdateResult();
  qcSave();
}
function qcRefreshRateLink() {
  /* the reset link refreshes on the next full render */
}
function qcSetForm(k, v, rerender) {
  qc.form[k] = v;
  if (rerender) qcRenderForm();
  else qcUpdateResult();
  qcSave();
}
function qcResetRate() {
  qc.form.rate = null;
  qcRenderForm();
  qcSave();
}
function qcResetForm() {
  const it = qcItem(qc.form.item);
  qc.form = Object.assign(qc.form, {
    shape: "rect",
    circleBy: "diameter",
    basis: "actual",
    rate: null,
    pieces: "1",
    unit: "mm",
    a: it.unit === "Sq Feet" ? "304.8" : String(it.w),
    b: it.unit === "Sq Feet" ? "304.8" : String(it.h),
  });
  qcRenderForm();
  qcSave();
}
function qcPick(which, idx) {
  if (which === "qc:item") {
    const it = qc.items[idx];
    if (!it) return;
    qc.form.item = it.id;
    qc.form.rate = null;
    qc.form.label = "";
  } else if (which === "qc:unit") {
    const nu = Object.keys(QC_UNITS)[idx],
      ou = qc.form.unit;
    if (nu && nu !== ou) {
      const r = QC_UNITS[ou].f / QC_UNITS[nu].f;
      const cv = (v) => {
        const n = parseFloat(v);
        return isNaN(n) ? v : String(Math.round(n * r * 10000) / 10000);
      };
      qc.form.a = cv(qc.form.a);
      qc.form.b = cv(qc.form.b);
      qc.form.unit = nu;
    }
  }
  qcRenderForm();
  qcSave();
}

// ---------- result panel ----------
function qcVisualSVG(c) {
  const stdW = c.it.unit === "Sq Feet" ? 304.8 : qcNum(c.it.w),
    stdH = c.it.unit === "Sq Feet" ? 304.8 : qcNum(c.it.h);
  const mw = Math.max(stdW, c.w),
    mh = Math.max(stdH, c.h);
  if (!(mw > 0 && mh > 0)) return "";
  const sc = Math.min(300 / mw, 110 / mh),
    x0 = 8,
    y0 = 8;
  const W = Math.max(mw * sc + 16, 250),
    H = mh * sc + 30;
  let shape = "";
  const pw = c.w * sc,
    ph = c.h * sc;
  if (c.shape === "circle" || c.shapeName === "Circle")
    shape =
      '<circle cx="' +
      (x0 + pw / 2) +
      '" cy="' +
      (y0 + ph / 2) +
      '" r="' +
      pw / 2 +
      '"';
  else if (c.shapeName === "Ellipse")
    shape =
      '<ellipse cx="' +
      (x0 + pw / 2) +
      '" cy="' +
      (y0 + ph / 2) +
      '" rx="' +
      pw / 2 +
      '" ry="' +
      ph / 2 +
      '"';
  else if (c.shapeName === "Triangle")
    shape =
      '<path d="M' +
      (x0 + pw / 2) +
      " " +
      y0 +
      " L" +
      (x0 + pw) +
      " " +
      (y0 + ph) +
      " L" +
      x0 +
      " " +
      (y0 + ph) +
      ' Z"';
  else
    shape =
      '<rect x="' +
      x0 +
      '" y="' +
      y0 +
      '" width="' +
      pw +
      '" height="' +
      ph +
      '"';
  return (
    '<svg width="' +
    W +
    '" height="' +
    H +
    '" viewBox="0 0 ' +
    W +
    " " +
    H +
    '">' +
    '<rect x="' +
    x0 +
    '" y="' +
    y0 +
    '" width="' +
    stdW * sc +
    '" height="' +
    stdH * sc +
    '" fill="#ffffff" stroke="#6b7280" stroke-dasharray="5 4" stroke-width="1.4"/>' +
    shape +
    ' fill="rgba(255,87,51,.55)" stroke="#d94a2b" stroke-width="1.6"/>' +
    '<text x="' +
    x0 +
    '" y="' +
    (H - 5) +
    '" font-size="9.5" fill="#555" font-family="Arial">dashed = 1 standard unit · filled = your piece</text></svg>'
  );
}
function qcUpdateResult() {
  const host = document.getElementById("qc-result-card");
  if (!host) return;
  const c = qcCompute(qc.form),
    unitName = c.it.unit === "Sq Feet" ? "sq ft" : "numbers";
  let h = '<div class="ctitle"><span class="cti">2</span>Result</div>';
  if (!c.valid) {
    h +=
      '<div class="qc-empty">Enter the size (greater than 0) to see the equivalent quantity.</div>';
    host.innerHTML = h;
    return;
  }
  const pct = c.perPiece * 100;
  h +=
    '<div class="qc-stack"><div class="qc-hero"><div class="qc-hero-lab">Equivalent quantity</div>' +
    '<div class="qc-hero-val">' +
    qcQty(c.total) +
    "<small>" +
    unitName +
    "</small></div>" +
    '<div class="qc-hero-sub">' +
    qcFmt(c.pieces, 0) +
    " piece" +
    (c.pieces === 1 ? "" : "s") +
    " × " +
    qcQty(c.perPiece) +
    " per piece</div></div>" +
    '<div class="qc-note">' +
    (c.perPiece >= 1
      ? "One <b>" +
        esc(c.sizeText) +
        "</b> piece equals <b>" +
        qcQty(c.perPiece) +
        " standard units</b> (" +
        qcFmt(pct, 2) +
        "% of one unit of " +
        esc(qcStdText(c.it)) +
        ")."
      : "One <b>" +
        esc(c.sizeText) +
        "</b> piece is <b>" +
        qcFmt(pct, pct < 1 ? 4 : 2) +
        "%</b> of one standard unit, so <b>" +
        qcFmt(c.piecesPerUnit, c.piecesPerUnit >= 100 ? 1 : 3).replace(
          /\.?0+$/,
          "",
        ) +
        " such piece" +
        (Math.abs(c.piecesPerUnit - 1) < 1e-9 ? "" : "s") +
        "</b> make <b>1 standard unit</b> (" +
        esc(qcStdText(c.it)) +
        ").") +
    "</div>" +
    '<div class="qc-vis">' +
    qcVisualSVG(c) +
    "</div>" +
    '<div class="qc-kv">' +
    '<div class="sep">Size</div><div class="k">Area of one piece (' +
    (qc.form.basis === "box" && qc.form.shape !== "rect"
      ? "bounding box"
      : "actual") +
    ')</div><div class="v">' +
    qcFmt(c.used, 2) +
    " mm² · " +
    qcFmt(c.used / 100, 2) +
    " cm² · " +
    qcFmt(c.used / QC_SQFT_MM2, 4) +
    " sq ft</div>" +
    '<div class="k">Standard unit area</div><div class="v">' +
    qcFmt(c.std, 2) +
    " mm²</div>" +
    '<div class="k">Whole units needed (rounded up)</div><div class="v">' +
    qcFmt(Math.ceil(c.total - 1e-9), 0) +
    "</div>" +
    (c.it.boq > 0
      ? '<div class="k">Share of tender (BOQ) quantity ' +
        qcFmt(c.it.boq, 0) +
        '</div><div class="v">' +
        qcFmt((c.total / c.it.boq) * 100, 3) +
        "%</div>"
      : "") +
    '<div class="sep">Cost</div><div class="k">Departmental rate (per ' +
    (c.it.unit === "Sq Feet" ? "sq ft" : "number") +
    ')</div><div class="v">' +
    qcMoney(c.rateBase) +
    "</div>" +
    '<div class="k">Tender adjustment</div><div class="v">' +
    esc(qcTenderText()) +
    "</div>" +
    '<div class="k">Accepted rate <small style="font-weight:500">(after tender %)</small></div><div class="v hl">' +
    qcMoney(c.rateEff) +
    "</div>" +
    '<div class="k"><b>Amount</b> (' +
    qcQty(c.total) +
    " × " +
    qcFmt(c.rateEff, 2) +
    ')</div><div class="v hl" style="font-size:14px">' +
    qcMoney(c.amount) +
    "</div>" +
    "</div></div>";
  host.innerHTML = h;
}

// ---------- tender & tax card ----------
function qcRenderTender() {
  const host = document.getElementById("qc-tender-card");
  if (!host) return;
  const t = qc.tender,
    g = qc.gst;
  const mult = 1 + qcSignedPct() / 100;
  host.innerHTML =
    '<div class="ctitle"><span class="cti">3</span>Tender Rate &amp; Tax</div><div class="qc-stack">' +
    '<div class="aw-g aw-g2">' +
    awF(
      "Tender quoted (%)",
      awStepRaw(
        "qc_tpct",
        esc(t.pct),
        0,
        0.01,
        "qcSetTender('pct',this.value)",
      ),
    ) +
    awF(
      "Compared to the department rate",
      awSeg([
        { t: "Below", on: t.dir === "below", js: "qcSetTender('dir','below')" },
        { t: "Above", on: t.dir === "above", js: "qcSetTender('dir','above')" },
      ]),
    ) +
    "</div>" +
    '<div class="qc-note" id="qc-tender-note">' +
    esc(qcTenderText()) +
    " — every rate is multiplied by <b>" +
    mult.toFixed(4) +
    "</b>.</div>" +
    awToggleLabel(
      qc.roundRate,
      "qcSetRound(this.checked)",
      "Round rates to 2 decimals: ON",
      "Round rates to 2 decimals: OFF",
      "Round the adjusted rate to paise before multiplying by quantity",
    ) +
    '<div class="aw-g aw-g2">' +
    awF(
      "GST handling",
      awSeg([
        { t: "Off", on: g.mode === "off", js: "qcSetGst('mode','off')" },
        { t: "In rate", on: g.mode === "incl", js: "qcSetGst('mode','incl')" },
        { t: "Add on top", on: g.mode === "add", js: "qcSetGst('mode','add')" },
      ]),
    ) +
    awF(
      "GST rate (%)",
      awStepRaw("qc_gst", esc(g.pct), 0, 0.5, "qcSetGst('pct',this.value)"),
    ) +
    "</div>" +
    '<div class="qc-mini">"In rate" splits the GST out of the total (rates already include GST, as in the BOQ). "Add on top" adds GST to the total.</div>' +
    "</div>";
}
function qcSetTender(k, v) {
  qc.tender[k] = k === "pct" ? Math.max(0, qcNum(v)) : v;
  if (k === "dir") qcRenderTender();
  const n = document.getElementById("qc-tender-note");
  if (n)
    n.innerHTML =
      esc(qcTenderText()) +
      " — every rate is multiplied by <b>" +
      (1 + qcSignedPct() / 100).toFixed(4) +
      "</b>.";
  qcUpdateResult();
  qcUpdateEstimate();
  qcRenderItems();
  qcSave();
}
function qcSetRound(v) {
  qc.roundRate = !!v;
  qcRenderTender();
  qcUpdateResult();
  qcUpdateEstimate();
  qcRenderItems();
  qcSave();
}
function qcSetGst(k, v) {
  qc.gst[k] = k === "pct" ? Math.max(0, qcNum(v)) : v;
  if (k === "mode") qcRenderTender();
  qcUpdateEstimate();
  qcSave();
}

// ---------- quick unit converter ----------
const QC_LEN = { mm: 1, cm: 10, m: 1000, inch: 25.4, ft: 304.8, px: 25.4 / 96 };
const QC_AREA = {
  "sq mm": 1,
  "sq cm": 100,
  "sq m": 1e6,
  "sq inch": 645.16,
  "sq ft": QC_SQFT_MM2,
  "sq yd": 836127.36,
};
function qcRenderConv() {
  const host = document.getElementById("qc-conv-card");
  if (!host) return;
  const c = qc.conv,
    tbl = c.cat === "area" ? QC_AREA : QC_LEN;
  if (!tbl[c.unit]) c.unit = Object.keys(tbl)[0];
  host.innerHTML =
    '<div class="ctitle"><span class="cti">4</span>Quick Unit Converter</div><div class="qc-stack">' +
    awSeg([
      { t: "Length", on: c.cat !== "area", js: "qcSetConv('cat','length')" },
      { t: "Area", on: c.cat === "area", js: "qcSetConv('cat','area')" },
    ]) +
    '<div class="aw-g aw-g2">' +
    awF(
      "Value",
      awStepRaw("qc_cv", esc(c.val), 0, 1, "qcSetConv('val',this.value,true)"),
    ) +
    awF(
      "From unit",
      '<select class="custom-select" onchange="qcSetConv(\'unit\',this.value)">' +
        Object.keys(tbl)
          .map(
            (k) =>
              '<option value="' +
              k +
              '"' +
              (k === c.unit ? " selected" : "") +
              ">" +
              k +
              "</option>",
          )
          .join("") +
        "</select>",
    ) +
    "</div>" +
    '<div class="qc-conv-out" id="qc-conv-out"></div></div>';
  qcUpdateConv();
}
function qcUpdateConv() {
  const out = document.getElementById("qc-conv-out");
  if (!out) return;
  const c = qc.conv,
    tbl = c.cat === "area" ? QC_AREA : QC_LEN,
    base = qcNum(c.val) * tbl[c.unit];
  out.innerHTML = Object.keys(tbl)
    .map(
      (k) =>
        "<div><span>" +
        k +
        "</span><b>" +
        qcFmt(base / tbl[k], Math.abs(base / tbl[k]) >= 1000 ? 2 : 4)
          .replace(/(\.\d*?)0+$/, "$1")
          .replace(/\.$/, "") +
        "</b></div>",
    )
    .join("");
}
function qcSetConv(k, v, noRender) {
  qc.conv[k] = v;
  if (k === "cat") {
    qc.conv.unit = v === "area" ? "sq ft" : "mm";
    qc.conv.val = "1";
  }
  if (k === "unit" || k === "cat") qcRenderConv();
  else qcUpdateConv();
  qcSave();
}

// ---------- estimate table ----------
function qcRowCalc(r) {
  const qty = r.std > 0 ? (r.pieces * r.area) / r.std : 0;
  const eff = qcEffRate(r.rateBase);
  return { qty, eff, amt: qcR2(qty * eff), deptAmt: qcR2(qty * r.rateBase) };
}
function qcTotals() {
  let sub = 0,
    deptSub = 0;
  const byType = {
    new: { sub: 0, deptSub: 0 },
    warranty: { sub: 0, deptSub: 0 },
  };
  qc.rows.forEach((r) => {
    const c = qcRowCalc(r);
    sub += c.amt;
    deptSub += c.deptAmt;
    const b = r.orderType === "warranty" ? byType.warranty : byType.new;
    b.sub += c.amt;
    b.deptSub += c.deptAmt;
  });
  sub = qcR2(sub);
  deptSub = qcR2(deptSub);
  byType.new.sub = qcR2(byType.new.sub);
  byType.new.deptSub = qcR2(byType.new.deptSub);
  byType.warranty.sub = qcR2(byType.warranty.sub);
  byType.warranty.deptSub = qcR2(byType.warranty.deptSub);
  const diff = qcR2(deptSub - sub); // positive = accepted rate saves money, negative = costs more
  const g = qc.gst,
    gp = Math.max(0, qcNum(g.pct));
  let gstAmt = 0,
    taxable = sub,
    grand = sub;
  if (g.mode === "incl") {
    taxable = qcR2(sub / (1 + gp / 100));
    gstAmt = qcR2(sub - taxable);
    grand = sub;
  } else if (g.mode === "add") {
    gstAmt = qcR2((sub * gp) / 100);
    grand = qcR2(sub + gstAmt);
  }
  return {
    sub,
    deptSub,
    diff,
    gstAmt,
    taxable,
    grand,
    mode: g.mode,
    gp,
    byType,
  };
}
function qcRenderEstimate() {
  const host = document.getElementById("qc-est-card");
  if (!host) return;
  const has = qc.rows.length > 0;
  host.innerHTML =
    '<div class="ctitle" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><span style="display:flex;align-items:center;gap:9px"><span class="cti">5</span>Estimate <span class="qc-badge" id="qc-est-count">' +
    qc.rows.length +
    " item" +
    (qc.rows.length === 1 ? "" : "s") +
    "</span></span>" +
    '<div class="qc-exp"><button type="button" class="btn btn-s" onclick="qcExportXlsx()" ' +
    (has ? "" : "disabled") +
    "><span>Excel (.xlsx)</span></button>" +
    '<button type="button" class="btn btn-s" onclick="qcExportPDF()" ' +
    (has ? "" : "disabled") +
    "><span>PDF</span></button>" +
    '<button type="button" class="btn btn-s" onclick="qcExportCSV()" ' +
    (has ? "" : "disabled") +
    "><span>CSV</span></button>" +
    '<button type="button" class="btn btn-s" onclick="qcCopy()" ' +
    (has ? "" : "disabled") +
    "><span>Copy</span></button>" +
    '<button type="button" class="btn btn-s" onclick="qcClearRows()" ' +
    (has ? "" : "disabled") +
    "><span>Clear all</span></button></div></div>" +
    (has
      ? '<div class="qc-tbl-wrap"><table class="qc-tbl"><thead><tr><th>SN</th><th>Item</th><th>Order Type</th><th>Size</th><th class="num">Pieces</th><th class="num">Equivalent qty</th><th>Unit</th><th class="num">Departmental Rate ₹</th><th class="num">Accepted Rate ₹</th><th class="num qc-dept-col">Amount at Departmental Rate ₹</th><th class="num">Amount at Accepted Rate ₹</th><th></th></tr></thead><tbody>' +
        qc.rows
          .map(
            (r, i) =>
              "<tr><td>" +
              (i + 1) +
              '</td><td class="item"><input type="text" class="qc-name-edit" value="' +
              esc(r.name) +
              '" maxlength="80" title="Rename this row" oninput="qcRowSet(' +
              i +
              ",'name',this.value)\"><small>" +
              esc(
                r.itemType !== r.name ? r.itemType + " · " + r.shape : r.shape,
              ) +
              "</small></td>" +
              "<td>" +
              awSeg([
                {
                  t: "New",
                  on: r.orderType !== "warranty",
                  js: "qcRowSet(" + i + ",'orderType','new')",
                },
                {
                  t: "Warranty",
                  on: r.orderType === "warranty",
                  js: "qcRowSet(" + i + ",'orderType','warranty')",
                },
              ]) +
              "</td>" +
              "<td>" +
              esc(r.sizeText) +
              "</td>" +
              '<td class="num"><input type="number" min="0" step="1" value="' +
              r.pieces +
              '" oninput="qcRowSet(' +
              i +
              ",'pieces',this.value)\"></td>" +
              '<td class="num" id="qc-q' +
              i +
              '"></td><td>' +
              (r.unit === "Sq Feet" ? "sq ft" : "numbers") +
              "</td>" +
              '<td class="num"><input type="number" min="0" step="0.01" value="' +
              r.rateBase +
              '" oninput="qcRowSet(' +
              i +
              ",'rateBase',this.value)\"></td>" +
              '<td class="num" id="qc-e' +
              i +
              '"></td><td class="num qc-dept-col" id="qc-da' +
              i +
              '"></td><td class="num" id="qc-a' +
              i +
              '"><b></b></td>' +
              '<td><button type="button" class="qc-del" title="Remove" onclick="qcDelRow(' +
              i +
              ')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></td></tr>',
          )
          .join("") +
        '</tbody><tfoot id="qc-foot"></tfoot></table></div>'
      : '<div class="qc-empty">No items yet. Use the calculator above and click <b>Add to estimate</b>.</div>');
  qcUpdateEstimate();
}
function qcUpdateEstimate() {
  const cnt = document.getElementById("qc-est-count");
  if (cnt)
    cnt.textContent =
      qc.rows.length + " item" + (qc.rows.length === 1 ? "" : "s");
  qc.rows.forEach((r, i) => {
    const c = qcRowCalc(r);
    const q = document.getElementById("qc-q" + i),
      e = document.getElementById("qc-e" + i),
      a = document.getElementById("qc-a" + i),
      da = document.getElementById("qc-da" + i);
    if (q) q.textContent = qcQty(c.qty);
    if (e) e.textContent = qcFmt(c.eff, 2);
    if (da) da.textContent = qcFmt(c.deptAmt, 2);
    if (a) a.innerHTML = "<b>" + qcFmt(c.amt, 2) + "</b>";
  });
  const foot = document.getElementById("qc-foot");
  if (!foot) return;
  const T = qcTotals();
  const diffUp = T.diff >= 0; // Departmental sub-total higher than Accepted -> accepted rate is a saving
  // 12 columns: SN,Item,Order Type,Size,Pieces,EquivQty,Unit,DeptRate,AcceptedRate,DeptAmount,Amount,(delete).
  // Rows with two values (Dept sub-total + Accepted sub-total) use colspan=9 then two value cells.
  // Rows with a single value (taxable/GST/grand total, which sit under the Amount column) use colspan=10.
  const mixedOrder = T.byType.new.sub > 0 && T.byType.warranty.sub > 0;
  let h = "";
  if (mixedOrder) {
    h +=
      '<tr><td colspan="9" style="text-align:right;font-weight:600">New Order — sub-total</td><td class="num qc-dept-col" style="font-weight:600">' +
      qcFmt(T.byType.new.deptSub, 2) +
      '</td><td class="num" style="font-weight:600">' +
      qcFmt(T.byType.new.sub, 2) +
      "</td><td></td></tr>";
    h +=
      '<tr><td colspan="9" style="text-align:right;font-weight:600">Warranty Replacement — sub-total</td><td class="num qc-dept-col" style="font-weight:600">' +
      qcFmt(T.byType.warranty.deptSub, 2) +
      '</td><td class="num" style="font-weight:600">' +
      qcFmt(T.byType.warranty.sub, 2) +
      "</td><td></td></tr>";
  }
  h +=
    '<tr><td colspan="9" style="text-align:right">Sub-total</td>' +
    '<td class="num qc-dept-col">' +
    qcFmt(T.deptSub, 2) +
    '</td><td class="num">' +
    qcFmt(T.sub, 2) +
    "</td><td></td></tr>" +
    '<tr class="qc-diff-row"><td colspan="9" style="text-align:right">Difference <small>(Departmental − Accepted)</small></td>' +
    '<td colspan="2" class="num ' +
    (diffUp ? "qc-save" : "qc-extra") +
    '">' +
    (diffUp ? "▼ Saving ₹ " : "▲ Over ₹ ") +
    qcFmt(Math.abs(T.diff), 2) +
    " <small>(" +
    qcFmt(T.deptSub ? (Math.abs(T.diff) / T.deptSub) * 100 : 0, 2) +
    "%)</small></td><td></td></tr>";
  if (T.mode === "incl")
    h +=
      '<tr><td colspan="10" style="text-align:right;font-weight:600">of which taxable value</td><td class="num" style="font-weight:600">' +
      qcFmt(T.taxable, 2) +
      '</td><td></td></tr><tr><td colspan="10" style="text-align:right;font-weight:600">of which GST @ ' +
      qcFmt(T.gp, 2) +
      '%</td><td class="num" style="font-weight:600">' +
      qcFmt(T.gstAmt, 2) +
      '</td><td></td></tr><tr class="grand"><td colspan="10" style="text-align:right">Total (including GST)</td><td class="num">₹ ' +
      qcFmt(T.grand, 2) +
      "</td><td></td></tr>";
  else if (T.mode === "add")
    h +=
      '<tr><td colspan="10" style="text-align:right">GST @ ' +
      qcFmt(T.gp, 2) +
      '%</td><td class="num">' +
      qcFmt(T.gstAmt, 2) +
      '</td><td></td></tr><tr class="grand"><td colspan="10" style="text-align:right">Grand total</td><td class="num">₹ ' +
      qcFmt(T.grand, 2) +
      "</td><td></td></tr>";
  else
    h +=
      '<tr class="grand"><td colspan="10" style="text-align:right">Grand total</td><td class="num">₹ ' +
      qcFmt(T.grand, 2) +
      "</td><td></td></tr>";
  foot.innerHTML = h;
}
function qcAddRow() {
  const c = qcCompute(qc.form);
  if (!c.valid) {
    showToast("Enter a size greater than 0 first", true);
    return;
  }
  if (c.pieces <= 0) {
    showToast("Number of pieces must be greater than 0", true);
    return;
  }
  qc.rows.push(
    qcSanRow({
      itemId: c.it.id,
      name: c.label || c.it.name,
      itemType: c.it.name,
      unit: c.it.unit,
      shape:
        c.shapeName +
        (qc.form.shape !== "rect"
          ? " · " + (qc.form.basis === "box" ? "bounding box" : "actual area")
          : ""),
      sizeText: c.sizeText,
      pieces: c.pieces,
      area: c.used,
      std: c.std,
      rateBase: c.rateBase,
      orderType: qc.form.orderType,
    }),
  );
  qcRenderEstimate();
  qcSave();
  showToast("Added to the estimate");
}
function qcDelRow(i) {
  qc.rows.splice(i, 1);
  qcRenderEstimate();
  qcSave();
}
function qcRowSet(i, k, v) {
  const r = qc.rows[i];
  if (!r) return;
  if (k === "name") r[k] = String(v || "").trim() || r.itemType;
  else if (k === "orderType") {
    r[k] = v === "warranty" ? "warranty" : "new";
    qcRenderEstimate();
    qcSave();
    return;
  } else r[k] = Math.max(0, qcNum(v));
  qcUpdateEstimate();
  qcSave();
}
async function qcClearRows() {
  if (!qc.rows.length) return;
  if (
    !(await bridge.ask(
      "Remove all " + qc.rows.length + " item(s) from the estimate?",
    ))
  )
    return;
  qc.rows = [];
  qcRenderEstimate();
  qcSave();
}

// ---------- items / rates editor ----------
function qcRenderItems() {
  const host = document.getElementById("qc-items-card");
  if (!host) return;
  const open = qc.itemsOpen;
  let h =
    '<div class="ctitle" style="justify-content:space-between;cursor:pointer" onclick="qcToggleItems()"><span style="display:flex;align-items:center;gap:9px"><span class="cti">6</span>Items, Standard Sizes &amp; Departmental Rates <span class="qc-mini">' +
    qc.items.length +
    " items · from the tender specification</span></span>" +
    '<span class="aw-chev" style="pointer-events:none"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(' +
    (open ? 180 : 0) +
    'deg)"><polyline points="6 9 12 15 18 9"/></svg></span></div>';
  if (open) {
    h +=
      '<div class="qc-note" style="margin-bottom:8px">Edit a standard size or rate and every new calculation uses it. Use <b>Sq Feet</b> for items billed by area (no fixed size). Default values come from the tender BOQ.</div>' +
      '<div style="overflow:auto"><div class="qc-items-grid"><div class="h">Item name</div><div class="h">Std width (mm)</div><div class="h">Std height (mm)</div><div class="h">Departmental Rate ₹</div><div class="h">BOQ qty</div><div class="h">Billed in</div><div></div>' +
      qc.items
        .map(
          (i) =>
            '<input type="text" value="' +
            esc(i.name) +
            '" oninput="qcItemSet(\'' +
            i.id +
            "','name',this.value)\">" +
            '<input type="number" min="0" step="1" value="' +
            i.w +
            '"' +
            (i.unit === "Sq Feet" ? " disabled" : "") +
            " oninput=\"qcItemSet('" +
            i.id +
            "','w',this.value)\">" +
            '<input type="number" min="0" step="1" value="' +
            i.h +
            '"' +
            (i.unit === "Sq Feet" ? " disabled" : "") +
            " oninput=\"qcItemSet('" +
            i.id +
            "','h',this.value)\">" +
            '<input type="number" min="0" step="0.01" value="' +
            i.rate +
            '" oninput="qcItemSet(\'' +
            i.id +
            "','rate',this.value)\">" +
            '<input type="number" min="0" step="1" value="' +
            i.boq +
            '" oninput="qcItemSet(\'' +
            i.id +
            "','boq',this.value)\">" +
            '<select class="custom-select" onchange="qcItemSet(\'' +
            i.id +
            "','unit',this.value,true)\"><option value=\"Numbers\"" +
            (i.unit === "Numbers" ? " selected" : "") +
            '>Numbers</option><option value="Sq Feet"' +
            (i.unit === "Sq Feet" ? " selected" : "") +
            ">Sq Feet</option></select>" +
            '<button type="button" class="qc-del" title="Delete item" onclick="qcDelItem(\'' +
            i.id +
            '\')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>',
        )
        .join("") +
      "</div></div>" +
      '<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><button type="button" class="btn btn-s" onclick="qcAddItem()"><span>+ Add custom item</span></button><button type="button" class="btn btn-s" onclick="qcResetItems()"><span>Reset to tender defaults</span></button></div>' +
      '<div class="qc-mini" style="margin-top:8px">Accepted rate after the tender adjustment: ' +
      qc.items
        .map(
          (i) =>
            esc(i.name.split(" ")[0]) + " ₹ " + qcFmt(qcEffRate(i.rate), 2),
        )
        .join(" · ") +
      "</div>";
  }
  host.innerHTML = h;
}
function qcToggleItems() {
  qc.itemsOpen = !qc.itemsOpen;
  qcRenderItems();
}
function qcItemSet(id, k, v, rerender) {
  const it = qc.items.find((i) => i.id === id);
  if (!it) return;
  if (k === "name") it.name = String(v);
  else if (k === "unit") it.unit = v === "Sq Feet" ? "Sq Feet" : "Numbers";
  else it[k] = Math.max(0, qcNum(v));
  if (rerender) qcRenderItems();
  _debounced(
    "qcitem",
    () => {
      qcRenderForm();
    },
    300,
  );
  qcSave();
}
function qcAddItem() {
  qc.items.push(
    qcSanItem(
      {
        id: "c" + Date.now(),
        name: "Custom item",
        w: 100,
        h: 100,
        unit: "Numbers",
        rate: 0,
        boq: 0,
      },
      qc.items.length,
    ),
  );
  qcRenderItems();
  qcRenderForm();
  qcSave();
}
async function qcDelItem(id) {
  if (qc.items.length <= 1) {
    showToast("At least one item is required", true);
    return;
  }
  if (
    !(await bridge.ask(
      "Delete this item? Rows already in the estimate keep their values.",
    ))
  )
    return;
  qc.items = qc.items.filter((i) => i.id !== id);
  qcFixForm();
  qcRenderItems();
  qcRenderForm();
  qcSave();
}
async function qcResetItems() {
  if (
    !(await bridge.ask(
      "Reset all items, sizes and rates to the tender defaults? Custom items will be removed.",
    ))
  )
    return;
  qc.items = QC_DEFAULT_ITEMS.map(qcSanItem);
  qcFixForm();
  qc.form.rate = null;
  qcRenderItems();
  qcRenderForm();
  qcSave();
}

function qcRenderAll() {
  qcRenderForm();
  qcRenderTender();
  qcRenderConv();
  qcRenderEstimate();
  qcRenderItems();
}
