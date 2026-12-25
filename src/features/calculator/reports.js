// Unit & Quantity Converter from unitrix2/panel index.html @ a359ba4
// ---------- exports ----------
function qcReport() {
  const T = qcTotals();
  const rows = qc.rows.map((r, i) => {
    const c = qcRowCalc(r);
    return {
      sn: i + 1,
      name: r.name,
      itemType: r.itemType,
      orderType:
        r.orderType === "warranty" ? "Warranty Replacement" : "New Order",
      shape: r.shape,
      size: r.sizeText,
      pieces: r.pieces,
      area: r.area,
      std: r.std,
      qty: c.qty,
      unit: r.unit === "Sq Feet" ? "sq ft" : "numbers",
      base: r.rateBase,
      eff: c.eff,
      amt: c.amt,
      deptAmt: c.deptAmt,
    };
  });
  const d = new Date();
  const stamp =
    String(d.getDate()).padStart(2, "0") +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    d.getFullYear();
  return { rows, T, stamp, tender: qcTenderText(), signed: qcSignedPct() };
}

// minimal .xlsx writer (no external library)
function qcX(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function qcColName(n) {
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
let _qcCrcT = null;
function qcCrc32(buf) {
  if (!_qcCrcT) {
    _qcCrcT = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      _qcCrcT[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++)
    c = _qcCrcT[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function qcZip(files) {
  const enc = new TextEncoder(),
    chunks = [],
    central = [];
  let offset = 0;
  files.forEach((f) => {
    const name = enc.encode(f.name),
      data = enc.encode(f.text),
      crc = qcCrc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);
    lh.setUint16(4, 20, true);
    lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true);
    lh.setUint16(10, 0, true);
    lh.setUint16(12, 33, true);
    lh.setUint32(14, crc, true);
    lh.setUint32(18, data.length, true);
    lh.setUint32(22, data.length, true);
    lh.setUint16(26, name.length, true);
    lh.setUint16(28, 0, true);
    chunks.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true);
    ch.setUint16(4, 20, true);
    ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true);
    ch.setUint16(12, 0, true);
    ch.setUint16(14, 33, true);
    ch.setUint32(16, crc, true);
    ch.setUint32(20, data.length, true);
    ch.setUint32(24, data.length, true);
    ch.setUint16(28, name.length, true);
    ch.setUint16(30, 0, true);
    ch.setUint16(32, 0, true);
    ch.setUint16(34, 0, true);
    ch.setUint16(36, 0, true);
    ch.setUint32(38, 0, true);
    ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + data.length;
  });
  let csize = 0;
  central.forEach((c) => {
    csize += c.length;
  });
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, csize, true);
  end.setUint32(16, offset, true);
  const all = chunks.concat(central, [new Uint8Array(end.buffer)]);
  let total = 0;
  all.forEach((a) => {
    total += a.length;
  });
  const out = new Uint8Array(total);
  let p = 0;
  all.forEach((a) => {
    out.set(a, p);
    p += a.length;
  });
  return out;
}
function qcBuildXlsx() {
  const R = qcReport(),
    n = R.rows.length;
  const cS = (ref, t, st) =>
    '<c r="' +
    ref +
    '" s="' +
    st +
    '" t="inlineStr"><is><t xml:space="preserve">' +
    qcX(t) +
    "</t></is></c>";
  const cN = (ref, v, st) =>
    '<c r="' + ref + '" s="' + st + '"><v>' + v + "</v></c>";
  const cF = (ref, f, v, st) =>
    '<c r="' +
    ref +
    '" s="' +
    st +
    '"><f>' +
    qcX(f) +
    "</f><v>" +
    v +
    "</v></c>";
  const cE = (ref, st) => '<c r="' + ref + '" s="' + st + '"/>';
  const rnd = qc.roundRate;
  const first = 6,
    last = first + n - 1;
  let rows = "";
  rows +=
    '<row r="1" ht="24" customHeight="1">' +
    cS("A1", "Quantity & Cost Estimate", 1) +
    "</row>";
  rows +=
    '<row r="2">' +
    cS(
      "A2",
      "Generated on " +
        R.stamp +
        " · equivalent quantity = pieces × (area of one piece ÷ area of one standard unit)",
      9,
    ) +
    "</row>";
  rows +=
    '<row r="3">' +
    cS("A3", "Tender adjustment (%)", 7) +
    cE("B3", 7) +
    cN("C3", R.signed, 10) +
    cS(
      "D3",
      R.tender +
        "   (negative = below, positive = above — edit C3 to recalculate)",
      9,
    ) +
    "</row>";
  const heads = [
    "SN",
    "Item (label / type)",
    "Shape",
    "Size entered",
    "Pieces",
    "Area per piece (mm²)",
    "Standard unit area (mm²)",
    "Equivalent quantity",
    "Unit",
    "Departmental Rate (₹)",
    "Accepted Rate (₹)",
    "Amount at Departmental Rate (₹)",
    "Amount at Accepted Rate (₹)",
  ];
  rows +=
    '<row r="5" ht="32" customHeight="1">' +
    heads.map((t, i) => cS(qcColName(i + 1) + "5", t, 2)).join("") +
    "</row>";
  R.rows.forEach((r, i) => {
    const rr = first + i;
    let itemCell =
      r.itemType && r.itemType !== r.name
        ? r.name + " (" + r.itemType + ")"
        : r.name;
    if (r.orderType === "Warranty Replacement")
      itemCell += " — Warranty Replacement";
    rows +=
      '<row r="' +
      rr +
      '">' +
      cN("A" + rr, r.sn, 4) +
      cS("B" + rr, itemCell, 3) +
      cS("C" + rr, r.shape, 3) +
      cS("D" + rr, r.size, 3) +
      cN("E" + rr, r.pieces, 4) +
      cN("F" + rr, r.area, 6) +
      cN("G" + rr, r.std, 6) +
      cF("H" + rr, "E" + rr + "*F" + rr + "/G" + rr, r.qty, 5) +
      cS("I" + rr, r.unit, 3) +
      cN("J" + rr, r.base, 6) +
      cF(
        "K" + rr,
        rnd ? "ROUND(J" + rr + "*(1+$C$3/100),2)" : "J" + rr + "*(1+$C$3/100)",
        r.eff,
        6,
      ) +
      cF("L" + rr, "ROUND(H" + rr + "*J" + rr + ",2)", r.deptAmt, 6) +
      cF("M" + rr, "ROUND(H" + rr + "*K" + rr + ",2)", r.amt, 6) +
      "</row>";
  });
  let cur = last + 1;
  const band = (rr, label, col, formula, val) => {
    let s = '<row r="' + rr + '">' + cS("A" + rr, label, 7);
    const target = Object.keys({ L: 0, M: 0 }).indexOf(col) >= 0 ? col : "M";
    for (let c = 2; c <= 13; c++) {
      const cn = qcColName(c);
      s +=
        cn === target
          ? formula
            ? cF(cn + rr, formula, val, 8)
            : cN(cn + rr, val, 8)
          : cE(cn + rr, 7);
    }
    return s + "</row>";
  };
  const T = R.T,
    g = qc.gst;
  const deptSumRef = "L" + cur,
    sumRef = "M" + cur;
  rows += '<row r="' + cur + '">' + cS("A" + cur, "Sub-total", 7);
  for (let c = 2; c <= 10; c++) rows += cE(qcColName(c) + cur, 7);
  rows +=
    cF("L" + cur, n ? "SUM(L" + first + ":L" + last + ")" : "", T.deptSub, 8) +
    cF("M" + cur, n ? "SUM(M" + first + ":M" + last + ")" : "", T.sub, 8) +
    "</row>";
  rows +=
    '<row r="' +
    (cur + 1) +
    '">' +
    cS("A" + (cur + 1), "Difference (Departmental − Accepted)", 7);
  for (let c = 2; c <= 10; c++) rows += cE(qcColName(c) + (cur + 1), 7);
  rows +=
    cE("L" + (cur + 1), 7) +
    cF("M" + (cur + 1), deptSumRef + "-" + sumRef, T.diff, 8) +
    "</row>";
  cur += 1;
  if (T.mode === "incl") {
    rows += band(
      cur + 1,
      "of which taxable value",
      "M",
      "ROUND(" + sumRef + "/(1+" + T.gp + "/100),2)",
      T.taxable,
    );
    rows += band(
      cur + 2,
      "of which GST @ " + T.gp + "%",
      "M",
      "ROUND(" + sumRef + "-M" + (cur + 1) + ",2)",
      T.gstAmt,
    );
    rows += band(cur + 3, "Total (including GST)", "M", sumRef, T.grand);
    cur += 3;
  } else if (T.mode === "add") {
    rows += band(
      cur + 1,
      "GST @ " + T.gp + "%",
      "M",
      "ROUND(" + sumRef + "*" + T.gp + "/100,2)",
      T.gstAmt,
    );
    rows += band(
      cur + 2,
      "Grand total",
      "M",
      sumRef + "+M" + (cur + 1),
      T.grand,
    );
    cur += 2;
  } else {
    rows += band(cur + 1, "Grand total", "M", sumRef, T.grand);
    cur += 1;
  }
  const dim = "A1:M" + cur;
  const sheet1 =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="' +
    dim +
    '"/>' +
    '<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/>' +
    '<cols><col min="1" max="1" width="6" customWidth="1"/><col min="2" max="2" width="40" customWidth="1"/><col min="3" max="3" width="22" customWidth="1"/><col min="4" max="4" width="30" customWidth="1"/><col min="5" max="5" width="9" customWidth="1"/><col min="6" max="7" width="17" customWidth="1"/><col min="8" max="8" width="14" customWidth="1"/><col min="9" max="9" width="10" customWidth="1"/><col min="10" max="11" width="14" customWidth="1"/><col min="12" max="13" width="19" customWidth="1"/></cols>' +
    "<sheetData>" +
    rows +
    "</sheetData></worksheet>";
  // sheet 2: rates & sizes
  let r2 =
    '<row r="1" ht="30" customHeight="1">' +
    [
      "Item",
      "Std width (mm)",
      "Std height (mm)",
      "Billed in",
      "Departmental Rate (₹)",
      "Accepted Rate (₹)",
      "BOQ quantity",
      "BOQ amount at Departmental Rate (₹)",
      "BOQ amount at Accepted Rate (₹)",
    ]
      .map((t, i) => cS(qcColName(i + 1) + "1", t, 2))
      .join("") +
    "</row>";
  qc.items.forEach((it, i) => {
    const rr = i + 2;
    r2 +=
      '<row r="' +
      rr +
      '">' +
      cS("A" + rr, it.name, 3) +
      cN("B" + rr, it.unit === "Sq Feet" ? 0 : it.w, 4) +
      cN("C" + rr, it.unit === "Sq Feet" ? 0 : it.h, 4) +
      cS("D" + rr, it.unit === "Sq Feet" ? "Sq Feet" : "Numbers", 3) +
      cN("E" + rr, it.rate, 6) +
      cF(
        "F" + rr,
        rnd
          ? "ROUND(E" + rr + "*(1+Estimate!$C$3/100),2)"
          : "E" + rr + "*(1+Estimate!$C$3/100)",
        qcEffRate(it.rate),
        6,
      ) +
      cN("G" + rr, it.boq, 4) +
      cF(
        "H" + rr,
        "ROUND(G" + rr + "*E" + rr + ",2)",
        qcR2(it.boq * it.rate),
        6,
      ) +
      cF(
        "I" + rr,
        "ROUND(G" + rr + "*F" + rr + ",2)",
        qcR2(it.boq * qcEffRate(it.rate)),
        6,
      ) +
      "</row>";
  });
  const sheet2 =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="18"/>' +
    '<cols><col min="1" max="1" width="44" customWidth="1"/><col min="2" max="3" width="15" customWidth="1"/><col min="4" max="4" width="11" customWidth="1"/><col min="5" max="6" width="15" customWidth="1"/><col min="7" max="7" width="14" customWidth="1"/><col min="8" max="9" width="22" customWidth="1"/></cols><sheetData>' +
    r2 +
    "</sheetData></worksheet>";
  const styles =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="0.0000"/></numFmts>' +
    '<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="15"/><color rgb="FF1F2937"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF6B7280"/><name val="Calibri"/></font></fonts>' +
    '<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F2937"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF3F4F6"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF3C4"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD1D5DB"/></left><right style="thin"><color rgb="FFD1D5DB"/></right><top style="thin"><color rgb="FFD1D5DB"/></top><bottom style="thin"><color rgb="FFD1D5DB"/></bottom><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="11">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>' +
    '<xf numFmtId="4" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>' +
    '<xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>' +
    '<xf numFmtId="4" fontId="3" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>' +
    '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="2" fontId="3" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>' +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const files = [
    {
      name: "[Content_Types].xml",
      text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    },
    {
      name: "_rels/.rels",
      text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    },
    {
      name: "xl/workbook.xml",
      text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Estimate" sheetId="1" r:id="rId1"/><sheet name="Rates and Sizes" sheetId="2" r:id="rId2"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>',
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    },
    { name: "xl/styles.xml", text: styles },
    { name: "xl/worksheets/sheet1.xml", text: sheet1 },
    { name: "xl/worksheets/sheet2.xml", text: sheet2 },
  ];
  return qcZip(files);
}
function qcFileName(ext) {
  const d = new Date();
  return (
    "Quantity_Estimate_" +
    String(d.getDate()).padStart(2, "0") +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    d.getFullYear() +
    "." +
    ext
  );
}
function qcExportXlsx() {
  if (!qc.rows.length) {
    showToast("Add at least one item to the estimate first", true);
    return;
  }
  try {
    bridge.download(
      new Blob([qcBuildXlsx()], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      qcFileName("xlsx"),
    );
    showToast("✓ Excel file downloaded");
  } catch (e) {
    console.error(e);
    bridge.notice("Could not create the Excel file: " + e.message);
  }
}
function qcExportCSV() {
  if (!qc.rows.length) {
    showToast("Add at least one item to the estimate first", true);
    return;
  }
  const R = qcReport(),
    q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
  const pad = 16,
    blank = () => Array(pad).fill("");
  const lines = [
    [
      "SN",
      "Item (label)",
      "Item Type",
      "Order Type",
      "Shape",
      "Size entered",
      "Pieces",
      "Area per piece (mm2)",
      "Standard unit area (mm2)",
      "Equivalent quantity",
      "Unit",
      "Departmental Rate",
      "Tender adjustment %",
      "Accepted Rate",
      "Amount at Departmental Rate",
      "Amount at Accepted Rate",
    ]
      .map(q)
      .join(","),
  ];
  R.rows.forEach((r) =>
    lines.push(
      [
        r.sn,
        q(r.name),
        q(r.itemType),
        q(r.orderType),
        q(r.shape),
        q(r.size),
        r.pieces,
        r.area,
        r.std,
        r.qty,
        q(r.unit),
        r.base,
        R.signed,
        r.eff,
        r.deptAmt,
        r.amt,
      ].join(","),
    ),
  );
  const T = R.T,
    row = (label, dept, acc) => {
      const a = blank();
      a[1] = q(label);
      if (dept !== undefined) a[14] = dept;
      if (acc !== undefined) a[15] = acc;
      return a.join(",");
    };
  lines.push(row("Sub-total", T.deptSub, T.sub));
  lines.push(
    row(
      "Difference (Departmental − Accepted)",
      "",
      (T.diff >= 0 ? "Saving " : "Over ") +
        qcFmt(Math.abs(T.diff), 2) +
        " (" +
        qcFmt(T.deptSub ? (Math.abs(T.diff) / T.deptSub) * 100 : 0, 2) +
        "%)",
    ),
  );
  if (T.mode === "incl") {
    lines.push(row("of which taxable value", "", T.taxable));
    lines.push(row("of which GST @ " + T.gp + "%", "", T.gstAmt));
    lines.push(row("Total (including GST)", "", T.grand));
  }
  if (T.mode === "add") {
    lines.push(row("GST @ " + T.gp + "%", "", T.gstAmt));
    lines.push(row("Grand total", "", T.grand));
  }
  if (T.mode === "off") lines.push(row("Grand total", "", T.grand));
  bridge.download(
    new Blob(["\ufeff" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
    qcFileName("csv"),
  );
  showToast("✓ CSV file downloaded");
}
function qcCopy() {
  if (!qc.rows.length) {
    showToast("Add at least one item to the estimate first", true);
    return;
  }
  const R = qcReport(),
    T = R.T;
  const cols = 11,
    blankRow = () => Array(cols).fill("");
  const totRow = (label, dept, acc) => {
    const a = blankRow();
    a[1] = label;
    if (dept !== undefined) a[9] = dept;
    if (acc !== undefined) a[10] = acc;
    return a.join("\t");
  };
  const lines = [
    "SN\tItem\tOrder Type\tSize\tPieces\tEquivalent qty\tUnit\tDepartmental Rate\tAccepted Rate\tAmount at Departmental Rate\tAmount at Accepted Rate",
  ];
  R.rows.forEach((r) =>
    lines.push(
      [
        r.sn,
        r.name,
        r.orderType,
        r.size,
        r.pieces,
        qcQty(r.qty),
        r.unit,
        qcFmt(r.base, 2),
        qcFmt(r.eff, 2),
        qcFmt(r.deptAmt, 2),
        qcFmt(r.amt, 2),
      ].join("\t"),
    ),
  );
  lines.push(totRow("Sub-total", qcFmt(T.deptSub, 2), qcFmt(T.sub, 2)));
  lines.push(
    totRow(
      "Difference (Departmental − Accepted)",
      "",
      (T.diff >= 0 ? "Saving " : "Over ") + qcFmt(Math.abs(T.diff), 2),
    ),
  );
  lines.push(
    totRow(
      T.mode === "add"
        ? "Grand total"
        : T.mode === "incl"
          ? "Total (incl. GST)"
          : "Grand total",
      "",
      qcFmt(T.grand, 2),
    ),
  );
  const txt = lines.join("\n");
  const done = () =>
    showToast("✓ Copied — paste it into Excel or any document");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard
      .writeText(txt)
      .then(done)
      .catch(() => qcCopyFallback(txt, done));
  } else qcCopyFallback(txt, done);
}
function qcCopyFallback(txt, done) {
  const t = document.createElement("textarea");
  t.value = txt;
  t.style.cssText = "position:fixed;left:-9999px";
  document.body.appendChild(t);
  t.select();
  try {
    document.execCommand("copy");
    done();
  } catch (e) {
    showToast("Copy failed", true);
  }
  t.remove();
}
function qcReportHTML(R, chunk, first, last) {
  const th =
    "padding:7px 8px;background:#1f2937;color:#fff;font-size:11px;text-align:left;border:1px solid #1f2937;";
  const td =
    "padding:7px 8px;font-size:11.5px;border:1px solid #d1d5db;vertical-align:top;";
  const T = R.T;
  let h =
    "<div style=\"width:794px;box-sizing:border-box;padding:34px 38px;background:#fff;color:#111;font-family:Inter,'Segoe UI',Arial,sans-serif;\">";
  if (first) {
    h +=
      '<div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #1f2937;padding-bottom:10px;margin-bottom:12px"><div><div style="font-size:21px;font-weight:800">Quantity &amp; Cost Estimate</div><div style="font-size:11px;color:#555;margin-top:3px">Equivalent quantity = pieces × (area of one piece ÷ area of one standard unit)</div></div><div style="font-size:11px;color:#444;text-align:right">Date: <b>' +
      R.stamp +
      "</b><br>Tender rate: <b>" +
      esc(R.tender) +
      "</b></div></div>";
  } else {
    h +=
      '<div style="font-size:12px;color:#555;margin-bottom:8px">Quantity &amp; Cost Estimate — continued (' +
      R.stamp +
      ")</div>";
  }
  h +=
    '<table style="width:100%;border-collapse:collapse"><thead><tr><th style="' +
    th +
    'width:24px">SN</th><th style="' +
    th +
    '">Item</th><th style="' +
    th +
    '">Size</th><th style="' +
    th +
    'text-align:right">Pieces</th><th style="' +
    th +
    'text-align:right">Equiv. qty</th><th style="' +
    th +
    'text-align:right">Departmental Rate (₹)</th><th style="' +
    th +
    'text-align:right">Accepted Rate (₹)</th><th style="' +
    th +
    'text-align:right">Amt. at Dept. Rate (₹)</th><th style="' +
    th +
    'text-align:right">Amt. at Accepted Rate (₹)</th></tr></thead><tbody>';
  chunk.forEach((r) => {
    h +=
      '<tr><td style="' +
      td +
      '">' +
      r.sn +
      '</td><td style="' +
      td +
      '"><b>' +
      esc(r.name) +
      '</b><br><span style="color:#666;font-size:10px">' +
      esc(r.itemType && r.itemType !== r.name ? r.itemType + " · " : "") +
      esc(r.shape) +
      "</span>" +
      (r.orderType === "Warranty Replacement"
        ? '<br><span style="display:inline-block;margin-top:2px;background:#fef3c7;color:#92400e;font-size:9px;font-weight:700;padding:1px 6px;border-radius:999px">Warranty Replacement</span>'
        : "") +
      '</td><td style="' +
      td +
      '">' +
      esc(r.size) +
      '</td><td style="' +
      td +
      'text-align:right">' +
      qcFmt(r.pieces, 0) +
      '</td><td style="' +
      td +
      'text-align:right">' +
      qcQty(r.qty) +
      " " +
      r.unit +
      '</td><td style="' +
      td +
      'text-align:right">' +
      qcFmt(r.base, 2) +
      '</td><td style="' +
      td +
      'text-align:right">' +
      qcFmt(r.eff, 2) +
      '</td><td style="' +
      td +
      'text-align:right;color:#555">' +
      qcFmt(r.deptAmt, 2) +
      '</td><td style="' +
      td +
      'text-align:right;font-weight:700">' +
      qcFmt(r.amt, 2) +
      "</td></tr>";
  });
  if (last) {
    const tt =
      "padding:7px 8px;font-size:12px;border:1px solid #d1d5db;text-align:right;background:#f3f4f6;font-weight:700;";
    const diffUp = T.diff >= 0;
    h +=
      '<tr><td colspan="7" style="' +
      tt +
      '">Sub-total</td><td style="' +
      tt +
      'color:#555">' +
      qcFmt(T.deptSub, 2) +
      '</td><td style="' +
      tt +
      '">' +
      qcFmt(T.sub, 2) +
      "</td></tr>";
    h +=
      '<tr><td colspan="7" style="' +
      tt +
      'background:#eef2ff;font-weight:600">Difference (Departmental − Accepted)</td><td colspan="2" style="' +
      tt +
      "background:#eef2ff;color:" +
      (diffUp ? "#059669" : "#dc2626") +
      '">' +
      (diffUp ? "▼ Saving ₹ " : "▲ Over ₹ ") +
      qcFmt(Math.abs(T.diff), 2) +
      " (" +
      qcFmt(T.deptSub ? (Math.abs(T.diff) / T.deptSub) * 100 : 0, 2) +
      "%)</td></tr>";
    if (T.mode === "incl") {
      h +=
        '<tr><td colspan="8" style="' +
        tt +
        'font-weight:500">of which taxable value</td><td style="' +
        tt +
        'font-weight:500">' +
        qcFmt(T.taxable, 2) +
        "</td></tr>";
      h +=
        '<tr><td colspan="8" style="' +
        tt +
        'font-weight:500">of which GST @ ' +
        qcFmt(T.gp, 2) +
        '%</td><td style="' +
        tt +
        'font-weight:500">' +
        qcFmt(T.gstAmt, 2) +
        "</td></tr>";
      h +=
        '<tr><td colspan="8" style="' +
        tt +
        'background:#1f2937;color:#fff">Total (including GST) (₹)</td><td style="' +
        tt +
        'background:#1f2937;color:#fff">' +
        qcFmt(T.grand, 2) +
        "</td></tr>";
    } else if (T.mode === "add") {
      h +=
        '<tr><td colspan="8" style="' +
        tt +
        '">GST @ ' +
        qcFmt(T.gp, 2) +
        '%</td><td style="' +
        tt +
        '">' +
        qcFmt(T.gstAmt, 2) +
        "</td></tr>";
      h +=
        '<tr><td colspan="8" style="' +
        tt +
        'background:#1f2937;color:#fff">Grand total (₹)</td><td style="' +
        tt +
        'background:#1f2937;color:#fff">' +
        qcFmt(T.grand, 2) +
        "</td></tr>";
    } else {
      h +=
        '<tr><td colspan="8" style="' +
        tt +
        'background:#1f2937;color:#fff">Grand total (₹)</td><td style="' +
        tt +
        'background:#1f2937;color:#fff">' +
        qcFmt(T.grand, 2) +
        "</td></tr>";
    }
  }
  h += "</tbody></table>";
  if (last)
    h +=
      '<div style="margin-top:12px;font-size:10px;color:#666;line-height:1.5">Sizes and department rates are taken from the tender specification. Quantity for a non-standard size is calculated on actual size (area) in proportion to the standard unit.</div>';
  return h + "</div>";
}

async function qcExportPDF() {
  if (!qc.rows.length) {
    showToast("Add at least one item to the estimate first", true);
    return;
  }
  const R = qcReport(),
    pages = [];
  for (let i = 0; i < R.rows.length; i += 16)
    pages.push(
      qcReportHTML(
        R,
        R.rows.slice(i, i + 16),
        i === 0,
        i + 16 >= R.rows.length,
      ),
    );
  await bridge.pdf(pages, qcFileName("pdf"));
}
