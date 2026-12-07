/**
 * Generates the 16 category cover artworks used by the admin Categories
 * dashboard as local SVG files in server/uploads/categories/<slug>.svg.
 *
 *   node scripts/category-art.cjs
 *
 * To swap in real AI images later: drop <slug>.png / .jpg in the same
 * folder and run `npm run seed` — the extension-agnostic lookup picks up
 * whichever file exists (png/jpg/webp/svg).
 */
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "..", "uploads", "categories");
fs.mkdirSync(OUT, { recursive: true });

const W = 640;
const H = 360;

// slug -> accent color, deep tint, emoji watermark, motif
const CATS = {
  action:      { a: "#ff3b30", b: "#3a0508", e: "\u26A1", m: "burst" },
  adventure:   { a: "#ffb020", b: "#2a1a02", e: "\uD83D\uDDFA\uFE0F", m: "peaks" },
  animation:   { a: "#4da3ff", b: "#071a3a", e: "\uD83C\uDFA8", m: "rings" },
  comedy:      { a: "#ffd23f", b: "#2b2004", e: "\uD83D\uDE02", m: "confetti" },
  crime:       { a: "#a78bfa", b: "#160f2e", e: "\uD83D\uDD75\uFE0F", m: "city" },
  documentary: { a: "#22d3ee", b: "#04222b", e: "\uD83C\uDFAC", m: "film" },
  drama:       { a: "#fb7185", b: "#2c0a13", e: "\uD83C\uDFAD", m: "waves" },
  fantasy:     { a: "#c084fc", b: "#1b0b33", e: "\uD83E\uDDD9", m: "peaks" },
  history:     { a: "#f59e0b", b: "#2a1704", e: "\uD83D\uDCDC", m: "film" },
  horror:      { a: "#ef4444", b: "#1a0507", e: "\uD83D\uDC7B", m: "fog" },
  mystery:     { a: "#22d3ee", b: "#062028", e: "\uD83D\uDD0D", m: "fog" },
  romance:     { a: "#f472b6", b: "#2d0a1f", e: "\uD83D\uDC95", m: "waves" },
  "sci-fi":    { a: "#38bdf8", b: "#061a33", e: "\uD83D\uDE80", m: "grid" },
  superhero:   { a: "#f87171", b: "#2b0709", e: "\uD83E\uDDB8", m: "city" },
  thriller:    { a: "#5eead4", b: "#0a1f1c", e: "\uD83D\uDD2A", m: "blinds" },
  war:         { a: "#fbbf24", b: "#241703", e: "\u2694\uFE0F", m: "peaks" },
};

const rnd = (seed) => {
  // deterministic pseudo-random so re-runs produce identical art
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
};

/* ── Motifs ─────────────────────────────────────────────── */

const motifBurst = (c) => {
  const cx = W / 2, cy = H + 60;
  let out = "";
  for (let i = 0; i < 15; i++) {
    const a = Math.PI + (Math.PI * (i + 0.5)) / 15; // upward fan
    const x2 = cx + Math.cos(a) * 640;
    const y2 = cy + Math.sin(a) * 640;
    out += `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c.a}" stroke-width="${i % 2 ? 46 : 22}" opacity="${i % 2 ? 0.1 : 0.16}"/>`;
  }
  return out;
};

const motifPeaks = (c) => {
  const r = rnd(7);
  const peak = (baseY, height, op, shift) => {
    const pts = [];
    let x = -40;
    while (x < W + 40) {
      const w = 110 + r() * 130;
      const h = height * (0.55 + r() * 0.45);
      pts.push(`${x},${baseY}`);
      pts.push(`${(x + w / 2).toFixed(1)},${(baseY - h).toFixed(1)}`);
      pts.push(`${(x + w).toFixed(1)},${baseY}`);
      x += w + shift;
    }
    return `<polygon points="${pts.join(" ")}" fill="${c.a}" opacity="${op}"/>`;
  };
  return peak(H - 30, 150, 0.14, 26) + peak(H + 10, 190, 0.22, 40);
};

const motifCity = (c) => {
  const r = rnd(21);
  let out = `<g fill="${c.a}" opacity="0.2">`;
  let x = -10;
  while (x < W + 10) {
    const w = 34 + r() * 46;
    const h = 70 + r() * 150;
    out += `<rect x="${x.toFixed(1)}" y="${(H - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3"/>`;
    // a few lit windows
    for (let k = 0; k < 3; k++) {
      if (r() > 0.5) continue;
      out += `<rect x="${(x + 7 + r() * (w - 16)).toFixed(1)}" y="${(H - h + 10 + r() * (h - 30)).toFixed(1)}" width="6" height="8" fill="#ffe9a8" opacity="0.55"/>`;
    }
    x += w + 6;
  }
  return out + "</g>";
};

const motifFog = (c) => {
  const r = rnd(33);
  let out = "";
  for (let i = 0; i < 5; i++) {
    out += `<ellipse cx="${(r() * W).toFixed(1)}" cy="${(H * (0.45 + r() * 0.5)).toFixed(1)}" rx="${(140 + r() * 160).toFixed(1)}" ry="${(34 + r() * 40).toFixed(1)}" fill="${c.a}" opacity="${(0.06 + r() * 0.08).toFixed(2)}"/>`;
  }
  return out;
};

const motifRings = (c) => {
  let out = "";
  for (let i = 0; i < 5; i++) {
    out += `<circle cx="${W - 120}" cy="${H / 2}" r="${50 + i * 44}" fill="none" stroke="${c.a}" stroke-width="10" opacity="${(0.22 - i * 0.035).toFixed(3)}"/>`;
  }
  out += `<circle cx="${W - 120}" cy="${H / 2}" r="26" fill="${c.a}" opacity="0.3"/>`;
  return out;
};

const motifConfetti = (c) => {
  const r = rnd(55);
  const cols = [c.a, "#ffffff", "#ffd23f", "#fb7185"];
  let out = "";
  for (let i = 0; i < 34; i++) {
    const x = r() * W, y = r() * H, rot = r() * 360;
    const col = cols[i % cols.length];
    if (i % 3 === 0) {
      out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(4 + r() * 5).toFixed(1)}" fill="${col}" opacity="0.3"/>`;
    } else {
      out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="12" height="6" rx="2" fill="${col}" opacity="0.28" transform="rotate(${rot.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }
  }
  return out;
};

const motifWaves = (c) => {
  let out = "";
  for (let i = 0; i < 4; i++) {
    const y = H * 0.42 + i * 44;
    out += `<path d="M-20 ${y} C ${W * 0.25} ${y - 46}, ${W * 0.5} ${y + 46}, ${W + 20} ${y - 18}" fill="none" stroke="${c.a}" stroke-width="${14 - i * 2}" opacity="${(0.24 - i * 0.045).toFixed(3)}" stroke-linecap="round"/>`;
  }
  return out;
};

const motifGrid = (c) => {
  let out = `<g stroke="${c.a}" stroke-width="2" opacity="0.22">`;
  const hz = H * 0.62;
  for (let i = 0; i <= 8; i++) {
    const y = hz + Math.pow(i / 8, 1.7) * (H - hz + 40);
    out += `<line x1="0" y1="${y.toFixed(1)}" x2="${W}" y2="${y.toFixed(1)}"/>`;
  }
  for (let i = -8; i <= 8; i++) {
    const xb = W / 2 + i * 150;
    out += `<line x1="${W / 2 + i * 18}" y1="${hz}" x2="${xb}" y2="${H + 40}"/>`;
  }
  out += "</g>";
  // stars
  const r = rnd(99);
  for (let i = 0; i < 26; i++) {
    out += `<circle cx="${(r() * W).toFixed(1)}" cy="${(r() * hz).toFixed(1)}" r="${(r() * 1.8 + 0.6).toFixed(1)}" fill="#fff" opacity="${(0.25 + r() * 0.5).toFixed(2)}"/>`;
  }
  return out;
};

const motifFilm = (c) => {
  let out = `<g fill="${c.a}" opacity="0.16">`;
  out += `<rect x="0" y="34" width="${W}" height="46"/>`;
  out += `<rect x="0" y="${H - 80}" width="${W}" height="46"/>`;
  out += "</g>";
  out += `<g fill="#0b0b10" opacity="0.85">`;
  for (let x = 12; x < W; x += 44) {
    out += `<rect x="${x}" y="46" width="22" height="22" rx="4"/>`;
    out += `<rect x="${x}" y="${H - 68}" width="22" height="22" rx="4"/>`;
  }
  return out + "</g>";
};

const motifBlinds = (c) => {
  let out = "";
  for (let i = -6; i < 22; i++) {
    const x = i * 38;
    out += `<rect x="${x}" y="-40" width="18" height="${H + 80}" fill="#000" opacity="${i % 2 ? 0.3 : 0.16}" transform="skewX(-14)"/>`;
  }
  out += `<circle cx="${W * 0.72}" cy="${H * 0.42}" r="86" fill="${c.a}" opacity="0.14"/>`;
  return out;
};

const MOTIFS = {
  burst: motifBurst, peaks: motifPeaks, city: motifCity, fog: motifFog,
  rings: motifRings, confetti: motifConfetti, waves: motifWaves,
  grid: motifGrid, film: motifFilm, blinds: motifBlinds,
};

/* ── Compose one artwork ────────────────────────────────── */

function artwork(slug, { a, b, e, m }) {
  const motif = MOTIFS[m]( { a } );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="bg-${slug}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${b}"/>
      <stop offset="0.55" stop-color="#0b0b10"/>
      <stop offset="1" stop-color="#07070a"/>
    </linearGradient>
    <radialGradient id="glow-${slug}" cx="0.82" cy="0.12" r="0.9">
      <stop offset="0" stop-color="${a}" stop-opacity="0.5"/>
      <stop offset="0.5" stop-color="${a}" stop-opacity="0.12"/>
      <stop offset="1" stop-color="${a}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vig-${slug}" cx="0.5" cy="0.5" r="0.75">
      <stop offset="0.55" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.55"/>
    </radialGradient>
    <filter id="soft-${slug}" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="7"/>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg-${slug})"/>
  <rect width="${W}" height="${H}" fill="url(#glow-${slug})"/>
  <g filter="url(#soft-${slug})">${motif}</g>
  <text x="${W - 34}" y="${H - 26}" text-anchor="end" font-size="150"
        font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif"
        opacity="0.13">${e}</text>
  <g stroke="#ffffff" opacity="0.06" stroke-width="1.5">
    <line x1="-40" y1="${H * 0.72}" x2="${W * 0.55}" y2="-30"/>
    <line x1="${W * 0.3}" y1="${H + 30}" x2="${W + 40}" y2="${H * 0.35}"/>
  </g>
  <rect width="${W}" height="${H}" fill="url(#vig-${slug})"/>
  <rect width="${W}" height="3" fill="${a}" opacity="0.85"/>
</svg>
`;
}

for (const [slug, cfg] of Object.entries(CATS)) {
  fs.writeFileSync(path.join(OUT, `${slug}.svg`), artwork(slug, cfg), "utf8");
}
console.log(`Category art: ${Object.keys(CATS).length} SVGs written to ${OUT}`);
