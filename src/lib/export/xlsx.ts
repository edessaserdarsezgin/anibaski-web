// Tek sayfalık .xlsx yazma ve okuma (jszip; ek bağımlılık yok).
import JSZip from "jszip";

export type Cell = string | number | null;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\r\n]+/g, " ");

/** 0 → A, 25 → Z, 26 → AA */
export function colName(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

function rowXml(n: number, cells: Cell[]): string {
  const cs = cells.map((v, i) => {
    const ref = `${colName(i)}${n}`;
    if (v === null || v === "") return "";
    if (typeof v === "number") return `<c r="${ref}"><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  }).join("");
  return `<row r="${n}">${cs}</row>`;
}

/** Tek sayfalık .xlsx; satırlar 1. satırdan itibaren yazılır. */
export async function buildXlsx(sheetName: string, rows: Cell[][]): Promise<Uint8Array> {
  const sheetRows = rows.map((r, i) => rowXml(i + 1, r)).join("");
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${esc(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`);
  zip.file("xl/worksheets/sheet1.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`);
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, "&");
const texts = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unesc(m[1])).join("");
const colIndex = (ref: string) => ref.replace(/\d+/g, "").split("").reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

/**
 * Örnek Excel'in ilk sayfasının ilk `maxRows` satırını metin olarak okur (başlıkları şablona almak için).
 * Biçim, formül sonucu, birleştirilmiş hücre gibi ayrıntılar okunmaz.
 */
export async function readXlsxHead(data: ArrayBuffer | Uint8Array, maxRows = 6): Promise<{ sheetName: string; rows: string[][] }> {
  const zip = await JSZip.loadAsync(data);
  const wb = await zip.file("xl/workbook.xml")?.async("string");
  if (!wb) throw new Error("Geçerli bir .xlsx dosyası değil.");
  const first = /<sheet\b[^>]*\bname="([^"]*)"[^>]*\br:id="([^"]*)"/.exec(wb) ?? /<sheet\b[^>]*\br:id="([^"]*)"[^>]*\bname="([^"]*)"/.exec(wb);
  if (!first) throw new Error("Excel'de sayfa bulunamadı.");
  const [sheetName, rid] = first[0].indexOf("name=") < first[0].indexOf("r:id=") ? [first[1], first[2]] : [first[2], first[1]];
  const rels = (await zip.file("xl/_rels/workbook.xml.rels")?.async("string")) ?? "";
  const target = new RegExp(`<Relationship\\b[^>]*Id="${rid}"[^>]*Target="([^"]+)"`).exec(rels)?.[1]
    ?? new RegExp(`<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="${rid}"`).exec(rels)?.[1] ?? "worksheets/sheet1.xml";
  const path = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
  const sheet = await zip.file(path)?.async("string");
  if (!sheet) throw new Error("Excel sayfası okunamadı.");
  const sstXml = (await zip.file("xl/sharedStrings.xml")?.async("string")) ?? "";
  const sst = [...sstXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]));

  const rows: string[][] = [];
  for (const rm of sheet.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const rNum = Number(/\br="(\d+)"/.exec(rm[1])?.[1] ?? rows.length + 1);
    if (rNum > maxRows) break;
    const row: string[] = [];
    for (const cm of rm[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1], body = cm[2] ?? "";
      const ref = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1];
      const t = /\bt="([^"]+)"/.exec(attrs)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      const val = t === "s" ? (sst[Number(v)] ?? "") : t === "inlineStr" ? texts(body) : unesc(v ?? "");
      row[ref ? colIndex(ref) : row.length] = val;
    }
    while (rows.length < rNum - 1) rows.push([]);
    rows.push(Array.from(row, (x) => x ?? ""));
  }
  return { sheetName, rows };
}
