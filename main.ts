import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { deflateSync } from "node:zlib";

// Brewed to perfection, barely: a tiny sleepy owl barista, one eye
// half-shut, pours steamed milk into an oversized mug and the latte
// heart comes out crooked — one lobe proud, one lobe sliding away.
// Flat storybook shapes, no text, hand-rolled PNG, Node stdlib only.
const W = 1024;
const H = 1024;
type RGBA = [number, number, number, number];
const buf = new Uint8Array(W * H * 4);

function blend(x: number, y: number, c: RGBA): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  const a = c[3] / 255;
  buf[i] = Math.round(c[0] * a + buf[i] * (1 - a));
  buf[i + 1] = Math.round(c[1] * a + buf[i + 1] * (1 - a));
  buf[i + 2] = Math.round(c[2] * a + buf[i + 2] * (1 - a));
  buf[i + 3] = 255;
}
const C = (r: number, g: number, b: number, a = 255): RGBA => [r, g, b, a];

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGBA): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) blend(x, y, c);
}
function rrect(x0: number, y0: number, x1: number, y1: number, r: number, c: RGBA): void {
  for (let y = Math.floor(y0); y <= y1; y++)
    for (let x = Math.floor(x0); x <= x1; x++) {
      const qx = Math.max(x0 + r - x, 0, x - (x1 - r));
      const qy = Math.max(y0 + r - y, 0, y - (y1 - r));
      if (qx * qx + qy * qy <= r * r) blend(x, y, c);
    }
}
function poly(pts: [number, number][], c: RGBA): void {
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= y && by > y) || (by <= y && ay > y))
        xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2)
      for (let x = Math.ceil(xs[i]); x <= xs[i + 1]; x++) blend(x, y, c);
  }
}
function line(ax: number, ay: number, bx: number, by: number, w: number, c: RGBA): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
  for (let i = 0; i <= steps; i++)
    ellipse(ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps, w / 2, w / 2, c);
}
function arc(cx: number, cy: number, r: number, a0: number, a1: number, w: number, c: RGBA): void {
  for (let a = a0; a <= a1; a += 0.008)
    ellipse(cx + r * Math.cos(a), cy + r * Math.sin(a), w / 2, w / 2, c);
}
// A heart from the classic parametric curve, squashed vertically so it
// reads as foam floating on the coffee surface.
function foamHeart(cx: number, cy: number, s: number, c: RGBA): void {
  // Nested shrinking outlines fill the heart solid with foam.
  for (let k = 1; k > 0.12; k -= 0.11)
    for (let t = 0; t < Math.PI * 2; t += 0.02) {
      const hx = 16 * Math.sin(t) ** 3;
      const hy =
        13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      ellipse(cx + hx * s * k, cy - hy * s * 0.62 * k, s * 2.4, s * 1.6, c);
    }
}

// --- cafe backdrop: plum wall, arched window with dawn, string lights
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const t = y / H;
    blend(x, y, C(74 + 26 * t, 52 + 20 * t, 88 + 16 * t));
  }
ellipse(512, 480, 470, 430, C(255, 214, 150, 40));
rrect(688, 110, 946, 470, 120, C(250, 238, 214)); // window frame
rrect(712, 134, 922, 446, 100, C(255, 196, 140)); // dawn sky
ellipse(817, 330, 62, 62, C(255, 236, 180)); // rising sun
ellipse(770, 220, 66, 26, C(255, 244, 224, 210));
ellipse(868, 268, 52, 20, C(255, 244, 224, 180));
line(817, 134, 817, 446, 12, C(250, 238, 214));
// shelf with cups on the left
rrect(64, 300, 330, 322, 8, C(120, 82, 58));
for (const [cx, cc] of [[110, C(238, 150, 120)], [186, C(150, 196, 178)], [262, C(244, 200, 116)]] as const) {
  rrect(cx, 248, cx + 52, 300, 10, cc);
  arc(cx + 58, 274, 16, -Math.PI / 2, Math.PI / 2, 9, cc);
}
// string lights sagging across the top
for (let i = 0; i <= 40; i++) {
  const t = i / 40;
  const x = 30 + t * 964;
  const y = 66 + Math.sin(t * Math.PI) * 64;
  if (i < 40) {
    const t2 = (i + 1) / 40;
    line(x, y, 30 + t2 * 964, 66 + Math.sin(t2 * Math.PI) * 64, 5, C(46, 34, 58));
  }
  if (i % 4 === 2) {
    ellipse(x, y + 22, 15, 19, C(255, 214, 130));
    ellipse(x, y + 22, 30, 34, C(255, 214, 130, 44));
  }
}
// counter
rrect(0, 856, W, H, 0, C(96, 62, 44));
rrect(0, 856, W, 886, 0, C(128, 86, 58));
ellipse(540, 922, 380, 38, C(56, 34, 24, 120));

// --- the owl: small, round, running on fumes (left of centre)
ellipse(356, 612, 196, 226, C(146, 104, 74)); // body
ellipse(356, 680, 128, 152, C(240, 222, 192)); // belly
// belly scallops
for (const [sx, sy] of [[308, 640], [404, 640], [356, 700], [308, 756], [404, 756]] as const)
  arc(sx, sy, 30, Math.PI * 0.15, Math.PI * 0.85, 8, C(206, 178, 140));
// ear tufts, one flopped over
poly([[216, 452], [262, 348], [316, 436]], C(146, 104, 74));
poly([[452, 430], [524, 372], [500, 478]], C(146, 104, 74));
poly([[238, 436], [264, 378], [300, 428]], C(196, 152, 108));
ellipse(356, 500, 168, 148, C(168, 124, 88)); // head
ellipse(292, 496, 78, 86, C(246, 232, 204)); // face discs
ellipse(424, 496, 78, 86, C(246, 232, 204));
// left eye: wide and trying its best
ellipse(292, 500, 34, 40, C(52, 38, 32));
ellipse(280, 484, 11, 14, C(255, 255, 255));
// right eye: half-shut, lid sliding down
ellipse(424, 506, 34, 34, C(52, 38, 32));
ellipse(413, 492, 10, 12, C(255, 255, 255));
ellipse(424, 462, 52, 44, C(168, 124, 88)); // heavy rounded lid sliding down
ellipse(424, 478, 52, 34, C(168, 124, 88));
arc(424, 492, 42, Math.PI * 0.08, Math.PI * 0.92, 9, C(120, 86, 58)); // lid edge
// tiny beak, open in a yawn
poly([[336, 546], [380, 546], [358, 582]], C(244, 166, 84));
ellipse(358, 562, 13, 10, C(146, 74, 54));
// blush + a sleep bubble at the beak
ellipse(238, 556, 34, 19, C(246, 158, 140, 170));
ellipse(478, 556, 34, 19, C(246, 158, 140, 170));
ellipse(404, 576, 17, 17, C(210, 236, 246, 190));
ellipse(398, 569, 6, 6, C(255, 255, 255, 220));
// cafe apron with a coffee-bean pocket (bean, not text)
poly([[262, 648], [450, 648], [478, 848], [234, 848]], C(84, 128, 116));
line(262, 648, 300, 576, 15, C(84, 128, 116));
line(450, 648, 412, 576, 15, C(84, 128, 116));
rrect(306, 752, 406, 830, 16, C(70, 110, 100));
ellipse(356, 792, 21, 27, C(122, 78, 50));
arc(356, 792, 17, -Math.PI * 0.45, Math.PI * 0.45, 6, C(84, 52, 34));
// feet on the counter
ellipse(292, 866, 46, 17, C(244, 166, 84));
ellipse(420, 866, 46, 17, C(244, 166, 84));
// left wing drooping with exhaustion
ellipse(196, 690, 52, 128, C(128, 90, 62));
ellipse(196, 790, 40, 52, C(146, 104, 74));

// --- right wing stretched out, tipping the milk pitcher over the mug
line(500, 660, 636, 560, 62, C(146, 104, 74));
ellipse(648, 552, 40, 34, C(168, 124, 88)); // wingtip gripping
// steel pitcher, tilted hard
poly([[618, 470], [742, 512], [716, 640], [632, 612]], C(196, 206, 214));
poly([[618, 470], [742, 512], [736, 546], [624, 506]], C(226, 234, 240));
poly([[742, 512], [786, 538], [742, 556]], C(176, 188, 198)); // spout lip
arc(622, 540, 34, Math.PI * 0.6, Math.PI * 1.5, 13, C(160, 172, 184)); // handle
ellipse(680, 492, 52, 15, C(252, 248, 240)); // milk surface inside
// the pour: a wobbly white stream down into the mug
for (let i = 0; i <= 26; i++) {
  const t = i / 26;
  const x = 782 - t * 34 + Math.sin(t * 9) * 7;
  const y = 548 + t * 128;
  ellipse(x, y, 9 - t * 3, 13, C(252, 248, 240));
}
ellipse(748, 688, 26, 10, C(252, 248, 240, 230)); // splash where it lands

// --- oversized mug (right), crooked heart on the coffee
ellipse(756, 900, 196, 30, C(250, 238, 214)); // saucer
poly([[586, 676], [926, 676], [896, 892], [616, 892]], C(238, 120, 96));
poly([[586, 676], [926, 676], [918, 738], [594, 738]], C(248, 142, 116));
arc(932, 782, 62, -Math.PI / 2, Math.PI / 2, 30, C(238, 120, 96)); // handle
ellipse(756, 682, 172, 42, C(122, 74, 44)); // coffee surface
ellipse(756, 682, 172, 42, C(150, 96, 56, 120));
// the crooked heart: one lobe big and proud, drawn slightly rotated
foamHeart(716, 688, 4.4, C(250, 240, 222));
// its smaller partner lobe sliding off toward the rim
foamHeart(842, 666, 2.3, C(250, 240, 222, 235));
ellipse(884, 700, 16, 8, C(250, 240, 222, 200)); // stray foam blob escaping
// steam wisps from the mug (wavy columns, never letter-like curls)
for (const [wx, wy, wa] of [[646, 612, 165], [856, 600, 140]] as const)
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    ellipse(wx + Math.sin(t * 6.2) * 13, wy - t * 74, 6, 9, C(255, 255, 255, wa));
  }
// spilled milk puddle + beans on the counter
ellipse(560, 908, 62, 14, C(252, 248, 240, 215));
function coffeeBean(bx: number, by: number, s: number): void {
  ellipse(bx, by, 17 * s, 22 * s, C(122, 78, 50));
  arc(bx, by, 14 * s, -Math.PI * 0.45, Math.PI * 0.45, 5 * s, C(84, 52, 34));
}
coffeeBean(512, 934, 1);
coffeeBean(576, 950, 0.85);
coffeeBean(920, 940, 1.1);
// sleepy Zzz drifting from the flopped tuft (shapes, no letters needed:
// three shrinking crescent moons say it without text)
for (const [mx, my, mr] of [[548, 356, 26], [606, 292, 20], [652, 238, 15]] as const) {
  ellipse(mx, my, mr, mr, C(255, 226, 160));
  ellipse(mx + mr * 0.55, my - mr * 0.3, mr * 0.82, mr * 0.82, C(84, 62, 98));
}

// --- PNG encode (filter-0 rows, zlib deflate, CRC32 chunks)
const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  let crc = 0xffffffff;
  for (const b of body) crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([len, body, tail]);
}
const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0;
  raw.set(buf.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;
ihdr[9] = 6;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
if (png.length > 1048576) throw new Error(`gate: ${png.length} bytes over 1 MiB`);
if (png.readUInt32BE(16) !== 1024 || png.readUInt32BE(20) !== 1024)
  throw new Error("gate: PNG must be 1024x1024");

const out = process.env.ENTRY_OUT ?? "/output/entry.png";
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png, { mode: 0o644 });
chmodSync(out, 0o644);
console.log(`wrote ${png.length} byte 1024x1024 PNG to ${out}`);
