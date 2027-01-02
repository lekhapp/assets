'use strict';

/*
 * Shape pack 3 (Work 01MARJF5WER6WFCXFQAKNYRS76): more fittings for ducts and pipes, plants, and the plan symbols
 * of sockets, lights and switches in IEC and ANSI form.
 *
 * Fittings are drawn as they stand in an elevation or a system sketch, with the colours of the line that they stand
 * on, and have their real size: a duct of 250 mm, a pipe of 60 mm. They go `inline`: the axis of the line runs
 * through the middle of the box, and THE INLET IS AT THE LEFT EDGE. At the loose end of a line the engine turns
 * the inlet to the line (`LINE_FITTINGS` of lekhjs, `src/model/measured/place.ts`, lists the kinds of this file).
 * The name that is written on a fitting is its `kind` with a capital: the line writes it while the fitting is on it.
 *
 * Plants are drawn as seen from above, at their real size. Those that grow along a wall or a fence have `pack`.
 *
 * Plan symbols are components (`equipment`, picture `plan`). They have
 *   no `real`: a symbol marks a place. It is as large on a plan of 1:100 as on one of 1:20, and its size is not
 *     that of a socket, so no list may say it;
 *   no connections: circles would cover a symbol of this size, on paper too. A wire ends on the outline, as on the
 *     parts of a panel. AN ID CAN BE ADDED LATER, NEVER TAKEN AWAY.
 * The top edge of the box is the wall. Texts: 0 number, 1 the line under it, then the letters of the drawing.
 */

const { paint } = require('./drawing');
const { Drawing: Component, words, equipment } = require('./pack-2');

const DARK = '#1c1c1e';
const GREY = '#5b5b60';
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const rad = (deg) => (deg * Math.PI) / 180;

/* ---- fittings ------------------------------------------------------------------------------------ */

/* `D` is the size of the line, `rim` how far a collar stands out, `band` how long it is. */
const DUCT = { D: 250, rim: 20, band: 35, line: 2, stroke: '#5d6b7a', fill: '#d6dee7', dark: '#8fa0b2', pale: '#eef2f6' };
const PIPE = { D: 60, rim: 12, band: 24, line: 1.5, stroke: '#0a6ecb', fill: '#cfe6ff', dark: '#0a6ecb', pale: '#ffffff' };

/*
 * Draws itself the other way up with the parameter `mirror`, 0 or 1, when it has one. A line sets it for a fitting
 * that has an upper side and that it turns right round (`UPRIGHT_FITTINGS` of lekhjs).
 */
class Fitting extends Component {
    mirrors() {
        this.params.mirror = { value: 0, display: 'Other side', order: 1, editor: { type: 1, min: 0, max: 1 } };
        return this;
    }
    pt(x, y) {
        if (!this.params.mirror) { return super.pt(x, y); }
        const e = typeof y === 'string' ? y : Component.part('h', y / this.H - 0.5);
        return super.pt(x, e === '0' ? e : '(' + e + ')*(1-2*mirror)');
    }
}
const MIRRORED = ['elbow', '45° elbow', 'tee', 'Y branch', 'strainer', 'louvre', 'gate valve', 'globe valve', 'ball valve', 'relief valve', 'pressure reducing valve', 'pressure gauge', 'trap', 'floor drain', 'tap'];

/*
 * The line runs through the middle of the box, so the box of a fitting with one branch has empty room on its other
 * side. Its real height is that of what is drawn, in mm; lists and agents say that one.
 */
const HEIGHTS = new Map([
    [DUCT, { elbow: 445, elbow45: 371, tee: 425, ybranch: 587 }],
    [PIPE, {
        elbow: 172, elbow45: 130, tee: 172, ybranch: 234, gatevalve: 195, globevalve: 195, ballvalve: 185, reliefvalve: 312,
        reducingvalve: 215, strainer: 198, gauge: 228, trap: 350, floordrain: 202, tap: 220,
    }],
]);

/* A fitting: its kind is its name in lower case. */
function fitting(s, id, kind, W, H, keywords, draw) {
    const name = kind.charAt(0).toUpperCase() + kind.slice(1);
    return [id, name, W, H, { kind, height: HEIGHTS.get(s)[id], online: 'inline', stroke: s.stroke, fill: s.fill, words: keywords }, (d) => {
        if (MIRRORED.includes(kind)) { d.mirrors(); }
        d.title(name); // the first text: the line looks for it there
        draw(d, H / 2);
    }];
}

/*
 * The way of a pipe as points: from `from`, `['to', x, y]` straight, `['turn', r, degrees]` round a bend (to the
 * right when positive).
 */
function way(from, heading, steps) {
    let [x, y] = from;
    let a = rad(heading);
    const out = [[x, y, a]];
    for (const [what, p, q] of steps) {
        if (what === 'to') {
            a = Math.atan2(q - y, p - x);
            [x, y] = [p, q];
            out.push([x, y, a]);
            continue;
        }
        const side = Math.sign(q);
        const [cx, cy] = [x - Math.sin(a) * p * side, y + Math.cos(a) * p * side];
        const n = Math.ceil(Math.abs(q) / 9);
        for (let i = 1; i <= n; i++) {
            const b = a + rad((q * i) / n);
            out.push([cx + Math.sin(b) * p * side, cy - Math.cos(b) * p * side, b]);
        }
        [x, y, a] = out[out.length - 1];
    }
    return out;
}
const beside = ([x, y, a], off) => [x - Math.sin(a) * off, y + Math.cos(a) * off];
/* A pipe of the width `D` along a way. */
function tube(d, s, points, o = {}) {
    return d.poly([...points.map((p) => beside(p, -s.D / 2)), ...points.map((p) => beside(p, s.D / 2)).reverse()], { width: s.line, ...o });
}
/* A collar at an end: `x`, `y` is the middle of the opening and `deg` the way out of it. */
function collar(d, s, x, y, deg, half = s.D / 2) {
    const [c, n] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
    const at = (along, off) => [x + c * along - n * off, y + n * along + c * off];
    const r = half + s.rim;
    return d.poly([at(-s.band, -r), at(0, -r), at(0, r), at(-s.band, r)], { width: s.line, fill: s.pale });
}

const elbow = (s, R) => fitting(s, 'elbow', 'elbow', R + s.D / 2 + s.rim, 2 * R, 'bend 90 degree corner turn', (d, c) => {
    tube(d, s, way([0, c], 0, [['turn', R, 90]]));
    collar(d, s, 0, c, 180); collar(d, s, R, 2 * R, 90);
});
function elbow45(s, R) {
    const end = way([0, 0], 0, [['turn', R, 45]]).pop();
    const k = Math.SQRT1_2 * (s.D / 2 + s.rim);
    return fitting(s, 'elbow45', '45° elbow', Math.ceil(end[0] + k), 2 * Math.ceil(end[1] + k), 'bend 45 degree half turn', (d, c) => {
        tube(d, s, way([0, c], 0, [['turn', R, 45]]));
        collar(d, s, 0, c, 180); collar(d, s, end[0], c + end[1], 45);
    });
}
const tee = (s, W, H) => fitting(s, 'tee', 'tee', W, H, 't-piece branch junction three-way', (d, c) => {
    const [r, m] = [s.D / 2, W / 2];
    d.poly([[0, c - r], [W, c - r], [W, c + r], [m + r, c + r], [m + r, H], [m - r, H], [m - r, c + r], [0, c + r]], { width: s.line });
    collar(d, s, 0, c, 180); collar(d, s, W, c, 0); collar(d, s, m, H, 90);
});
/* The branch leaves the axis at `x` and is `L` long. */
const ybranch = (s, W, x, L) => {
    const r = s.D / 2;
    const k = Math.SQRT1_2;
    const H = 2 * Math.ceil(k * (L + r + s.rim));
    return fitting(s, 'ybranch', 'Y branch', W, H, 'wye lateral 45 degree junction', (d, c) => {
        const at = x + r;
        const [ex, ey] = [x + k * L, c + k * L];
        d.poly([[0, c - r], [W, c - r], [W, c + r], [at + r / k, c + r], [ex + k * r, ey - k * r], [ex - k * r, ey + k * r], [at - r / k, c + r], [0, c + r]], { width: s.line });
        collar(d, s, 0, c, 180); collar(d, s, W, c, 0); collar(d, s, ex, ey, 45);
    });
};
const cross = (s, W) => fitting(s, 'cross', 'cross', W, W, 'four-way junction crossing', (d, c) => {
    const r = s.D / 2;
    d.poly([[0, c - r], [c - r, c - r], [c - r, 0], [c + r, 0], [c + r, c - r], [W, c - r], [W, c + r], [c + r, c + r], [c + r, W], [c - r, W], [c - r, c + r], [0, c + r]], { width: s.line });
    collar(d, s, 0, c, 180); collar(d, s, W, c, 0); collar(d, s, c, 0, -90); collar(d, s, c, W, 90);
});
const reducer = (s, W, small) => fitting(s, 'reducer', 'reducer', W, s.D + 2 * s.rim, 'increaser taper smaller size change', (d, c) => {
    const [r, q] = [s.D / 2, small / 2];
    d.poly([[0, c - r], [W * 0.25, c - r], [W * 0.75, c - q], [W, c - q], [W, c + q], [W * 0.75, c + q], [W * 0.25, c + r], [0, c + r]], { width: s.line });
    collar(d, s, 0, c, 180); collar(d, s, W, c, 0, q);
});

/* Letters that stand upright however the shape is turned. */
function letters(d, text, x, y, w, h, size, color = DARK) {
    words(d, text, [x, y, String(w), String(h), '-a'], { fontsize: size, fontweight: 2, textfill: paint(color), textalignhorizontal: 1, textalignvertical: 1 });
}
const arrowTo = (x, y, l, h) => [[x - l, y - h], [x, y], [x - l, y + h]];

const ductFittings = [
    elbow(DUCT, 300),
    elbow45(DUCT, 420),
    tee(DUCT, 500, 560),
    ybranch(DUCT, 760, 220, 480),
    cross(DUCT, 560),
    reducer(DUCT, 360, 160),
    fitting(DUCT, 'squareround', 'square to round', 360, 290, 'transition adapter rectangular round change shape', (d, c) => {
        d.rect(0, 20, 360, 250, { width: 2 });
        d.lines([[[35, 20], [360, c], [35, 270]]], { width: 1.3 });
        collar(d, DUCT, 0, c, 180);
        d.ellipse(345, c, 30, 250, { width: 1.5, fill: DUCT.pale });
    }),
    fitting(DUCT, 'flexible', 'flexible duct', 800, 290, 'flex hose flexi insulated', (d, c) => {
        const n = 18;
        const x = (i) => 35 + (730 * i) / n;
        const out = (i) => (i % 2 ? 145 : 118);
        const top = range(n + 1, (i) => [x(i), c - out(i)]);
        d.poly([...top, ...range(n + 1, (i) => [x(n - i), c + out(n - i)])], { width: 1.5 });
        d.lines(range(n - 1, (i) => [[x(i + 1), c - out(i + 1)], [x(i + 1), c + out(i + 1)]]), { width: 1, stroke: DUCT.dark });
        collar(d, DUCT, 35, c, 0, 105); collar(d, DUCT, 765, c, 180, 105);
    }),
    fitting(DUCT, 'connector', 'flexible connector', 240, 290, 'canvas anti-vibration collar fan', (d, c) => {
        d.rect(30, 20, 180, 250, { width: 1.5, fill: '#ffffff' });
        d.lines(range(3, (i) => [[30 + 60 * i, 20], [60 + 60 * i, 82], [30 + 60 * i, 145], [60 + 60 * i, 207], [30 + 60 * i, 270]].map(([x, y]) => [x + 15, y])), { width: 1.3 });
        collar(d, DUCT, 35, c, 0); collar(d, DUCT, 205, c, 180);
    }),
    fitting(DUCT, 'silencer', 'silencer', 1000, 480, 'attenuator sound noise muffler', (d, c) => {
        d.poly([[0, c - 125], [90, 0], [910, 0], [1000, c - 125], [1000, c + 125], [910, 480], [90, 480], [0, c + 125]], { width: 2 });
        for (const y of [18, 352]) { d.rect(130, y, 740, 110, { width: 1.2, fill: DUCT.pale }); }
        d.lines([73, 407].flatMap((y) => [[[130, y], ...range(12, (i) => [160.8 + 61.67 * i, y + (i % 2 ? 42 : -42)]), [870, y]]]), { width: 1, stroke: DUCT.dark });
    }),
    fitting(DUCT, 'firedamper', 'fire damper', 300, 300, 'fd fire stop shutter smoke', (d, c) => {
        d.rect(0, 0, 300, 300, { width: 2 });
        d.lines([[[40, 260], [260, 40]]], { width: 3, stroke: '#c0392b' });
        d.circle(c, c, 50, { width: 1.5, fill: '#ffffff', stroke: '#c0392b' });
        letters(d, 'FD', 80, 62, 30, 18, 9, '#c0392b');
    }),
    fitting(DUCT, 'nonreturn', 'non-return damper', 300, 300, 'backdraft back draught check shutter one-way', (d, c) => {
        d.rect(0, 0, 300, 300, { width: 2 });
        d.lines([[[85, 35], [200, 255]]], { width: 3 });
        d.circle(85, 35, 40, { width: 1.5, fill: '#ffffff' });
        d.lines([[[35, 205], [115, 205]], arrowTo(120, 205, 35, 30)], { width: 1.5 });
        d.lines([[[195, 105], [265, 105]], arrowTo(270, 105, 35, 30)], { width: 1.5 });
    }),
    fitting(DUCT, 'coil', 'heating coil', 320, 380, 'duct heater battery reheat cooling coil', (d, c) => {
        d.rect(0, 0, 320, 380, { width: 2 });
        d.lines([[[160, 30], ...range(7, (i) => [i % 2 ? 250 : 70, 60 + 43.3 * i]), [160, 350]]], { width: 2, stroke: '#c0392b' });
    }),
    fitting(DUCT, 'accessdoor', 'access door', 450, 290, 'inspection hatch cleaning panel', (d, c) => {
        d.rect(0, 20, 450, 250, { width: 2 });
        d.rect(105, 65, 240, 160, { r: 25, width: 1.5, fill: '#ffffff' });
        d.lines([[[300, c - 25], [300, c + 25]]], { width: 2.5 });
        collar(d, DUCT, 0, c, 180); collar(d, DUCT, 450, c, 0);
    }),
    fitting(DUCT, 'cap', 'cap', 90, 290, 'end blank blanking plate stop', (d, c) => {
        d.rect(0, 20, 60, 250, { width: 2 });
        d.rect(55, 0, 35, 290, { width: 2, fill: DUCT.dark });
    }),
    fitting(DUCT, 'grille', 'grille', 110, 380, 'register vent air return supply', (d, c) => {
        d.poly([[0, c - 125], [70, 20], [70, 360], [0, c + 125]], { width: 1.5 });
        d.rect(70, 0, 40, 380, { width: 1.5, fill: '#ffffff' });
        d.lines(range(8, (i) => [[72, 60 + 40 * i], [108, 35 + 40 * i]]), { width: 1.2 });
    }),
    fitting(DUCT, 'diffuser', 'diffuser', 600, 600, 'ceiling air terminal square supply four-way', (d, c) => {
        d.rect(0, 0, 600, 600, { width: 2, fill: '#ffffff' });
        for (const r of [215, 135]) { d.rect(c - r, c - r, 2 * r, 2 * r, { width: 1.3 }); }
        d.lines([[[0, 0], [245, 245]], [[600, 0], [355, 245]], [[0, 600], [245, 355]], [[600, 600], [355, 355]]], { width: 1.3 });
        d.rect(c - 55, c - 55, 110, 110, { width: 1.3 });
    }),
    fitting(DUCT, 'louvre', 'louvre', 186, 420, 'louver weather outside air intake exhaust wall', (d, c) => {
        d.rect(0, c - 125, 50, 250, { width: 2 });
        d.rect(50, 0, 120, 420, { width: 2, fill: '#ffffff' });
        d.lines(range(6, (i) => [[60, 30 + 62 * i], [186, 80 + 62 * i]]), { width: 2.2 });
    }),
];

/* The body of a valve: two triangles that meet in the middle. */
function bow(d, W, c, half, o = {}) {
    return d.poly([[0, c - half], [W, c + half], [W, c - half], [0, c + half]], { width: 1.5, ...o });
}
/* The spindle of a valve with its wheel. */
const wheel = (d, x, c, up, half) => d.lines([[[x, c], [x, c - up]], [[x - half, c - up], [x + half, c - up]]], { width: 1.8 });
const pipeFittings = [
    elbow(PIPE, 130),
    elbow45(PIPE, 200),
    tee(PIPE, 240, 260),
    ybranch(PIPE, 320, 90, 230),
    cross(PIPE, 260),
    reducer(PIPE, 200, 32),
    fitting(PIPE, 'coupling', 'coupling', 140, 90, 'socket straight joint sleeve connector', (d) => {
        d.rect(0, 0, 140, 90, { width: 1.5 });
        d.lines([[[70, 0], [70, 90]]], { width: 1.2, dash: true });
    }),
    fitting(PIPE, 'union', 'union', 200, 130, 'nut compression joint connector', (d, c) => {
        d.rect(0, c - 42, 200, 84, { width: 1.5 });
        d.rect(55, 0, 90, 130, { width: 1.5, fill: PIPE.pale });
        d.lines([[[55, 38], [145, 38]], [[55, 92], [145, 92]]], { width: 1.2 });
    }),
    fitting(PIPE, 'flange', 'flange joint', 130, 180, 'flanges bolted pair gasket', (d, c) => {
        d.rect(0, c - 30, 130, 60, { width: 1.5 });
        for (const y of [20, 160]) { d.lines([[[15, y], [115, y]]], { width: 2.5 }); }
        for (const x of [32, 70]) { d.rect(x, 0, 28, 180, { width: 1.5, fill: PIPE.pale }); }
    }),
    fitting(PIPE, 'cap', 'cap', 90, 90, 'end stop plug blank', (d) => {
        d.path('M0 0 L45 0 C75 0 90 20 90 45 C90 70 75 90 45 90 L0 90 Z', { width: 1.5 });
        d.lines([[[24, 0], [24, 90]]], { width: 1.2 });
    }),
    fitting(PIPE, 'gatevalve', 'gate valve', 280, 280, 'stop isolating shut-off shutoff stopcock', (d, c) => {
        wheel(d, 140, c, 130, 55); bow(d, 280, c, 65);
    }),
    fitting(PIPE, 'globevalve', 'globe valve', 280, 280, 'regulating throttling control stop', (d, c) => {
        wheel(d, 140, c, 130, 55); bow(d, 280, c, 65);
        d.circle(140, c, 64, { fill: PIPE.stroke, width: 1 });
    }),
    fitting(PIPE, 'ballvalve', 'ball valve', 280, 280, 'lever isolating shut-off quarter turn', (d, c) => {
        bow(d, 280, c, 65);
        d.lines([[[140, c], [140, 50], [250, 20]]], { width: 2.2 });
        d.circle(140, c, 76, { width: 1.5, fill: '#ffffff' });
    }),
    fitting(PIPE, 'butterflyvalve', 'butterfly valve', 160, 130, 'disc isolating wafer', (d, c) => {
        d.rect(0, c - 65, 160, 130, { width: 0, stroke: false });
        d.lines([[[0, c - 65], [0, c + 65]], [[160, c - 65], [160, c + 65]]], { width: 2.2 });
        d.lines([[[18, c + 55], [142, c - 55]]], { width: 2.2 });
        d.circle(80, c, 44, { fill: PIPE.stroke, width: 1 });
    }),
    fitting(PIPE, 'checkvalve', 'check valve', 240, 130, 'non-return one-way backflow clack', (d, c) => {
        d.rect(0, c - 65, 240, 130, { width: 1.5 });
        d.poly([[35, c - 50], [185, c], [35, c + 50]], { width: 1.5, fill: PIPE.stroke });
        d.lines([[[192, c - 52], [192, c + 52]]], { width: 2.5 });
    }),
    fitting(PIPE, 'reliefvalve', 'relief valve', 202, 320, 'safety pressure prv temperature discharge', (d, c) => {
        d.poly([[0, c - 62], [140, c], [0, c + 62]], { width: 1.5 });
        d.poly([[78, 320], [140, c], [202, 320]], { width: 1.5 });
        d.lines([[[140, c], [140, 118], [105, 104], [175, 84], [105, 64], [175, 44], [140, 30], [140, 8]]], { width: 1.5 });
        d.lines([[[105, 8], [175, 8]]], { width: 2 });
    }),
    fitting(PIPE, 'reducingvalve', 'pressure reducing valve', 280, 300, 'regulator prv diaphragm', (d, c) => {
        d.lines([[[140, c], [140, 65]]], { width: 1.8 });
        bow(d, 280, c, 65);
        d.path('M75 65 C75 -22 205 -22 205 65 Z', { width: 1.5 });
    }),
    fitting(PIPE, 'strainer', 'strainer', 320, 300, 'y-strainer filter mesh dirt', (d, c) => {
        const k = Math.SQRT1_2;
        const at = (l, off) => [120 + k * l - k * off, c + k * l + k * off];
        d.poly([at(0, -32), at(160, -32), at(160, 32), at(0, 32)], { width: 1.5 });
        d.poly([at(150, -44), at(176, -44), at(176, 44), at(150, 44)], { width: 1.5, fill: PIPE.pale });
        d.rect(0, c - 30, 320, 60, { width: 1.5 });
        d.lines([[at(20, 0), at(140, 0)]], { width: 1.5, dash: true });
        collar(d, PIPE, 0, c, 180); collar(d, PIPE, 320, c, 0);
    }),
    fitting(PIPE, 'pump', 'pump', 300, 300, 'circulator booster centrifugal', (d, c) => {
        d.circle(c, c, 300, { width: 2, fill: '#ffffff' });
        d.poly([[75, 20.1], [300, c], [75, 279.9]], { width: 1.5 });
    }),
    fitting(PIPE, 'meter', 'meter', 240, 190, 'water gas flow consumption', (d, c) => {
        d.rect(0, c - 30, 240, 60, { width: 1.5 });
        d.circle(120, c, 190, { width: 1.8, fill: '#ffffff' });
        letters(d, 'M', 120, c, 24, 18, 12, PIPE.stroke);
    }),
    fitting(PIPE, 'gauge', 'pressure gauge', 120, 400, 'manometer pressure dial', (d, c) => {
        d.rect(0, c - 30, 120, 60, { width: 1.5 });
        d.lines([[[60, c - 30], [60, 120]]], { width: 2 });
        d.circle(60, 62, 120, { width: 1.8, fill: '#ffffff' });
        d.lines([[[35, 88], [88, 32]]], { width: 1.8 });
    }),
    fitting(PIPE, 'trap', 'trap', 297, 360, 'p-trap siphon u-bend waste sink', (d, c) => {
        tube(d, PIPE, way([0, c], 0, [['to', 60, c], ['turn', 45, 90], ['to', 105, c + 65], ['turn', 75, -180], ['to', 255, 0]]));
        collar(d, PIPE, 0, c, 180); collar(d, PIPE, 255, 0, -90);
    }),
    fitting(PIPE, 'floordrain', 'floor drain', 280, 320, 'gully waste shower grate outlet', (d, c) => {
        tube(d, PIPE, way([0, c], 0, [['to', 100, c], ['turn', 60, -90], ['to', 160, 60]]));
        d.poly([[50, 20], [270, 20], [200, 85], [120, 85]], { width: 1.5 });
        d.rect(40, 0, 240, 24, { width: 1.5, fill: PIPE.pale });
        d.lines(range(7, (i) => [[70 + 30 * i, 0], [70 + 30 * i, 24]]), { width: 1.5 });
        collar(d, PIPE, 0, c, 180);
    }),
    fitting(PIPE, 'cleanout', 'cleanout', 150, 110, 'rodding eye access inspection plug', (d, c) => {
        d.rect(0, c - 30, 75, 60, { width: 1.5 });
        d.rect(65, 0, 50, 110, { width: 1.5, fill: PIPE.pale });
        d.rect(115, c - 24, 35, 48, { width: 1.5, fill: PIPE.stroke });
    }),
    fitting(PIPE, 'tap', 'tap', 240, 280, 'faucet spigot bibcock outlet hose', (d, c) => {
        d.lines([[[90, c], [90, 42]]], { width: 2.5 });
        d.lines([[[35, 40], [145, 40]]], { width: 3 });
        tube(d, PIPE, way([0, c], 0, [['to', 150, c], ['turn', 60, 90], ['to', 210, 260]]));
        d.rect(55, c - 55, 70, 110, { width: 1.5, fill: PIPE.pale });
        collar(d, PIPE, 0, c, 180);
    }),
];

/* ---- plants ---------------------------------------------------------------------------------------- */

const LEAF = '#3f7d4e';
const GREEN = '#dcefdc';
const MID = '#a9d3ad';
const BARK = '#7a5230';
const EARTH = '#efe4d6';
const PINK = '#e58fb1';
const YELLOW = '#f2c14e';
const RED = '#c0392b';

const polar = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
const f1 = (p) => p.map((v) => Number(v.toFixed(1))).join(' ');
/* A round crown of `n` lobes; the lobes reach `r`. `wild`: how unequal they are. */
function crown(d, cx, cy, r, n, o = {}, wild = 0.06) {
    const at = (i) => polar(cx, cy, r * (0.86 - wild * ((i * 7) % 3) / 2), (2 * Math.PI * i) / n + 0.2);
    let s = 'M' + f1(at(0));
    for (let i = 0; i < n; i++) {
        const mid = (2 * Math.PI * (i + 0.5)) / n + 0.2;
        const w = (Math.PI / n) * 0.75;
        s += ' C' + f1(polar(cx, cy, r * 1.05, mid - w)) + ' ' + f1(polar(cx, cy, r * 1.05, mid + w)) + ' ' + f1(at((i + 1) % n));
    }
    return d.path(s + ' Z', o);
}
const star = (cx, cy, r, inner, n, turn = 0) => range(2 * n, (i) => polar(cx, cy, i % 2 ? inner : r, turn + (Math.PI * i) / n));
/* A leaf or a petal from `r0` to `r1` at the angle `a`. */
function blade(d, cx, cy, r0, r1, a, wide, o) {
    const m = r0 + (r1 - r0) * 0.45;
    const side = (s) => polar(cx, cy, m, a + (s * wide) / m);
    return d.path('M' + f1(polar(cx, cy, r0, a)) + ' Q' + f1(side(-1)) + ' ' + f1(polar(cx, cy, r1, a)) + ' Q' + f1(side(1)) + ' ' + f1(polar(cx, cy, r0, a)) + ' Z', o);
}
function flower(d, x, y, r, color) {
    for (const a of range(5, (i) => (2 * Math.PI * i) / 5 - Math.PI / 2)) { d.circle(...polar(x, y, r * 0.55, a), r * 0.85, { fill: color, width: 0.8 }); }
    d.circle(x, y, r * 0.55, { fill: '#ffffff', width: 0.8 });
}
/* A long crown in a box, its lobes `step` apart. */
function longCrown(d, W, H, step, o = {}) {
    const [nx, ny] = [Math.round(W / step), Math.max(1, Math.round(H / step))];
    const m = Math.min(H * 0.1, step * 0.25);
    const edge = [...range(nx, (i) => [m + ((W - 2 * m) * i) / nx, m]), ...range(ny, (i) => [W - m, m + ((H - 2 * m) * i) / ny]),
        ...range(nx, (i) => [W - m - ((W - 2 * m) * i) / nx, H - m]), ...range(ny, (i) => [m, H - m - ((H - 2 * m) * i) / ny])];
    let s = 'M' + f1(edge[0]);
    edge.forEach((p, i) => {
        const q = edge[(i + 1) % edge.length];
        // Out of the crown: to the left of the way round.
        const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
        const l = Math.hypot(dx, dy);
        const [ox, oy] = [(dy / l) * m * 1.3, (-dx / l) * m * 1.3];
        s += ' C' + f1([p[0] + dx * 0.1 + ox, p[1] + dy * 0.1 + oy]) + ' ' + f1([p[0] + dx * 0.9 + ox, p[1] + dy * 0.9 + oy]) + ' ' + f1(q);
    });
    return d.path(s + ' Z', o);
}
function plant(id, name, W, H, keywords, draw, o = {}) {
    return [id, name, W, H, { kind: name.toLowerCase(), stroke: LEAF, fill: GREEN, words: keywords, ...o }, (d) => { draw(d, W / 2, H / 2); d.title(''); }];
}
const ALONG = { online: 'pack' };

const plants = [
    plant('tree', 'Tree', 5000, 5000, 'deciduous broadleaf canopy shade', (d, c) => {
        crown(d, c, c, 2500, 15, { width: 1.8 });
        d.lines(range(7, (i) => { const a = (2 * Math.PI * i) / 7 + 0.3; return [polar(c, c, 250, a), polar(c, c, 1100, a + 0.12), polar(c, c, 1750, a - 0.05)]; }), { width: 1, stroke: LEAF });
        d.circle(c, c, 450, { fill: BARK, stroke: false });
    }),
    plant('treesmall', 'Small tree', 2500, 2500, 'ornamental fruit deciduous', (d, c) => {
        crown(d, c, c, 1250, 9, { width: 1.6, fill: MID });
        d.circle(c, c, 260, { fill: BARK, stroke: false });
    }),
    plant('conifer', 'Conifer', 3500, 3500, 'evergreen pine fir spruce needle christmas', (d, c) => {
        d.poly(star(c, c, 1750, 1330, 20), { width: 1.5, fill: MID });
        d.lines(range(20, (i) => [polar(c, c, 300, (Math.PI * i) / 10), polar(c, c, 1600, (Math.PI * i) / 10)]), { width: 1 });
        d.circle(c, c, 300, { fill: BARK, stroke: false });
    }),
    plant('palm', 'Palm', 4000, 4000, 'tropical fronds coconut date', (d, c) => {
        for (const a of range(9, (i) => (2 * Math.PI * i) / 9 - Math.PI / 2)) {
            blade(d, c, c, 120, 2000, a, 430, { width: 1.3, fill: MID });
            d.lines([[polar(c, c, 120, a), polar(c, c, 1750, a)]], { width: 1 });
        }
        d.circle(c, c, 420, { fill: BARK, stroke: false });
    }),
    plant('treeremove', 'Tree to remove', 5000, 5000, 'fell cut down existing removal', (d, c) => {
        d.circle(c, c, 5000, { width: 1.8, dash: true, fill: '#ffffff', stroke: RED });
        d.lines([[polar(c, c, 2500, rad(45)), polar(c, c, 2500, rad(225))], [polar(c, c, 2500, rad(135)), polar(c, c, 2500, rad(315))]], { width: 1.8, stroke: RED });
        d.circle(c, c, 450, { fill: '#ffffff', stroke: RED, width: 1.5 });
    }),
    plant('shrub', 'Shrub', 1200, 1200, 'bush deciduous', (d, c) => {
        crown(d, c, c, 600, 8, { width: 1.5 });
        crown(d, c, c, 300, 6, { width: 1, fill: MID });
    }),
    plant('shrubevergreen', 'Evergreen shrub', 1200, 1200, 'bush box holly laurel', (d, c) => {
        d.poly(star(c, c, 600, 420, 12), { width: 1.5, fill: MID });
        d.poly(star(c, c, 320, 200, 9, 0.2), { width: 1 });
    }),
    plant('hedge', 'Hedge', 3000, 600, 'boundary screen privet box', (d, c, m) => {
        longCrown(d, 3000, 600, 300, { width: 1.6, fill: MID });
        d.lines([range(13, (i) => [300 + 200 * i, m + (i % 2 ? 70 : -70)])], { width: 1 });
    }, ALONG),
    plant('grass', 'Ornamental grass', 800, 800, 'grasses tuft sedge', (d, c) => {
        for (const [i, a] of range(18, (k) => (2 * Math.PI * k) / 18).entries()) {
            const r = i % 2 ? 400 : 300;
            d.path('M' + f1([c, c]) + ' Q' + f1(polar(c, c, r * 0.6, a - 0.3)) + ' ' + f1(polar(c, c, r, a)), { fill: false, width: 1.5 });
        }
        d.circle(c, c, 130, { fill: MID, width: 1 });
    }),
    plant('flowers', 'Flowers', 600, 600, 'perennial blossom annual', (d) => {
        flower(d, 180, 200, 165, PINK); flower(d, 420, 230, 165, YELLOW); flower(d, 270, 430, 165, PINK);
    }),
    plant('succulent', 'Succulent', 500, 500, 'agave cactus rosette desert', (d, c) => {
        for (const a of range(9, (i) => (2 * Math.PI * i) / 9)) { blade(d, c, c, 40, 250, a, 78, { width: 1.2 }); }
        for (const a of range(6, (i) => (2 * Math.PI * i) / 6 + 0.3)) { blade(d, c, c, 20, 140, a, 55, { width: 1, fill: MID }); }
    }),
    plant('groundcover', 'Ground cover', 1500, 1500, 'creeping low planting ivy', (d, c) => {
        crown(d, c, c, 750, 11, { width: 1.3, dash: true }, 0.25);
        for (const [x, y] of [[480, 520], [900, 420], [1080, 800], [700, 800], [420, 950], [880, 1120]]) {
            for (const a of [-2.3, -1.57, -0.84]) { blade(d, x, y, 0, 140, a, 32, { width: 0.8, fill: MID }); }
        }
    }),
    plant('climber', 'Climber', 1800, 300, 'vine trellis ivy wall clematis', (d) => {
        d.lines([[[0, 20], [1800, 20]]], { width: 2, stroke: BARK });
        d.path('M30 120 C250 -20 400 260 620 120 C840 -20 980 260 1200 120 C1400 0 1560 240 1770 110', { fill: false, width: 1.5 });
        for (const [x, y, a] of [[150, 80, 1.3], [330, 130, 1.8], [520, 165, 0.7], [720, 80, 1.5], [900, 120, 1.9], [1090, 165, 0.8], [1290, 85, 1.4], [1470, 120, 1.9], [1640, 155, 0.8]]) {
            blade(d, x, y, 0, 150, a, 48, { width: 1, fill: MID });
        }
    }, ALONG),
    plant('potted', 'Potted plant', 500, 500, 'pot container patio', (d, c) => {
        d.circle(c, c, 500, { width: 1.8, stroke: BARK, fill: EARTH });
        d.circle(c, c, 420, { width: 1, stroke: BARK, fill: EARTH });
        for (const a of range(7, (i) => (2 * Math.PI * i) / 7 - Math.PI / 2)) { blade(d, c, c, 15, 195, a, 62, { width: 1, fill: MID }); }
    }),
    plant('planter', 'Planter box', 1200, 400, 'trough container raised', (d) => {
        d.rect(0, 0, 1200, 400, { width: 1.8, stroke: BARK, fill: '#ffffff' });
        d.rect(45, 45, 1110, 310, { width: 1, stroke: BARK, fill: EARTH });
        for (const x of [230, 600, 970]) { crown(d, x, 200, 145, 7, { width: 1.3, fill: MID }); }
    }, { ...ALONG, kind: 'planter box' }),
    plant('flowerbed', 'Flower bed', 3000, 1000, 'border planting garden', (d) => {
        d.rect(0, 0, 3000, 1000, { r: 180, width: 1.6, stroke: BARK, fill: EARTH });
        [[330, 300, PINK], [850, 260, YELLOW], [1400, 320, PINK], [1950, 260, YELLOW], [2550, 320, PINK], [580, 720, YELLOW], [1130, 740, PINK], [1700, 720, YELLOW], [2250, 740, PINK]]
            .forEach(([x, y, color]) => flower(d, x, y, 170, color));
    }, ALONG),
    plant('vegetables', 'Vegetable bed', 2400, 1200, 'raised bed kitchen garden allotment crops', (d) => {
        d.rect(0, 0, 2400, 1200, { width: 2.5, stroke: BARK, fill: EARTH });
        for (const y of [240, 600, 960]) {
            d.lines([[[120, y], [2280, y]]], { width: 1, dash: true, stroke: BARK });
            for (const x of range(8, (i) => 200 + 286 * i)) { crown(d, x, y, 105, 5, { width: 1, fill: MID }); }
        }
    }, ALONG),
];

/* ---- plan symbols ------------------------------------------------------------------------------------ */

/* Component type: its letters, IEC and ANSI. None has connections. */
const TYPES = {
    'socket': ['X', 'REC'],
    'socket-double': ['X', 'REC'],
    'socket-residual-current': ['X', 'REC'],
    'socket-outdoor': ['X', 'REC'],
    'data-outlet': ['X', 'J'],
    'tv-outlet': ['X', 'J'],
    'light': ['E', 'LT'],
    'light-wall': ['E', 'LT'],
    'light-recessed': ['E', 'LT'],
    'light-tube': ['E', 'LT'],
    'light-emergency': ['E', 'LT'],
    'switch': ['S', 'SW'],
    'switch-two-pole': ['S', 'SW'],
    'switch-two-way': ['S', 'SW'],
    'switch-intermediate': ['S', 'SW'],
    'dimmer': ['S', 'SW'],
    'switch-pull-cord': ['S', 'SW'],
};
const CENTER = { textalignhorizontal: 1, textalignvertical: 1 };

/* `W`, `H` in points: the size on the sheet, 36 points are 6.4 mm. */
function plan(standard, id, type, name, W, H, keywords, draw) {
    return [id, name, W, H, { words: keywords, points: true }, (d) => {
        // On the side of the room, one line above the other, clear of the symbol however it is turned.
        const away = 'h*0.5+15+' + (H > 50 ? 30 : 17) + '*sin(a)*sin(a)';
        words(d, '', ['-6.5*sin(a)', away + '-6.5*cos(a)', '56', '13', '-a'], { fontsize: 11, fontweight: 2, textfill: paint(DARK), ...CENTER });
        words(d, '', ['6.5*sin(a)', away + '+6.5*cos(a)', '56', '12', '-a'], { fontsize: 10, textfill: paint(GREY), ...CENTER });
        draw(d);
        d.view = [W, H]; // so that the letters stay in the small picture
        d.component = equipment(type, name, TYPES[type][standard === 'iec' ? 0 : 1], [], [], 'plan');
    }];
}
const iec = (...a) => plan('iec', ...a);
const ansi = (...a) => plan('ansi', ...a);
const put = (d, text, x, y, w, h, size) => letters(d, text, d.x(x), d.y(y), w, h, size);
/* `[x, y]` of the screen from the middle as expressions, however the symbol is turned. */
const upright = (x, y) => [x + '*cos(a)+' + y + '*sin(a)', y + '*cos(a)-' + x + '*sin(a)'];

/* IEC: a half circle that is open to the room, with its stem on the wall and the bar of the earth contact. */
function socketIec(d, text) {
    d.l([0, -20, 0, -2], [-16, -2, 16, -2]);
    d.curve('M-16 14 C-16 5.16 -8.84 -2 0 -2 C8.84 -2 16 5.16 16 14');
    if (text) { put(d, text, 0, 10, 44, 18, text.length > 3 ? 9 : 10); }
}
function outletIec(d, text) {
    d.l([0, -20, 0, -4], [-16, 14, -16, -4, 16, -4, 16, 14]);
    put(d, text, 0, 7, 44, 18, 10);
}
/* ANSI: a circle on the wall with one line for each outlet. */
function receptacle(d, lines, text) {
    const c = text ? -7 : 0;
    const top = text ? -27 : -20;
    d.o(0, c, 24);
    d.l(...lines.map((x) => [x, top, x, c + 15]));
    if (text) { words(d, text, ['0*w', '20+9*sin(a)*sin(a)', '44', '18', '-a'], { fontsize: 10, fontweight: 2, textfill: paint(DARK), ...CENTER }); }
}
const X = (d, r, y = 0) => { const k = r * Math.SQRT1_2; return d.l([-k, y - k, k, y + k], [k, y - k, -k, y + k]); };
const rays = (d, y = 0, sides = [0, 90, 180, 270]) => d.l(...sides.map((a) => [12, 18].flatMap((r) => [Number((r * Math.cos(rad(a))).toFixed(3)), Number((y + r * Math.sin(rad(a))).toFixed(3))])));

/* IEC: a small circle with an arm for each way, and at its end one stroke for each pole. */
function arm(d, cx, cy, deg, L, strokes = 1) {
    const [ux, uy] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
    const at = (l, off) => [cx + ux * l - uy * off, cy + uy * l + ux * off];
    d.l([...at(5, 0), ...at(L, 0)], ...range(strokes, (i) => [...at(L - 6 * i, 0), ...at(L - 6 * i, 8)]));
}
function switchIec(d, strokes = 1) { d.o(-7, 7, 10); arm(d, -7, 7, -45, 25, strokes); }
/* ANSI: an S on the wall, with a small letter for its kind. */
function switchAnsi(d, small = '') {
    d.l([0, -20, 0, -11]);
    put(d, 'S', 0, 2, 20, 26, 22);
    if (small) { words(d, small, [...upright(11, 9), '20', '18', '-a'], { fontsize: 12, fontweight: 2, textfill: paint(DARK), ...CENTER }); }
}

const planIec = [
    iec('socket', 'socket', 'Socket', 40, 40, 'outlet power point plug receptacle earthed', (d) => socketIec(d)),
    iec('socketdouble', 'socket-double', 'Double socket', 40, 40, 'twin outlet power point two gang', (d) => socketIec(d, '2')),
    iec('socketrcd', 'socket-residual-current', 'RCD socket', 40, 40, 'residual current protection rcbo srcd earth leakage outlet gfci', (d) => socketIec(d, 'RCD')),
    iec('socketoutdoor', 'socket-outdoor', 'Outdoor socket', 40, 40, 'weatherproof ip44 garden outside outlet', (d) => socketIec(d, 'IP44')),
    iec('data', 'data-outlet', 'Data outlet', 40, 40, 'rj45 network lan internet telephone', (d) => outletIec(d, 'LAN')),
    iec('tv', 'tv-outlet', 'TV outlet', 40, 40, 'aerial antenna television coaxial', (d) => outletIec(d, 'TV')),
    iec('light', 'light', 'Ceiling light', 36, 36, 'lamp luminaire pendant lighting point', (d) => { d.o(0, 0, 28); X(d, 14); }),
    iec('lightwall', 'light-wall', 'Wall light', 36, 44, 'lamp luminaire sconce bracket', (d) => { d.l([0, -22, 0, -6]); d.o(0, 8, 28); X(d, 14, 8); }),
    iec('lightrecessed', 'light-recessed', 'Downlight', 36, 36, 'recessed spot spotlight ceiling', (d) => { d.o(0, 0, 30); d.o(0, 0, 18); X(d, 9); }),
    iec('lighttube', 'light-tube', 'Tube light', 120, 24, 'fluorescent led batten linear strip', (d) => d.l([-60, 0, 60, 0], [-60, -9, -60, 9], [60, -9, 60, 9])),
    iec('lightemergency', 'light-emergency', 'Emergency light', 36, 36, 'escape exit battery backup', (d) => {
        d.bar(-14, -14, 28, 28); d.l([-14, -14, 14, 14], [14, -14, -14, 14]); d.o(0, 0, 12, { fill: DARK, width: 1 });
    }),
    iec('switch', 'switch', 'Switch', 36, 36, 'light one-way single pole wall', (d) => switchIec(d)),
    iec('switchtwopole', 'switch-two-pole', 'Two-pole switch', 36, 36, 'double pole dp isolator', (d) => switchIec(d, 2)),
    iec('switchtwoway', 'switch-two-way', 'Two-way switch', 44, 44, 'light stairs landing changeover three-way', (d) => { d.o(0, 0, 10); arm(d, 0, 0, -45, 23); arm(d, 0, 0, 135, 23); }),
    iec('switchintermediate', 'switch-intermediate', 'Intermediate switch', 44, 44, 'light stairs crossover four-way', (d) => { d.o(0, 0, 10); for (const a of [-45, 45, 135, 225]) { arm(d, 0, 0, a, 22); } }),
    iec('dimmer', 'dimmer', 'Dimmer', 36, 36, 'light control brightness regulator', (d) => { switchIec(d); d.area([1, 15, 16, 15, 16, 5], { width: 1.4 }); }),
    iec('switchpull', 'switch-pull-cord', 'Pull cord switch', 36, 48, 'bathroom ceiling string', (d) => {
        d.o(-7, 1, 10); arm(d, -7, 1, -45, 25); d.l([-7, 6, -7, 22], [-11, 16, -7, 22, -3, 16]);
    }),
];
const planAnsi = [
    ansi('socket', 'socket', 'Single receptacle', 40, 40, 'outlet socket power plug', (d) => receptacle(d, [0])),
    ansi('socketdouble', 'socket-double', 'Duplex receptacle', 40, 40, 'outlet double socket power plug convenience', (d) => receptacle(d, [-4, 4])),
    ansi('socketrcd', 'socket-residual-current', 'GFCI receptacle', 40, 54, 'gfi ground fault outlet socket rcd', (d) => receptacle(d, [-4, 4], 'GFCI')),
    ansi('socketoutdoor', 'socket-outdoor', 'Weatherproof receptacle', 40, 54, 'wp outdoor outside outlet socket', (d) => receptacle(d, [-4, 4], 'WP')),
    ansi('data', 'data-outlet', 'Data outlet', 40, 40, 'rj45 network lan internet jack', (d) => { d.l([0, -20, 0, -11]); d.area([0, -11, 15, 14, -15, 14]); }),
    ansi('tv', 'tv-outlet', 'TV outlet', 40, 40, 'cable antenna television coax', (d) => { d.l([0, -20, 0, -10]); d.o(0, 4, 28); put(d, 'TV', 0, 4, 30, 18, 11); }),
    ansi('light', 'light', 'Ceiling light', 40, 40, 'fixture lamp luminaire surface', (d) => { d.o(0, 0, 24); rays(d); }),
    ansi('lightwall', 'light-wall', 'Wall light', 40, 44, 'fixture lamp sconce bracket', (d) => { d.l([0, -22, 0, -8]); d.o(0, 4, 24); rays(d, 4, [0, 90, 180]); }),
    ansi('lightrecessed', 'light-recessed', 'Recessed light', 36, 36, 'can downlight pot light fixture', (d) => { d.o(0, 0, 28); put(d, 'R', 0, 0, 20, 17, 14); }),
    ansi('lighttube', 'light-tube', 'Fluorescent light', 120, 24, 'tube led strip linear fixture', (d) => { d.bar(-60, -7, 120, 14); d.o(0, 0, 22); }),
    ansi('lightemergency', 'light-emergency', 'Emergency light', 44, 36, 'battery unit heads egress exit', (d) => {
        d.l([-10, -4, -14, -9], [10, -4, 14, -9]); d.bar(-14, -4, 28, 17); d.o(-15, -10, 11); d.o(15, -10, 11);
    }),
    ansi('switch', 'switch', 'Switch', 40, 40, 'light single pole toggle wall', (d) => switchAnsi(d)),
    ansi('switchtwopole', 'switch-two-pole', 'Double-pole switch', 40, 40, 's2 two pole', (d) => switchAnsi(d, '2')),
    ansi('switchtwoway', 'switch-two-way', 'Three-way switch', 40, 40, 's3 light stairs two-way', (d) => switchAnsi(d, '3')),
    ansi('switchintermediate', 'switch-intermediate', 'Four-way switch', 40, 40, 's4 light stairs intermediate', (d) => switchAnsi(d, '4')),
    ansi('dimmer', 'dimmer', 'Dimmer', 40, 40, 'sd light control brightness', (d) => switchAnsi(d, 'D')),
    ansi('switchpull', 'switch-pull-cord', 'Ceiling pull switch', 40, 40, 'pull chain cord string', (d) => { d.o(0, 0, 32); put(d, 'S', 0, 0, 22, 24, 20); }),
];

module.exports = {
    Drawing: Fitting,
    TYPES,
    libraries: [
        { file: 'duct_fittings', name: 'Duct fittings', id: 'lekh.ductfitting', ratio: 50, keywords: ['duct', 'fitting', 'air', 'ventilation', 'hvac', 'ductwork'], shapes: ductFittings },
        { file: 'pipe_fittings', name: 'Pipe fittings', id: 'lekh.pipefitting', ratio: 50, keywords: ['pipe', 'fitting', 'plumbing', 'heating', 'water', 'pipework'], shapes: pipeFittings },
        { file: 'plants', name: 'Plants', id: 'lekh.plant', ratio: 100, keywords: ['plant', 'garden', 'landscape', 'yard', 'planting'], shapes: plants },
        { file: 'plan_symbols_iec', name: 'Floor plan symbols (IEC)', id: 'lekh.planiec', keywords: ['electrical', 'floor plan', 'symbol', 'lighting plan', 'iec'], shapes: planIec },
        { file: 'plan_symbols_ansi', name: 'Floor plan symbols (ANSI)', id: 'lekh.planansi', keywords: ['electrical', 'floor plan', 'symbol', 'lighting plan', 'ansi'], shapes: planAnsi },
    ],
};
