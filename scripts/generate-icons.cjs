/**
 * Renders the Topset app icons — three stacked bars, the top set in the accent — to PNG.
 * No dependencies: the mark is plain geometry, rasterised here with 4× supersampling and
 * written with Node's own zlib. Run with `npm run icons` after changing the colours below.
 */
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')

const BACKGROUND = [0x0a, 0x0a, 0x0a]
const ACCENT = [0xff, 0x75, 0x27]
const INK = [0xf5, 0xf4, 0xf2]

/** The mark on a 64-unit grid: x, y, width, height, colour, opacity. */
const BARS = [
  [14, 17, 36, 8, ACCENT, 1],
  [14, 28, 27, 8, INK, 0.38],
  [14, 39, 18, 8, INK, 0.2],
]

const OUT = path.join(__dirname, '..', 'public', 'icons')

/** Signed distance to a rounded rectangle; negative inside. */
function roundedRect(px, py, x, y, w, h, r) {
  const cx = x + w / 2
  const cy = y + h / 2
  const dx = Math.abs(px - cx) - (w / 2 - r)
  const dy = Math.abs(py - cy) - (h / 2 - r)
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r
}

/**
 * @param size   output edge in px
 * @param scale  size of the mark relative to the canvas (maskable icons keep it inside the safe zone)
 * @param corner corner radius of the tile on the 64-unit grid, or 0 for a full-bleed square
 */
function render(size, { scale = 1, corner = 0 } = {}) {
  const SS = 4
  const data = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          // Sample position on the 64-unit grid.
          const u = ((x + (sx + 0.5) / SS) / size) * 64
          const v = ((y + (sy + 0.5) / SS) / size) * 64
          if (corner > 0 && roundedRect(u, v, 0, 0, 64, 64, corner) > 0) continue
          let c = BACKGROUND
          // The mark, scaled about the centre.
          const mu = (u - 32) / scale + 32
          const mv = (v - 32) / scale + 32
          for (const [bx, by, bw, bh, colour, opacity] of BARS) {
            if (roundedRect(mu, mv, bx, by, bw, bh, bh / 2) <= 0) {
              c = [0, 1, 2].map((i) => BACKGROUND[i] + (colour[i] - BACKGROUND[i]) * opacity)
              break
            }
          }
          r += c[0]
          g += c[1]
          b += c[2]
          a += 1
        }
      }
      const i = (y * size + x) * 4
      const n = SS * SS
      if (a > 0) {
        data[i] = Math.round(r / a)
        data[i + 1] = Math.round(g / a)
        data[i + 2] = Math.round(b / a)
      }
      data[i + 3] = Math.round((a / n) * 255)
    }
  }
  return encodePng(size, size, data)
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buffer) {
  let c = 0xffffffff
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, body) {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(body.length, 0)
  head.write(type, 4, 'ascii')
  const tail = Buffer.alloc(4)
  tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0)
  return Buffer.concat([head, body, tail])
}

function encodePng(width, height, rgba) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8 // bit depth
  header[9] = 6 // RGBA
  const rows = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    rgba.copy(rows, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

fs.mkdirSync(OUT, { recursive: true })
const icons = {
  // Rounded tiles for launchers that show the icon as it is.
  'icon-192.png': render(192, { corner: 14 }),
  'icon-512.png': render(512, { corner: 14 }),
  // Full bleed, mark inside the central safe zone: the platform applies its own mask.
  'icon-maskable-512.png': render(512, { scale: 0.74 }),
  // iOS rounds the corners itself and does not want transparency.
  'apple-touch-icon.png': render(180, { scale: 0.92 }),
}
for (const [name, png] of Object.entries(icons)) {
  fs.writeFileSync(path.join(OUT, name), png)
  console.log(`${name}  ${png.length} bytes`)
}
