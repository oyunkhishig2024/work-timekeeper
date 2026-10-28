/** Printed login slips for a room session: one cut-out slip per employee with the login name and the one-time password. */

export interface SlipPerson {
  fullName: string;
  username: string;
  temporaryPassword: string;
}

/** Slips per A4 page: two columns, four rows. */
export const SLIPS_PER_PAGE = 8;

export function escapeHtml(text: string): string {
  return text
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;")
    .replace(/'/gu, "&#39;");
}

function slip(org: { name: string; code: string }, p: SlipPerson): string {
  return `<div class="slip">
<div class="brand">Цагчин (Tsagchin) · ${escapeHtml(org.name)}</div>
<div class="who">${escapeHtml(p.fullName)}</div>
<table>
<tr><td>Байгууллагын код</td><td class="v">${escapeHtml(org.code)}</td></tr>
<tr><td>Нэвтрэх нэр</td><td class="v">${escapeHtml(p.username)}</td></tr>
<tr><td>Нэг удаагийн нууц үг</td><td class="v">${escapeHtml(p.temporaryPassword)}</td></tr>
</table>
<ol>
<li>Цагчин аппыг суулгана.</li>
<li>Дээрх нэр, нууц үгээр нэвтэрнэ.</li>
<li>Шинэ нууц үг сонгоно (10-аас дээш тэмдэгт).</li>
<li>Зөвшөөрлийн хуудсанд гарын үсэг зуруулж, QR уншуулж утсаа бүртгүүлнэ.</li>
</ol>
<div class="note">Нууц үг 72 цагийн дотор хүчинтэй, зөвхөн нэг удаа. Бусдад бүү өг.</div>
</div>`;
}

/** The whole printable page (HTML document) for the given people. */
export function slipsDocument(org: { name: string; code: string }, people: SlipPerson[]): string {
  const pages: string[] = [];
  for (let i = 0; i < people.length; i += SLIPS_PER_PAGE) {
    pages.push(
      `<section class="page">${people
        .slice(i, i + SLIPS_PER_PAGE)
        .map((p) => slip(org, p))
        .join("")}</section>`,
    );
  }
  return `<!doctype html><html lang="mn"><head><meta charset="utf-8"><title>Нэвтрэх нэр, нууц үг</title><style>
@page { size: A4; margin: 8mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Arial, "DejaVu Sans", sans-serif; color: #111; }
.page { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: 66mm; gap: 0; page-break-after: always; }
.page:last-child { page-break-after: auto; }
.slip { border: 1px dashed #666; padding: 3mm 4mm; overflow: hidden; font-size: 8.5pt; }
.brand { font-weight: bold; font-size: 8pt; color: #0f766e; }
.who { font-size: 11pt; font-weight: bold; margin: 1mm 0 1.5mm; }
table { width: 100%; border-collapse: collapse; }
td { padding: 0.5mm 0; vertical-align: baseline; }
td.v { font-family: "DejaVu Sans Mono", "Courier New", monospace; font-weight: bold; font-size: 11pt; text-align: right; }
ol { margin: 1.5mm 0 1mm; padding-left: 4.5mm; font-size: 7.5pt; line-height: 1.25; }
.note { font-size: 7pt; color: #444; }
</style></head><body>${pages.join("")}</body></html>`;
}

/** Opens the print view in a new window and starts printing; returns false when the browser blocked the window. */
export function printSlips(org: { name: string; code: string }, people: SlipPerson[]): boolean {
  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.open();
  win.document.write(slipsDocument(org, people));
  win.document.close();
  win.focus();
  win.print();
  return true;
}
