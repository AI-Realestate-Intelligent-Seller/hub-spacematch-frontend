// Hand-deliver cards for a listing (backend mailers/hand-deliver.*): the API, the print file in walking order and the
// route sheet. The PDFs are built in the browser, like the other postcards.
import { AGENTS, agentSlug } from "./agents";
import { apiGet, apiSend } from "./apiData";
import { typePhone } from "./formRules";
import { buildMailers, download, type Household, licLine, MAIL_OFFICE, MAIL_PHONE, mailBrokerage, type MailerAgent, qrPath } from "./mailerBuilder";

export type HandDesign = "justlisted" | "value" | "market";
export type HandSet = { _id: string; design: HandDesign; homes: number; miles: number; printedAt?: number; scans: number; replies: number; createdAt: number };
type PrintHome = Household & { stop: number };
type PrintData = { set: HandSet; baseUrl: string; agent: MailerAgent; listing: { address: string; priceCents?: number; photoUrl?: string }; homes: PrintHome[] };

const at = (id: string, path = "") => `/listings/${encodeURIComponent(id)}/hand-deliver${path}`;
export const handApi = {
  list: (id: string) => apiGet<{ sets: HandSet[]; canJustListed: boolean; condo: boolean }>(at(id)),
  create: (id: string, body: { design: HandDesign; count: number; condos: boolean }) => apiSend<HandSet>("POST", at(id), body),
  print: (id: string, setId: string) => apiGet<PrintData>(at(id, `/${encodeURIComponent(setId)}/print`)),
  printed: (id: string, setId: string) => apiSend("POST", at(id, `/${encodeURIComponent(setId)}/printed`)),
  remove: (id: string, setId: string) => apiSend("DELETE", at(id, `/${encodeURIComponent(setId)}`)),
};

const fileSafe = (s: string) => s.replace(/[^\w]+/g, "_").replace(/^_|_$/g, "");
const street = (address: string) => address.split(",")[0]!.trim();

/** Returns false when the card should have had the cover photo but it couldn't be loaded. */
export async function downloadCards(listingId: string, setId: string, onProgress: (done: number, total: number) => void): Promise<boolean> {
  const d = await handApi.print(listingId, setId);
  const design = d.set.design;
  const just = design === "justlisted";
  if (/^\d{10}$/.test(d.agent.phone)) d.agent.phone = typePhone(d.agent.phone);
  const cover = just && d.listing.photoUrl ? await coverPhoto(d.listing.photoUrl, W - PHOTO_X, H) : null;
  const pdf = design === "justlisted"
    ? await justListedCards(d, cover, onProgress)
    : await buildMailers({ design, agent: d.agent, households: d.homes, baseUrl: d.baseUrl, onProgress });
  download(pdf, `${fileSafe(street(d.listing.address))}_${d.homes.length}_cards_to_print.pdf`, "application/pdf");
  await handApi.printed(listingId, setId).catch(() => {}); // only the "printed" note
  return !just || !!cover;
}

export async function downloadRoute(listingId: string, setId: string) {
  const d = await handApi.print(listingId, setId);
  download(await routeSheet(d), `${fileSafe(street(d.listing.address))}_walking_route.pdf`, "application/pdf");
}

const asset = async (path: string) => {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`Couldn't load ${path} (${r.status})`);
  return new Uint8Array(await r.arrayBuffer());
};

/** 6 × 11 in plus 0.125 in bleed on each side, in points. The photo starts at PHOTO_X. */
const W = 810, H = 450, PHOTO_X = 390;

/** The cover photo as a print JPEG, cropped to fill w × h points at 300 dpi. Null when it can't be read. */
async function coverPhoto(url: string, w: number, h: number): Promise<Uint8Array | null> {
  try {
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) return null;
    const bmp = await createImageBitmap(await r.blob());
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((w / 72) * 300);
    canvas.height = Math.round((h / 72) * 300);
    const k = Math.max(canvas.width / bmp.width, canvas.height / bmp.height);
    canvas.getContext("2d")!.drawImage(bmp, (canvas.width - bmp.width * k) / 2, (canvas.height - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, "image/jpeg", 0.88));
    return blob && new Uint8Array(await blob.arrayBuffer());
  } catch {
    return null; // a photo on a site that doesn't share it: the card prints without one
  }
}

/** "Just listed": 6 × 11 in with bleed (11.25 × 6.25), two pages per home. Facts come from the listing only. */
async function justListedCards(d: PrintData, coverB: Uint8Array | null, onProgress: (done: number, total: number) => void): Promise<Uint8Array> {
  const [{ PDFDocument, rgb }, fontkit] = await Promise.all([import("pdf-lib"), import("@pdf-lib/fontkit")]);
  const slug = agentSlug(d.agent.name);
  const known = AGENTS.find(a => a.email.toLowerCase() === d.agent.email.toLowerCase());
  const [pfB, regB, boldB, roster, headB] = await Promise.all([
    ...["Playfair-400", "Mada-400", "Mada-600"].map(f => asset(`/mailers/fonts/${f}.ttf`)),
    asset("/mailers/agents.json"),
    asset(known?.photo ?? `/mailers/agents/${slug}.jpg`).catch(() => null),
  ] as const) as [Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array | null];
  const lic = known?.lic || (JSON.parse(new TextDecoder().decode(roster)) as Record<string, { lic?: string }>)[slug]?.lic || "";
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit.default);
  const [pf, reg, bold] = await Promise.all([pfB, regB, boldB].map(b => doc.embedFont(b, { subset: true })));
  const image = (b: Uint8Array | null) => (!b ? null : b[0] === 137 ? doc.embedPng(b) : b[0] === 0xff ? doc.embedJpg(b) : null);
  const [head, cover] = await Promise.all([image(headB), image(coverB)]);
  const ink = rgb(0.04, 0.04, 0.04), white = rgb(1, 1, 1), gold = rgb(0.85, 0.74, 0.55), deep = rgb(0.61, 0.45, 0.2), soft = rgb(0.36, 0.34, 0.31), paper = rgb(0.97, 0.96, 0.945);
  type Page = ReturnType<typeof doc.addPage>;
  type Opts = { size: number; font?: typeof reg; color?: typeof ink; w: number; lines?: number };
  /** Wraps, then shrinks to fit `lines`. Returns the y under the last line. */
  const write = (p: Page, t: string, x: number, y: number, o: Opts) => {
    const font = o.font ?? reg;
    const wrap = (size: number) => t.split(/\s+/).reduce<string[]>((ls, word) => {
      const last = ls.at(-1);
      if (last !== undefined && font.widthOfTextAtSize(`${last} ${word}`, size) <= o.w) ls[ls.length - 1] = `${last} ${word}`;
      else ls.push(word);
      return ls;
    }, []);
    let size = o.size, ls = wrap(size);
    while (size > 8 && (ls.length > (o.lines ?? 1) || ls.some(l => font.widthOfTextAtSize(l, size) > o.w))) {
      size -= 0.5;
      ls = wrap(size);
    }
    for (const [i, l] of ls.entries()) p.drawText(l, { x, y: y - i * size * 1.16, size, font, color: o.color ?? ink });
    return y - ls.length * size * 1.16;
  };
  const [line1, ...rest] = d.listing.address.split(",");
  const price = d.listing.priceCents ? `$${Math.round(d.listing.priceCents / 100).toLocaleString("en-US")}` : "";
  const first = d.agent.name.split(" ")[0]!;

  for (let n = 0; n < d.homes.length; n++) {
    const h = d.homes[n]!;
    // Front: the same for every home.
    const f = doc.addPage([W, H]);
    f.drawRectangle({ x: 0, y: 0, width: W, height: H, color: ink });
    if (cover) f.drawImage(cover, { x: PHOTO_X, y: 0, width: W - PHOTO_X, height: H });
    const textW = cover ? PHOTO_X - 72 : W - 80;
    f.drawText("SPACEMATCH", { x: 40, y: 396, size: 13, font: bold, color: gold });
    write(f, "Just listed near you", 40, 330, { size: cover ? 44 : 60, font: pf, color: white, w: textW, lines: cover ? 2 : 1 });
    f.drawRectangle({ x: 40, y: 236, width: 48, height: 2, color: gold });
    let y = write(f, line1!.trim(), 40, 204, { size: 23, font: bold, color: white, w: textW, lines: 2 });
    y = write(f, rest.join(",").trim(), 40, y - 2, { size: 15, color: gold, w: textW });
    if (price) write(f, price, 40, y - 24, { size: 26, font: pf, color: white, w: textW });
    write(f, `${d.agent.name} · ${d.agent.phone}`, 40, 46, { size: 14, color: white, w: textW });
    write(f, mailBrokerage(), 40, 29, { size: 9, color: gold, w: textW });

    // Back: this home's own QR code and name.
    const p = doc.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: paper });
    y = write(p, "What is your home worth now?", 40, 374, { size: 36, font: pf, w: 500 });
    write(p, `${street(d.listing.address)} just came on the market. New listings near you can change what buyers compare your home with. Scan the code and ${first} will look at ${h.propShort} and send you a real price range. Free, no obligation.`, 40, y - 8, { size: 16, color: soft, w: 480, lines: 5 });
    p.drawRectangle({ x: 574, y: 218, width: 192, height: 192, color: white });
    const qr = qrPath(`${d.baseUrl}${h.code}`);
    p.drawSvgPath(qr.d, { x: 590, y: 394, scale: 160 / qr.n, color: ink });
    write(p, `Scan me · Code ${h.code}`, 590, 200, { size: 13, font: bold, color: deep, w: 176 });
    const left = head ? 124 : 40;
    if (head) p.drawImage(head, { x: 40, y: 112, width: 68, height: 68 });
    write(p, d.agent.name, left, 162, { size: 20, font: bold, w: 330 });
    write(p, `Call or text ${d.agent.phone}`, left, 141, { size: 15, w: 330 });
    write(p, d.agent.email, left, 122, { size: 13, color: soft, w: 330 });
    write(p, licLine(d.agent.name, lic), 40, 76, { size: 9.5, color: soft, w: 440, lines: 2 });
    write(p, `${mailBrokerage()} · ${MAIL_OFFICE} · Office ${MAIL_PHONE}. If your home is listed with another broker, this is not a solicitation.`, 40, 50, { size: 9.5, color: soft, w: 440, lines: 2 });
    write(p, h.nameLine, 540, 122, { size: 15, font: bold, w: 230, lines: 2 });
    write(p, h.mailAddr, 540, 84, { size: 14, w: 230 });
    write(p, `${h.mailCity}, ${h.mailState} ${h.mailZip}`, 540, 66, { size: 14, w: 230 });
    if (n % 25 === 0 || n === d.homes.length - 1) {
      onProgress(n + 1, d.homes.length);
      await new Promise(r => setTimeout(r, 0)); // keep the page responsive
    }
  }
  for (const page of doc.getPages()) page.setTrimBox(9, 9, W - 18, H - 18);
  doc.setTitle(`Just listed · ${line1}`);
  doc.setSubject("6 x 11 in postcard, 0.125 in bleed, 2 pages per home: front, back");
  return doc.save();
}

/** The checklist to carry: every home in walking order, with a box to tick. */
async function routeSheet(d: PrintData): Promise<Uint8Array> {
  const [{ PDFDocument, rgb }, fontkit] = await Promise.all([import("pdf-lib"), import("@pdf-lib/fontkit")]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit.default);
  const [reg, bold] = await Promise.all(["Mada-400", "Mada-600"].map(async f => doc.embedFont(await asset(`/mailers/fonts/${f}.ttf`), { subset: true })));
  const ink = rgb(0.1, 0.1, 0.1), soft = rgb(0.45, 0.45, 0.45);
  const clip = (t: string, font: typeof reg, size: number, w: number) => {
    let s = t;
    while (s.length > 3 && font.widthOfTextAtSize(s, size) > w) s = `${s.slice(0, -2).trimEnd()}…`;
    return s;
  };
  let page = doc.addPage([612, 792]);
  let y = 742;
  const line = (t: string, size: number, font: typeof reg) => { page.drawText(clip(t, font, size, 540), { x: 36, y, size, font, color: ink }); y -= size * 1.45; };
  line(`Walking route: ${street(d.listing.address)}`, 20, bold);
  line(`${d.homes.length} homes, about ${d.set.miles} miles in a straight line between stops. The cards print in this order.`, 12, reg);
  line("Hand the card to the owner or leave it at the door. Never put it in the mailbox: only stamped mail may go there.", 11, reg);
  line("Skip any home with a “no soliciting” sign, and check the town's rules on going door to door.", 11, reg);
  y -= 8;
  const head = () => {
    page.drawRectangle({ x: 36, y: y - 6, width: 540, height: 21, color: ink });
    for (const [t, x] of [["Stop", 44], ["Address", 88], ["Name on card", 320], ["Done", 536]] as const) page.drawText(t, { x, y, size: 12, font: bold, color: rgb(1, 1, 1) });
    y -= 24;
  };
  head();
  d.homes.forEach((h, i) => {
    if (y < 48) { page = doc.addPage([612, 792]); y = 742; head(); }
    if (i % 2) page.drawRectangle({ x: 36, y: y - 6, width: 540, height: 20, color: rgb(0.96, 0.95, 0.935) });
    page.drawText(String(h.stop), { x: 44, y, size: 12, font: bold, color: ink });
    page.drawText(clip(h.mailAddr, reg, 12, 224), { x: 88, y, size: 12, font: reg, color: ink });
    page.drawText(clip(h.nameLine, reg, 12, 206), { x: 320, y, size: 12, font: reg, color: ink });
    page.drawRectangle({ x: 545, y: y - 2, width: 12, height: 12, borderColor: soft, borderWidth: 1 });
    y -= 20;
  });
  const pages = doc.getPages();
  for (const [i, p] of pages.entries()) p.drawText(`${street(d.listing.address)} · page ${i + 1} of ${pages.length}`, { x: 36, y: 22, size: 10, font: reg, color: soft });
  return doc.save();
}
