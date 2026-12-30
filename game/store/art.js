// The drawing around the store pictures: sky, light and flying pieces, after the app icon. Everything is SVG, so it stays sharp at any size.
const COLORS = {
  coral: ['#FF8259', '#FB593D', '#B93A28'],
  blue: ['#5F7BFF', '#3F58F4', '#2338B5'],
  pink: ['#FF9FD2', '#F573B5', '#C24A8B'],
  yellow: ['#FFD877', '#FFB72E', '#D08A14'],
  green: ['#9BE86F', '#62CC4D', '#3C9A35'],
  aqua: ['#8FF0F4', '#4CD5E2', '#28A2B4'],
};
const SHAPES = { one: [[0, 0]], two: [[0, 0], [1, 0]], v: [[0, 0], [1, 0], [0, 1]], s: [[2, 0], [1, 1], [2, 1], [0, 2], [1, 2]], l: [[0, 0], [1, 0], [1, 1], [1, 2]], r: [[0, 0], [1, 0], [0, 1], [0, 2]] };

/** The union of squares as one path: rounded squares, bridges between them and filled middles. */
function body(cells, u) {
  const has = (x, y) => cells.some(([a, b]) => a === x && b === y);
  const g = u * 0.03;
  const r = u * 0.26;
  let d = '';
  const rect = (x, y, w, h, q = 0) => (d += q ? `M${x + q} ${y}h${w - 2 * q}a${q} ${q} 0 0 1 ${q} ${q}v${h - 2 * q}a${q} ${q} 0 0 1 ${-q} ${q}h${2 * q - w}a${q} ${q} 0 0 1 ${-q} ${-q}v${2 * q - h}a${q} ${q} 0 0 1 ${q} ${-q}z` : `M${x} ${y}h${w}v${h}h${-w}z`);
  for (const [x, y] of cells) {
    rect(x * u + g, y * u + g, u - 2 * g, u - 2 * g, r);
    if (has(x + 1, y)) rect(x * u + u / 2, y * u + g, u, u - 2 * g);
    if (has(x, y + 1)) rect(x * u + g, y * u + u / 2, u - 2 * g, u);
    // Inner corners get a small round, like the pieces in the game.
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) if (has(x + sx, y) && has(x, y + sy) && !has(x + sx, y + sy)) {
      const px = x * u + (sx > 0 ? u - g : g);
      const py = y * u + (sy > 0 ? u - g : g);
      const q = u * 0.14;
      d += `M${px} ${py}h${sx * q}a${q} ${q} 0 0 ${sx * sy > 0 ? 0 : 1} ${-sx * q} ${sy * q}z`;
    }
  }
  return d;
}

let n = 0;
/** One glossy piece. x and y are its middle. */
function piece(shape, color, x, y, u, turn = 0) {
  const cells = SHAPES[shape];
  const [light, mid, dark] = COLORS[color];
  const w = (Math.max(...cells.map((c) => c[0])) + 1) * u;
  const h = (Math.max(...cells.map((c) => c[1])) + 1) * u;
  const d = body(cells, u);
  const id = `p${n++}`;
  return `<g transform="translate(${x} ${y}) rotate(${turn}) translate(${-w / 2} ${-h / 2})">
<defs><linearGradient id="${id}" x1="0" y1="0" x2=".4" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${mid}"/></linearGradient><clipPath id="${id}c"><path d="${d}"/></clipPath><filter id="${id}b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${u * 0.035}"/></filter><filter id="${id}s" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${u * 0.12}"/></filter></defs>
<path d="${d}" fill="#1C5C8C" opacity=".35" transform="translate(0 ${u * 0.22})" filter="url(#${id}s)"/>
${[0.13, 0.1, 0.07, 0.035].map((o) => `<path d="${d}" fill="${dark}" transform="translate(0 ${u * o})"/>`).join('')}
<path d="${d}" fill="url(#${id})"/>
<g clip-path="url(#${id}c)"><path fill-rule="evenodd" d="M${-u} ${-u}h${w + 2 * u}v${h + 2 * u}h${-w - 2 * u}z" fill="none"/><g filter="url(#${id}b)"><path d="${d}" fill="#fff" opacity=".55" mask="url(#${id}m)"/></g></g>
<mask id="${id}m"><rect x="${-u}" y="${-u}" width="${w + 2 * u}" height="${h + 2 * u}" fill="#fff"/><path d="${d}" fill="#000" transform="translate(0 ${u * 0.06})"/></mask></g>`;
}

/** A drop of light that flies away from the middle: thin tail, round head. */
function streak(x, y, len, turn, color = '#FFF3D6', opacity = 1) {
  const t = len * 0.13;
  return `<path transform="translate(${x} ${y}) rotate(${turn})" opacity="${opacity}" fill="${color}" d="M0 0C${len * 0.35} ${-t * 0.5} ${len * 0.6} ${-t} ${len * 0.88} ${-t}A${t} ${t} 0 0 1 ${len * 0.88} ${t}C${len * 0.6} ${t} ${len * 0.35} ${t * 0.5} 0 0z"/>`;
}

const glow = (x, y, rx, ry, opacity) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#glow)" opacity="${opacity}"/>`;
const svg = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="position:absolute;inset:0"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7CCDF7"/><stop offset=".5" stop-color="#97DCFB"/><stop offset="1" stop-color="#7CCDF7"/></linearGradient><radialGradient id="glow"><stop stop-color="#FFF0CC"/><stop offset=".45" stop-color="#FFEBC0" stop-opacity=".6"/><stop offset="1" stop-color="#FFEBC0" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#sky)"/>${inner}</svg>`;

module.exports = { piece, streak, glow, svg };
