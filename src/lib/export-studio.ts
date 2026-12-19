import type { BoardPageDef, CanvasWidget } from "@/types/memo";
import { evaluateTableCell } from "@/lib/table-formulas";

// ============================================================================
// 1. Minimal Zero-Dependency ZIP (Store Method + IEEE CRC32) for OOXML .pptx
// ============================================================================

const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBytes(entries: Array<{ name: string; content: string }>): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(entry.name);
    const dataBytes = enc.encode(entry.content);
    const checksum = crc32(dataBytes);

    // Local File Header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lhv = new DataView(lh.buffer);
    lhv.setUint32(0, 0x04034b50, true);
    lhv.setUint16(4, 20, true);
    lhv.setUint16(6, 0x0800, true); // UTF-8
    lhv.setUint16(8, 0, true); // Store
    lhv.setUint16(10, 0, true);
    lhv.setUint16(12, 0, true);
    lhv.setUint32(14, checksum, true);
    lhv.setUint32(18, dataBytes.length, true);
    lhv.setUint32(22, dataBytes.length, true);
    lhv.setUint16(26, nameBytes.length, true);
    lhv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, dataBytes);

    // Central Directory Header (46 bytes + name)
    const ch = new Uint8Array(46 + nameBytes.length);
    const chv = new DataView(ch.buffer);
    chv.setUint32(0, 0x02014b50, true);
    chv.setUint16(4, 20, true);
    chv.setUint16(6, 20, true);
    chv.setUint16(8, 0x0800, true);
    chv.setUint16(10, 0, true);
    chv.setUint16(12, 0, true);
    chv.setUint16(14, 0, true);
    chv.setUint32(16, checksum, true);
    chv.setUint32(20, dataBytes.length, true);
    chv.setUint32(24, dataBytes.length, true);
    chv.setUint16(28, nameBytes.length, true);
    chv.setUint16(30, 0, true);
    chv.setUint16(32, 0, true);
    chv.setUint16(34, 0, true);
    chv.setUint16(36, 0, true);
    chv.setUint32(38, 0, true);
    chv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);

    centralParts.push(ch);
    offset += lh.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}

function xmlEsc(str: string): string {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function normalizeHex(hex: string | undefined, fallback: string): string {
  const raw = (hex || "").trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return raw.toUpperCase();
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return `${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`.toUpperCase();
  }
  return fallback;
}

function buildPptxShapeXml(params: {
  id: number;
  name: string;
  xEmu: number;
  yEmu: number;
  wEmu: number;
  hEmu: number;
  fillHex: string | null;
  strokeHex: string | null;
  textColorHex: string;
  fontSizePt: number;
  bold?: boolean;
  text: string;
  roundRect?: boolean;
}): string {
  const fillXml = params.fillHex
    ? `<a:solidFill><a:srgbClr val="${params.fillHex}"/></a:solidFill>`
    : `<a:noFill/>`;
  const lnXml = params.strokeHex
    ? `<a:ln w="12700"><a:solidFill><a:srgbClr val="${params.strokeHex}"/></a:solidFill></a:ln>`
    : `<a:ln><a:noFill/></a:ln>`;
  const lines = (params.text || "").split(/\r?\n/);
  const paras = lines
    .map(
      (ln) =>
        `<a:p><a:r><a:rPr lang="en-US" sz="${Math.max(900, Math.round(params.fontSizePt * 100))}"${params.bold ? ' b="1"' : ""} dirty="0"><a:solidFill><a:srgbClr val="${params.textColorHex}"/></a:solidFill></a:rPr><a:t>${xmlEsc(ln)}</a:t></a:r></a:p>`
    )
    .join("");

  return `<p:sp>
  <p:nvSpPr>
    <p:cNvPr id="${params.id}" name="${xmlEsc(params.name)}"/>
    <p:cNvSpPr/>
    <p:nvPr/>
  </p:nvSpPr>
  <p:spPr>
    <a:xfrm><a:off x="${Math.max(0, Math.round(params.xEmu))}" y="${Math.max(0, Math.round(params.yEmu))}"/><a:ext cx="${Math.max(91440, Math.round(params.wEmu))}" cy="${Math.max(91440, Math.round(params.hEmu))}"/></a:xfrm>
    <a:prstGeom prst="${params.roundRect ? "roundRect" : "rect"}"><a:avLst/></a:prstGeom>
    ${fillXml}
    ${lnXml}
  </p:spPr>
  <p:txBody>
    <a:bodyPr wrap="square" lIns="91440" tIns="68580" rIns="91440" bIns="68580"/>
    <a:lstStyle/>
    ${paras}
  </p:txBody>
</p:sp>`;
}

/**
 * Generates an authentic, editable 16:9 PowerPoint (.pptx) PresentationML binary Blob
 * where each Frame on the Memo board becomes an editable slide!
 */
export function buildEditablePptxBlob(
  boardTitle: string,
  frames: CanvasWidget[],
  allWidgets: CanvasWidget[]
): Blob {
  // 16:9 widescreen slide in EMUs: 13.333 in x 7.5 in
  const SLIDE_W = 12192000;
  const SLIDE_H = 6858000;

  const slideDefs: Array<{
    title: string;
    originX: number;
    originY: number;
    width: number;
    height: number;
    bgHex: string;
    items: CanvasWidget[];
  }> = [];

  if (frames.length > 0) {
    for (const f of frames) {
      const children = allWidgets.filter(
        (w) =>
          w.id !== f.id &&
          w.type !== "connector" &&
          !w.style.hidden &&
          (w.parent_frame_id === f.id ||
            (w.x >= f.x - 16 &&
              w.y >= f.y - 16 &&
              w.x + w.width <= f.x + f.width + 16 &&
              w.y + w.height <= f.y + f.height + 16))
      );
      slideDefs.push({
        title: f.content || "Slide",
        originX: f.x,
        originY: f.y,
        width: Math.max(320, f.width),
        height: Math.max(200, f.height),
        bgHex: normalizeHex(f.style.fill, "FFFFFF"),
        items: children,
      });
    }
  } else {
    const spatial = allWidgets.filter(
      (w) => w.type !== "connector" && !w.style.hidden
    );
    const minX = spatial.length ? Math.min(...spatial.map((w) => w.x)) : 0;
    const minY = spatial.length ? Math.min(...spatial.map((w) => w.y)) : 0;
    const maxX = spatial.length
      ? Math.max(...spatial.map((w) => w.x + w.width))
      : 1200;
    const maxY = spatial.length
      ? Math.max(...spatial.map((w) => w.y + w.height))
      : 680;
    slideDefs.push({
      title: boardTitle || "Memo Board",
      originX: minX,
      originY: minY,
      width: Math.max(400, maxX - minX),
      height: Math.max(240, maxY - minY),
      bgHex: "F8F8F6",
      items: spatial,
    });
  }

  const zipFiles: Array<{ name: string; content: string }> = [];

  // Build each slide XML
  slideDefs.forEach((sl, sIdx) => {
    const padX = 520000;
    const padTop = 980000;
    const padBottom = 420000;
    const availW = SLIDE_W - padX * 2;
    const availH = SLIDE_H - padTop - padBottom;
    const scale = Math.min(availW / sl.width, availH / sl.height);

    const shapes: string[] = [];
    let nextId = 2;

    // Slide Header Title
    shapes.push(
      buildPptxShapeXml({
        id: nextId++,
        name: "Slide Title",
        xEmu: padX,
        yEmu: 240000,
        wEmu: SLIDE_W - padX * 2,
        hEmu: 560000,
        fillHex: null,
        strokeHex: null,
        textColorHex: "1C1C1E",
        fontSizePt: 22,
        bold: true,
        text: sl.title,
      })
    );

    for (const w of sl.items.slice(0, 60)) {
      const rx = padX + (w.x - sl.originX) * scale;
      const ry = padTop + (w.y - sl.originY) * scale;
      const rw = Math.max(420000, w.width * scale);
      const rh = Math.max(240000, w.height * scale);

      let labelText = w.content || "";
      if (w.type === "kanban" && w.style.kanbanData) {
        labelText = [
          w.content || "Kanban",
          ...w.style.kanbanData.columns.map(
            (c) => `${c.title}: ${c.cards.map((k) => k.text).join(", ")}`
          ),
        ].join("\n");
      } else if (w.type === "table" && w.style.tableData) {
        const hdr = w.style.tableData.columns.map((c) => c.name).join(" | ");
        const rws = w.style.tableData.rows
          .slice(0, 6)
          .map((r, rIdx) =>
            w.style.tableData!.columns
              .map((c) => evaluateTableCell(r[c.id] ?? "", w.style.tableData!, rIdx).display)
              .join(" | ")
          );
        labelText = [w.content || "Table", hdr, ...rws].join("\n");
      } else if (w.type === "doc" && w.style.docData) {
        labelText = [
          w.content || "Document",
          ...w.style.docData.blocks.slice(0, 6).map((b) => b.text),
        ].join("\n");
      }

      shapes.push(
        buildPptxShapeXml({
          id: nextId++,
          name: `${w.type}-${nextId}`,
          xEmu: rx,
          yEmu: ry,
          wEmu: rw,
          hEmu: rh,
          fillHex:
            w.type === "text"
              ? null
              : normalizeHex(
                  w.style.fill,
                  w.type === "sticky" ? "FFF9B1" : "EEF2FF"
                ),
          strokeHex:
            w.type === "text"
              ? null
              : normalizeHex(w.style.stroke, "CBD5E1"),
          textColorHex: normalizeHex(w.style.textColor, "1C1C1E"),
          fontSizePt: w.type === "text" ? 16 : 12,
          bold: w.type === "text",
          text: labelText.slice(0, 600),
          roundRect: w.type !== "sticky",
        })
      );
    }

    const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="${sl.bgHex}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      ${shapes.join("\n")}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;

    zipFiles.push({ name: `ppt/slides/slide${sIdx + 1}.xml`, content: slideXml });
    zipFiles.push({
      name: `ppt/slides/_rels/slide${sIdx + 1}.xml.rels`,
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`,
    });
  });

  const slideOverrides = slideDefs
    .map(
      (_, idx) =>
        `  <Override PartName="/ppt/slides/slide${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    )
    .join("\n");

  const slideRels = slideDefs
    .map(
      (_, idx) =>
        `  <Relationship Id="rId${idx + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${idx + 1}.xml"/>`
    )
    .join("\n");

  const slideIdLst = slideDefs
    .map((_, idx) => `    <p:sldId id="${256 + idx}" r:id="rId${idx + 2}"/>`)
    .join("\n");

  zipFiles.push(
    {
      name: "[Content_Types].xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
${slideOverrides}
</Types>`,
    },
    {
      name: "_rels/.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`,
    },
    {
      name: "ppt/presentation.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>
${slideIdLst}
  </p:sldIdLst>
  <p:sldSz cx="${SLIDE_W}" cy="${SLIDE_H}"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`,
    },
    {
      name: "ppt/_rels/presentation.xml.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
${slideRels}
</Relationships>`,
    },
    {
      name: "ppt/slideMasters/slideMaster1.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`,
    },
    {
      name: "ppt/slideMasters/_rels/slideMaster1.xml.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`,
    },
    {
      name: "ppt/slideLayouts/slideLayout1.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`,
    },
    {
      name: "ppt/slideLayouts/_rels/slideLayout1.xml.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`,
    },
    {
      name: "ppt/theme/theme1.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Memo Theme">
  <a:themeElements>
    <a:clrScheme name="Memo">
      <a:dk1><a:srgbClr val="1C1C1E"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="050038"/></a:dk2><a:lt2><a:srgbClr val="F4F4F1"/></a:lt2>
      <a:accent1><a:srgbClr val="3859FF"/></a:accent1><a:accent2><a:srgbClr val="FFD02F"/></a:accent2>
      <a:accent3><a:srgbClr val="10B981"/></a:accent3><a:accent4><a:srgbClr val="F59E0B"/></a:accent4>
      <a:accent5><a:srgbClr val="8B5CF6"/></a:accent5><a:accent6><a:srgbClr val="EC4899"/></a:accent6>
      <a:hlink><a:srgbClr val="3859FF"/></a:hlink><a:folHlink><a:srgbClr val="6366F1"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="Memo"><a:majorFont><a:latin typeface="Inter"/></a:majorFont><a:minorFont><a:latin typeface="Inter"/></a:minorFont></a:fontScheme>
    <a:fmtScheme name="Memo"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
  </a:themeElements>
</a:theme>`,
    }
  );

  const bytes = buildZipBytes(zipFiles);
  return new Blob([bytes.buffer as ArrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  });
}

// ============================================================================
// 2. Clean React / Next.js + Tailwind TSX Component Generator
// ============================================================================

function toPascalIdentifier(name: string): string {
  const clean = name
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  return clean && /^[A-Za-z]/.test(clean) ? `${clean}View` : "MemoCanvasView";
}

function jsxEscape(text: string): string {
  return (text || "")
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/\$/g, "\\$")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\{/g, "&#123;")
    .replace(/\}/g, "&#125;");
}

export function generateReactTsxFromWidgets(
  boardTitle: string,
  widgets: CanvasWidget[]
): string {
  const compName = toPascalIdentifier(boardTitle || "MemoBoard");
  const spatial = widgets
    .filter((w) => w.type !== "connector" && w.type !== "pen" && !w.style.hidden)
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const sections = spatial.slice(0, 30).map((w) => {
    const title = jsxEscape(w.content || w.type);
    if (w.type === "table" && w.style.tableData) {
      const cols = w.style.tableData.columns;
      const rows = w.style.tableData.rows.slice(0, 8);
      return `      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs overflow-x-auto">
        <h2 className="text-sm font-bold text-slate-900 mb-3">${title}</h2>
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
${cols.map((c) => `              <th className="py-2 pr-4 font-semibold">${jsxEscape(c.name)}</th>`).join("\n")}
            </tr>
          </thead>
          <tbody>
${rows
  .map(
    (r, rIdx) => `            <tr className="border-b border-slate-100">
${cols
  .map((c) => {
    const val = evaluateTableCell(r[c.id] ?? "", w.style.tableData!, rIdx).display;
    return `              <td className="py-2 pr-4 text-slate-800">${jsxEscape(val)}</td>`;
  })
  .join("\n")}
            </tr>`
  )
  .join("\n")}
          </tbody>
        </table>
      </section>`;
    }

    if (w.type === "kanban" && w.style.kanbanData) {
      return `      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-slate-900">${title}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
${w.style.kanbanData.columns
  .map(
    (col) => `          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2">
            <h3 className="text-xs font-bold text-slate-700">${jsxEscape(col.title)}</h3>
${col.cards
  .slice(0, 6)
  .map(
    (card) =>
      `            <div className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs text-slate-800 shadow-2xs">${jsxEscape(card.text)}</div>`
  )
  .join("\n")}
          </div>`
  )
  .join("\n")}
        </div>
      </section>`;
    }

    const bg = w.style.fill || (w.type === "sticky" ? "#fff9b1" : "#ffffff");
    const fg = w.style.textColor || "#1c1c1e";
    return `      <div
        style={{ backgroundColor: "${bg}", color: "${fg}" }}
        className="rounded-xl border border-black/10 p-4 shadow-xs"
      >
        <p className="text-xs font-semibold uppercase tracking-wider opacity-60 mb-1">${w.type}</p>
        <p className="text-sm font-medium whitespace-pre-wrap">${title}</p>
      </div>`;
  });

  return `"use client";

import React from "react";

export default function ${compName}() {
  return (
    <main className="min-h-screen bg-[#f8f8f6] text-[#1c1c1e] p-6 sm:p-10">
      <div className="max-w-5xl mx-auto space-y-5">
        <header className="pb-4 border-b border-slate-200">
          <h1 className="text-2xl font-bold tracking-tight">${jsxEscape(boardTitle || "Memo Board")}</h1>
          <p className="text-xs text-slate-500 mt-1">Exported cleanly from Memo Visual Workspace</p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
${sections.join("\n\n")}
        </div>
      </div>
    </main>
  );
}
`;
}

// ============================================================================
// 3. Publication-Ready PRD / Tech Spec Markdown (.md) Exporter
// ============================================================================

export function generatePrdMarkdownFromBoard(
  boardTitle: string,
  pages: BoardPageDef[],
  allWidgets: CanvasWidget[]
): string {
  const lines: string[] = [
    `# ${boardTitle || "Memo Product Spec"}`,
    "",
    `> Exported from Memo Workspace · ${new Date().toISOString().slice(0, 10)} · ${allWidgets.length} canvas objects across ${pages.length} page(s).`,
    "",
  ];

  for (const page of pages) {
    const pWidgets = allWidgets.filter(
      (w) => (w.page_id || "main") === page.id && !w.style.hidden
    );
    if (pages.length > 1) {
      lines.push(`## Page: ${page.name}`, "");
    }

    // Docs
    const docs = pWidgets.filter((w) => w.type === "doc");
    for (const d of docs) {
      lines.push(`### ${d.content || "Document"}`, "");
      for (const blk of d.style.docData?.blocks ?? []) {
        if (blk.kind === "heading") lines.push(`#### ${blk.text}`, "");
        else if (blk.kind === "todo")
          lines.push(`- [${blk.checked ? "x" : " "}] ${blk.text}`);
        else if (blk.kind === "code")
          lines.push("```", blk.text, "```", "");
        else lines.push(blk.text, "");
      }
      lines.push("");
    }

    // Tables
    const tables = pWidgets.filter((w) => w.type === "table" && w.style.tableData);
    for (const t of tables) {
      const td = t.style.tableData!;
      lines.push(`### ${t.content || "Table"}`, "");
      lines.push(`| ${td.columns.map((c) => c.name).join(" | ")} |`);
      lines.push(`| ${td.columns.map(() => "---").join(" | ")} |`);
      td.rows.forEach((row, rIdx) => {
        const vals = td.columns.map(
          (c) =>
            evaluateTableCell(row[c.id] ?? "", td, rIdx).display.replace(
              /\|/g,
              "\\|"
            )
        );
        lines.push(`| ${vals.join(" | ")} |`);
      });
      lines.push("");
    }

    // Kanbans
    const kanbans = pWidgets.filter(
      (w) => w.type === "kanban" && w.style.kanbanData
    );
    for (const k of kanbans) {
      lines.push(`### ${k.content || "Kanban Board"}`, "");
      for (const col of k.style.kanbanData!.columns) {
        lines.push(`#### ${col.title}`);
        for (const card of col.cards) {
          lines.push(`- **${card.text}**${card.tag ? ` \`${card.tag}\`` : ""}`);
        }
        lines.push("");
      }
    }

    // Gantt Roadmaps
    const gantts = pWidgets.filter(
      (w) => w.type === "gantt" && w.style.ganttData
    );
    for (const g of gantts) {
      lines.push(`### ${g.content || "Roadmap Timeline"}`, "");
      lines.push(`| Task | Lane | Start Day | Duration | Progress |`);
      lines.push(`| --- | --- | --- | --- | --- |`);
      for (const t of g.style.ganttData!.tasks) {
        lines.push(
          `| ${t.title} | ${t.lane} | Day +${t.startDay} | ${t.durationDays}d | ${t.progress}% |`
        );
      }
      lines.push("");
    }

    // Mermaid Diagrams
    const diagrams = pWidgets.filter(
      (w) => w.type === "diagram" && w.style.diagramData?.mermaidCode
    );
    for (const dg of diagrams) {
      lines.push(`### ${dg.content || "Diagram"}`, "");
      lines.push("```mermaid", dg.style.diagramData!.mermaidCode, "```", "");
    }

    // Sticky Notes & Key Ideas
    const stickies = pWidgets.filter(
      (w) => (w.type === "sticky" || w.type === "shape") && (w.content || "").trim()
    );
    if (stickies.length > 0) {
      lines.push(`### Sticky Notes & Highlights`, "");
      for (const st of stickies) {
        const meta: string[] = [];
        if (st.style.storyPoints) meta.push(`${st.style.storyPoints} pts`);
        if (st.style.votes) meta.push(`${st.style.votes} votes`);
        if (st.style.githubIssueNumber) meta.push(`#${st.style.githubIssueNumber}`);
        lines.push(
          `- ${st.content.replace(/\r?\n/g, " ")}${meta.length ? ` *(${meta.join(" · ")})*` : ""}`
        );
      }
      lines.push("");
    }
  }

  return lines.join("\n");
}
