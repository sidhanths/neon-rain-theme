// Builds the Neon Rain backdrop SVG once, deterministically, and writes it
// out as a constant module for the mod plus a raw .svg for previewing.
import { writeFileSync } from 'node:fs'

const [, , tsOut, svgOut] = process.argv
const W = 1600
const H = 900

let seed = 0x5eed1234
const rnd = () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const rr = (a, b) => a + (b - a) * rnd()
const ri = (a, b) => Math.floor(rr(a, b + 1))
const f = n => String(Math.round(n * 10) / 10)

// A skyline layer: one silhouette path, taller toward both edges so the
// middle of the screen, where the words sit, stays open sky.
function skyline({ minW, maxW, baseH, ampH, edgePow, setback, antenna }) {
  const blds = []
  let x = -40
  while (x < W + 40) {
    const w = ri(minW, maxW)
    const cx = x + w / 2
    const e = Math.pow(Math.min(1, Math.abs(cx - W / 2) / (W / 2)), edgePow)
    const hgt = baseH + ampH * (0.3 + 0.7 * e) * (0.35 + 0.65 * rnd())
    const top = Math.round(H - hgt)
    const b = { x, w, top, st: 0, sw: 0, ant: null }
    if (rnd() < setback && w > 40) {
      b.st = ri(14, 36)
      b.sw = Math.round(w * 0.2)
    }
    if (rnd() < antenna) {
      b.ant = { x: x + Math.round(w / 2), top: top - ri(26, 80) }
    }
    blds.push(b)
    x += w
  }
  let d = `M-40 ${H}`
  for (const b of blds) {
    if (b.st) {
      d += `V${b.top + b.st}H${b.x + b.sw}V${b.top}`
    } else {
      d += `V${b.top}`
    }
    if (b.ant) {
      d += `H${b.ant.x - 1.5}V${b.ant.top}H${b.ant.x + 1.5}V${b.top}`
    }
    if (b.st) {
      d += `H${b.x + b.w - b.sw}V${b.top + b.st}H${b.x + b.w}`
    } else {
      d += `H${b.x + b.w}`
    }
  }
  d += `V${H}Z`
  return { d, blds }
}

// Lit windows, grouped by color so each group is one path.
function windows(blds, { cp, rp, ww, wh, pMin, pMax, palette, flickerShare }) {
  const groups = Object.fromEntries(palette.map(p => [p.key, '']))
  let flicker = ''
  for (const b of blds) {
    const p = rr(pMin, pMax)
    const y0 = b.top + b.st + 10
    for (let y = y0; y < H - 10; y += rp) {
      for (let x = b.x + 5; x + ww < b.x + b.w - 4; x += cp) {
        if (rnd() > p) continue
        const cell = `M${x} ${y}h${ww}v${wh}h-${ww}z`
        if (rnd() < flickerShare) {
          flicker += cell
          continue
        }
        let roll = rnd()
        for (const c of palette) {
          roll -= c.weight
          if (roll <= 0) {
            groups[c.key] += cell
            break
          }
        }
      }
    }
  }
  return { groups, flicker }
}

// Rain: each streak twice, the copy one tile up and one slant back, so the
// layer loops without a seam as it slides down along the slant.
const SLANT = 0.12
const SHIFT_X = Math.round(H * SLANT)
function rain(n, len) {
  let d = ''
  for (let i = 0; i < n; i++) {
    const x = rr(-130, W + 10)
    const y = rr(0, H)
    const l = len * rr(0.7, 1.3)
    const seg = `l${f(l * SLANT)} ${f(l)}`
    d += `M${f(x)} ${f(y)}${seg}M${f(x - SHIFT_X)} ${f(y - H)}${seg}`
  }
  return d
}

const far = skyline({ minW: 22, maxW: 58, baseH: 230, ampH: 250, edgePow: 1.1, setback: 0.25, antenna: 0.12 })
const mid = skyline({ minW: 38, maxW: 92, baseH: 150, ampH: 470, edgePow: 1.4, setback: 0.4, antenna: 0.3 })
const near = skyline({ minW: 60, maxW: 130, baseH: 50, ampH: 470, edgePow: 2.4, setback: 0.3, antenna: 0.2 })

const farWin = windows(far.blds, {
  cp: 7, rp: 10, ww: 2, wh: 3, pMin: 0.04, pMax: 0.14, flickerShare: 0,
  palette: [{ key: 'a', weight: 0.6 }, { key: 'b', weight: 0.4 }],
})
const midWin = windows(mid.blds, {
  cp: 11, rp: 15, ww: 4, wh: 6, pMin: 0.03, pMax: 0.2, flickerShare: 0.08,
  palette: [{ key: 'warm', weight: 0.45 }, { key: 'cyan', weight: 0.35 }, { key: 'pink', weight: 0.2 }],
})
const nearWin = windows(near.blds, {
  cp: 16, rp: 22, ww: 6, wh: 9, pMin: 0.02, pMax: 0.08, flickerShare: 0.1,
  palette: [{ key: 'warm', weight: 0.5 }, { key: 'cyan', weight: 0.5 }],
})

// Neon signs hung off the side of the taller middle-layer towers.
const NEON = ['#ff3ec9', '#2de2e6', '#ffb547', '#b77cff']
let signs = ''
let used = 0
for (const b of mid.blds) {
  if (used >= 9 || b.top > 620 || b.w < 44 || rnd() < 0.3) continue
  const color = NEON[used % NEON.length]
  const sx = b.x + (rnd() < 0.5 ? -7 : b.w - 5)
  const sy = b.top + b.st + ri(24, 70)
  const sh = ri(64, 130)
  let ticks = ''
  for (let ty = sy + 10; ty < sy + sh - 8; ty += 13) {
    ticks += `M${sx + 3} ${ty}h${ri(3, 6)}`
    if (rnd() < 0.5) ticks += `M${sx + 5} ${ty + 4}v4`
  }
  const cls = used % 3 === 1 ? 'n2' : 'n1'
  signs +=
    `<g class="${cls}" style="animation-delay:-${ri(0, 9)}s">` +
    `<rect x="${sx}" y="${sy}" width="12" height="${sh}" rx="2" fill="none" stroke="${color}" stroke-width="9" stroke-opacity=".16"/>` +
    `<rect x="${sx}" y="${sy}" width="12" height="${sh}" rx="2" fill="#0b0716" stroke="${color}" stroke-width="2"/>` +
    `<path d="${ticks}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/>` +
    `</g>`
  used++
}

// Thin neon strips along some roof edges.
let roofC = ''
let roofM = ''
for (const b of mid.blds) {
  if (b.top > 700 || rnd() > 0.28) continue
  const seg = `M${b.x + b.sw + 2} ${b.top + 1}h${b.w - 2 * b.sw - 4}`
  if (rnd() < 0.5) roofC += seg
  else roofM += seg
}
const roofs =
  `<path d="${roofC}" stroke="#2de2e6" stroke-opacity=".18" stroke-width="7" fill="none"/>` +
  `<path d="${roofC}" stroke="#7af6ff" stroke-opacity=".8" stroke-width="1.4" fill="none"/>` +
  `<path d="${roofM}" stroke="#ff3ec9" stroke-opacity=".18" stroke-width="7" fill="none"/>` +
  `<path d="${roofM}" stroke="#ff8ae0" stroke-opacity=".8" stroke-width="1.4" fill="none"/>`

// One wide billboard on a tower left of center.
const board = mid.blds.find(b => b.x > 180 && b.x < 520 && b.top < 600 && b.w >= 60) ?? mid.blds[6]
const bx = board.x + Math.round(board.w / 2) - 62
const by = board.top + board.st + 34
const billboard =
  `<g class="n1" style="animation-delay:-3s">` +
  `<rect x="${bx}" y="${by}" width="124" height="46" rx="3" fill="none" stroke="#2de2e6" stroke-width="10" stroke-opacity=".14"/>` +
  `<rect x="${bx}" y="${by}" width="124" height="46" rx="3" fill="#07111a" stroke="#2de2e6" stroke-width="2"/>` +
  `<circle cx="${bx + 23}" cy="${by + 23}" r="11" fill="none" stroke="#ff3ec9" stroke-width="2"/>` +
  `<path d="M${bx + 44} ${by + 15}h62M${bx + 44} ${by + 24}h44M${bx + 44} ${by + 33}h54" fill="none" stroke="#7af6ff" stroke-width="2" stroke-linecap="round"/>` +
  `</g>`

// Red beacons on the antennas.
let beacons = ''
for (const b of [...mid.blds, ...far.blds]) {
  if (!b.ant) continue
  beacons += `<g class="bc" style="animation-delay:-${f(rr(0, 3))}s"><circle cx="${b.ant.x}" cy="${b.ant.top}" r="6" fill="#ff3355" fill-opacity=".22"/><circle cx="${b.ant.x}" cy="${b.ant.top}" r="1.8" fill="#ff5a73"/></g>`
}

const car = (cls, delay) =>
  `<g class="${cls}" style="animation-delay:-${delay}s"><path d="M0 0h-38" stroke="#ffe2a8" stroke-opacity=".35" stroke-width="1.4"/><circle r="2.1" fill="#fff4d6"/><circle cx="-7" cy="0" r="1.3" fill="#ff4d6d"/></g>`

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">` +
  `<style>` +
  `.rf{animation:fall 3.6s linear infinite}` +
  `.rm{animation:fall 2.4s linear infinite}` +
  `.rp{animation:fall 2.1s linear infinite}` +
  `.rn{animation:fall 1.5s linear infinite}` +
  `@keyframes fall{from{transform:translate(0,0)}to{transform:translate(${SHIFT_X}px,${H}px)}}` +
  `.n1{animation:breathe 7s ease-in-out infinite}` +
  `@keyframes breathe{0%,100%{opacity:1}50%{opacity:.72}}` +
  `.n2{animation:buzz 13s linear infinite}` +
  `@keyframes buzz{0%,61%,66%,100%{opacity:1}63.5%{opacity:.35}}` +
  `.wf{animation:wink 11s linear infinite}` +
  `@keyframes wink{0%,44%,52%,100%{opacity:.75}48%{opacity:.12}}` +
  `.bc{animation:pulse 3s ease-in-out infinite}` +
  `@keyframes pulse{0%,100%{opacity:1}50%{opacity:.25}}` +
  `.sl1{transform-origin:330px 900px;animation:sweep 24s ease-in-out infinite alternate}` +
  `.sl2{transform-origin:1290px 900px;animation:sweep 29s ease-in-out -11s infinite alternate-reverse}` +
  `@keyframes sweep{from{transform:rotate(-17deg)}to{transform:rotate(15deg)}}` +
  `.fg1{animation:drift 52s ease-in-out infinite alternate}` +
  `.fg2{animation:drift 67s ease-in-out -20s infinite alternate-reverse}` +
  `@keyframes drift{from{transform:translate(-70px,0)}to{transform:translate(70px,0)}}` +
  `.hz{animation:glow 14s ease-in-out infinite}` +
  `@keyframes glow{0%,100%{opacity:1}50%{opacity:.78}}` +
  `.k1{animation:fly1 48s linear infinite}` +
  `@keyframes fly1{from{transform:translate(-140px,250px)}to{transform:translate(1740px,215px)}}` +
  `.k2{animation:fly2 61s linear infinite}` +
  `@keyframes fly2{from{transform:translate(1740px,330px) scale(-1,1)}to{transform:translate(-140px,350px) scale(-1,1)}}` +
  `.k3{animation:fly3 83s linear infinite}` +
  `@keyframes fly3{from{transform:translate(-140px,160px) scale(.7)}to{transform:translate(1740px,140px) scale(.7)}}` +
  `</style>` +
  `<defs>` +
  `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0" stop-color="#030209"/><stop offset=".42" stop-color="#0b0720"/><stop offset=".72" stop-color="#241038"/><stop offset="1" stop-color="#3d0f48"/>` +
  `</linearGradient>` +
  `<radialGradient id="hzM" cx=".3" cy="1" r=".75"><stop offset="0" stop-color="#ff3ec9" stop-opacity=".5"/><stop offset=".55" stop-color="#ff3ec9" stop-opacity=".08"/><stop offset="1" stop-color="#ff3ec9" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="hzC" cx=".75" cy="1" r=".7"><stop offset="0" stop-color="#2de2e6" stop-opacity=".36"/><stop offset=".55" stop-color="#2de2e6" stop-opacity=".05"/><stop offset="1" stop-color="#2de2e6" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="cloud" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#6a3a8c" stop-opacity=".22"/><stop offset="1" stop-color="#6a3a8c" stop-opacity="0"/></radialGradient>` +
  `<linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#bff8ff" stop-opacity=".16"/><stop offset=".7" stop-color="#bff8ff" stop-opacity=".03"/><stop offset="1" stop-color="#bff8ff" stop-opacity="0"/></linearGradient>` +
  `<linearGradient id="foot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05030c" stop-opacity="0"/><stop offset="1" stop-color="#05030c" stop-opacity=".88"/></linearGradient>` +
  `<linearGradient id="crown" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020108" stop-opacity=".7"/><stop offset="1" stop-color="#020108" stop-opacity="0"/></linearGradient>` +
  `</defs>` +
  `<rect width="${W}" height="${H}" fill="url(#sky)"/>` +
  `<g class="hz"><rect width="${W}" height="${H}" fill="url(#hzM)"/><rect width="${W}" height="${H}" fill="url(#hzC)"/></g>` +
  `<g class="fg1"><ellipse cx="420" cy="170" rx="560" ry="120" fill="url(#cloud)"/><ellipse cx="1250" cy="110" rx="520" ry="95" fill="url(#cloud)"/></g>` +
  `<g class="sl1"><path d="M330 900L262 -60L398 -60Z" fill="url(#beam)"/></g>` +
  `<g class="sl2"><path d="M1290 900L1222 -60L1358 -60Z" fill="url(#beam)"/></g>` +
  `<path d="${far.d}" fill="#1a1035"/>` +
  `<path d="${farWin.groups.a}" fill="#8f7bd6" fill-opacity=".45"/>` +
  `<path d="${farWin.groups.b}" fill="#ff9ad8" fill-opacity=".35"/>` +
  `<g class="rf"><path d="${rain(120, 12)}" stroke="#a9c8ff" stroke-opacity=".16" stroke-width=".8" fill="none"/></g>` +
  car('k3', 30) +
  car('k1', 18) +
  `<g class="fg2"><ellipse cx="900" cy="560" rx="700" ry="90" fill="url(#cloud)"/></g>` +
  `<path d="${mid.d}" fill="#0f0a22"/>` +
  `<path d="${midWin.groups.warm}" fill="#ffc46b" fill-opacity=".6"/>` +
  `<path d="${midWin.groups.cyan}" fill="#5ff3ff" fill-opacity=".55"/>` +
  `<path d="${midWin.groups.pink}" fill="#ff7ad9" fill-opacity=".5"/>` +
  `<path class="wf" d="${midWin.flicker}" fill="#e9e4ff"/>` +
  `<g class="n1" style="animation-delay:-5s">${roofs}</g>` +
  signs +
  billboard +
  beacons +
  car('k2', 40) +
  `<g class="rm"><path d="${rain(80, 22)}" stroke="#9fe9ff" stroke-opacity=".22" stroke-width="1.1" stroke-linecap="round" fill="none"/></g>` +
  `<path d="${near.d}" fill="#06040e"/>` +
  `<path d="${nearWin.groups.warm}" fill="#ffb15c" fill-opacity=".35"/>` +
  `<path d="${nearWin.groups.cyan}" fill="#4fdcf0" fill-opacity=".3"/>` +
  `<path class="wf" style="animation-delay:-5s" d="${nearWin.flicker}" fill="#ffd9f3"/>` +
  `<g class="rp"><path d="${rain(26, 26)}" stroke="#ff7ad9" stroke-opacity=".2" stroke-width="1.1" stroke-linecap="round" fill="none"/></g>` +
  (() => {
    const d = rain(36, 46)
    return `<g class="rn"><path d="${d}" stroke="#c8f4ff" stroke-opacity=".06" stroke-width="4" stroke-linecap="round" fill="none"/><path d="${d}" stroke="#d8f8ff" stroke-opacity=".3" stroke-width="1.4" stroke-linecap="round" fill="none"/></g>`
  })() +
  `<rect width="${W}" height="160" fill="url(#crown)"/>` +
  `<rect y="620" width="${W}" height="280" fill="url(#foot)"/>` +
  `</svg>`

writeFileSync(svgOut, svg)
writeFileSync(
  tsOut,
  `// Generated: a dark cyberpunk skyline in the rain, drawn behind the conversation.\n` +
    `// Pure vector with CSS animation; written out once as a constant.\n` +
    `export const SCENE = ${JSON.stringify(svg)}\n`,
)
console.log('chars', svg.length, 'signs', used)
