'use strict';

/*
 * Shape pack 1 (Work 01MARJF5WER6WFCXFQAKNYRS76): doors and windows, stairs, fixed furniture, kitchen,
 * bathroom, gutter and fence fittings, duct parts, stalls, vehicles and the north arrow.
 *
 * Every shape is drawn as seen from above, except the downspout, the gutter fittings and the duct parts,
 * which are drawn as they stand in an elevation or a system sketch. Sizes are common sizes in
 * millimetres. The back of a shape that stands against a wall is the top edge of its box.
 *
 * How a shape sits on a line (`online`, spec 03 §4):
 *   open    the middle of the box on the middle of the wall; the box is the opening: its width by the
 *           thickness of the wall. A door leaf is drawn outside the box. `flip` puts it on the other
 *           side of the wall, `hinge` at the other end.
 *   inline  the middle of the box on the middle of the duct, which runs along the width of the box
 *   on      the middle of the box on the line; a shape with a real `length` hangs from its top edge
 *   pack    side by side, with the top edge along the line
 * The north arrow has none: a line would turn it, and then it would not point north.
 */

const { INK, DETAIL, K } = require('./drawing');

const LIGHT = '#e9edf2';
const WATER = '#eaf4fb';
const WOOD = '#4b2f18';

/*
 * `view`: the size in which the shape picker draws a shape, for one that is drawn outside its box. The
 * picker makes the longer side as large as its cell.
 */

/* ---- doors and windows ------------------------------------------------------------------------ */

/*
 * The drawn thickness of the wall (`d.wall`): the height of the box, and at most a part of the width,
 * so that a door is in proportion in the shape picker, which draws it in a tall box.
 */
const WALL = 'min(h,w*0.6)';
const WALL_OF_WIDE = 'min(h,w*0.3)'; // for an opening of 1.6 m and more
const S = '(1-2*flip)'; // 1: the leaf is below the wall, the number above it
const E = '(1-2*hinge)'; // 1: the hinge is at the left end
const HALF = 'w*0.5';

function side(display, order) {
    return { value: 0, display, order, editor: { type: 1, min: 0, max: 1 } };
}
/* The two ways round of a door or a gate: numbers, 0 or 1, because its expressions read them. */
function turns(d, hinge = true) {
    d.params.flip = side('Other side', 1);
    if (hinge) { d.params.hinge = side('Hinge at the other end', 2); }
    return d;
}
/*
 * The four corners of an opening `thick` through, first the two on the side away from the leaf. They
 * turn with `flip` (and with `hinge`, for a leaf at one end), so that what is pressed can use them.
 */
function corners(thick, turn) {
    const x = (sign) => sign + HALF + (turn ? '*' + turn : '');
    const y = (sign) => sign + thick + '/2*' + S;
    return [[x('-'), y('-')], [x(''), y('-')], [x(''), y('')], [x('-'), y('')]];
}
/* The gap in the wall: white, with a line at each jamb. */
function gap(d, turn) {
    const [a, b, c, e] = corners(d.wall, turn);
    d.poly([a, b, c, e], { stroke: false });
    return d.lines([[a, e], [b, c]], { width: 1.4 });
}
/*
 * The number (text 0) in its circle, outside the wall and upright however the wall runs. `mark` shows the
 * circle: the engine works out sizes again when a parameter changes, and not when a text does. `done`
 * makes it green: every size of the opening is measured (video 2.19).
 */
function number(d, beyond = '') {
    const cy = '-(' + d.wall + '/2+17.5' + beyond + ')*' + S;
    d.params.mark = side('Show the number', 3);
    // A circle of size 0 is still a dot: it goes to a jamb, below the line there.
    d.params.done = side('Measured', 4);
    d.circle('-w*0.5*(1-mark)', cy + '*mark', '25*mark', { fill: '#ffffff', stroke: '#6b6b70', width: 1.4 });
    d.circle('-w*0.5*(1-mark*done)', cy + '*mark*done', '25*mark*done', { fill: '#e3f6e8', stroke: '#2f9e55', width: 1.4 });
    d.draw.unshift(...d.draw.splice(-2));
    d.noFill = d.noFill.map((i) => i + 2);
    d.text('', ['0', cy, '40', '25', '-a'], { fontsize: 11.5, fontweight: 2, textfill: { type: 2, color: 0xff1c1c1e | 0 } });
    return d;
}
/*
 * A leaf of `len` (a part of w) from the hinge at `hx` (a part of w, before `turn`), with its arc.
 * Returns the points of the swing for the bound.
 */
function leaf(d, hx, len, turn, o = {}) {
    const x = (f) => {
        const r = Number(f.toFixed(5));
        return r === 0 ? '0' : (r < 0 ? '-' : '') + 'w*' + Math.abs(r) + (turn ? '*' + turn : '');
    };
    const y = (f) => (f === 0 ? '0' : 'w*' + Number(f.toFixed(5)) + '*' + S);
    const to = hx < 0 ? 1 : -1;
    const c = Math.SQRT1_2;
    const k = (4 / 3) * Math.tan(Math.PI / 16); // an eighth of a circle
    const p = (a, b) => d.pt(x(hx + to * len * a), y(len * b));
    d.add('M ' + p(0, 1) + ' C ' + p(k, 1) + ' ' + p(c - k * c, c + k * c) + ' ' + p(c, c)
        + ' C ' + p(c + k * c, c - k * c) + ' ' + p(1, k) + ' ' + p(1, 0), { fill: false, width: 1, dash: true });
    d.add('M ' + p(0, 0) + ' L ' + p(0, 1), { fill: false, width: o.width || 1.8, ...(o.stroke ? { stroke: o.stroke } : {}) });
    return [p(0, 1), p(c, c), p(1, 0)];
}
/* What is pressed: the gap and the swing of the leaves. Every point is one that is drawn. */
function pressed(d, thick, turn, swing) {
    const [a, b] = corners(thick, turn);
    d.bound = 'M ' + [d.pt(...a), d.pt(...b), ...swing].join(' L ') + ' Z';
    return d;
}

const openings = {
    file: 'doors_windows', name: 'Doors and Windows', id: 'lekh.opening', ratio: 50,
    keywords: ['door', 'window', 'floor plan', 'opening', 'wall', 'room'],
    shapes: [
        ['window', 'Window', 1200, 240, { kind: 'window', height: 1200, online: 'open', words: 'glazing casement pane' }, (d) => {
            d.wall = WALL;
            gap(d);
            const y = [['-' + d.wall + '/2'], ['0'], [d.wall + '/2']];
            d.lines(y.map(([v]) => [['-' + HALF, v], [HALF, v]]), { width: 1.2 });
            number(turnsFlip(d));
        }],
        ['windowtwo', 'Two-part window', 1800, 240, { kind: 'window', height: 1200, online: 'open', words: 'glazing double casement mullion' }, (d) => {
            d.wall = WALL_OF_WIDE;
            gap(d);
            d.lines(['-' + d.wall + '/2', '0', d.wall + '/2'].map((v) => [['-' + HALF, v], [HALF, v]]), { width: 1.2 });
            d.lines([[['0', '-' + d.wall + '/2'], ['0', d.wall + '/2']]], { width: 3 });
            number(turnsFlip(d));
        }],
        ['windowbay', 'Bay window', 2400, 240, { kind: 'window', height: 1400, online: 'open', words: 'bow projecting' }, (d) => {
            d.wall = WALL_OF_WIDE;
            gap(turnsFlip(d));
            const out = (f) => '-(' + d.wall + '/2+w*' + f + ')*' + S;
            const face = '-' + d.wall + '/2*' + S;
            d.poly([['-' + HALF, face], ['-w*0.3', out(0.25)], ['w*0.3', out(0.25)], [HALF, face]], { width: 1.4 });
            d.lines([[['-w*0.44', face], ['-w*0.275', out(0.2)], ['w*0.275', out(0.2)], ['w*0.44', face]]], { width: 1.2 });
            number(d, '+w*0.25');
            d.view = [90, 90];
        }],
        ['door', 'Door', 900, 240, { kind: 'door', height: 2100, online: 'open', words: 'single swing hinged leaf' }, (d) => {
            d.wall = WALL;
            gap(turns(d), E);
            const [tip, mid, end] = leaf(d, -0.5, 1, E);
            number(d);
            pressed(d, d.wall, E, [end, mid, tip]);
            d.view = [50, 100];
        }],
        ['doordouble', 'Double door', 1600, 240, { kind: 'door', height: 2100, online: 'open', words: 'french doors pair two leaves' }, (d) => {
            d.wall = WALL_OF_WIDE;
            gap(turnsFlip(d));
            const a = leaf(d, -0.5, 0.5, '');
            const b = leaf(d, 0.5, 0.5, '');
            number(d);
            pressed(d, d.wall, '', [b[0], b[1], b[2], a[1], a[0]]);
            d.view = [90, 90];
        }],
        ['doorsliding', 'Sliding door', 1800, 240, { kind: 'door', height: 2100, online: 'open', words: 'patio glass panels' }, (d) => {
            d.wall = WALL_OF_WIDE;
            gap(turnsFlip(d));
            for (const [x, s] of [['-w*0.225', '-'], ['w*0.225', '']]) {
                d.box(x, s + d.wall + '*0.14', 'w*0.55', d.wall + '*0.2', { width: 1.4 });
            }
            number(d);
        }],
        ['doorfolding', 'Folding door', 2400, 240, { kind: 'door', height: 2100, online: 'open', words: 'bifold concertina accordion' }, (d) => {
            d.wall = WALL_OF_WIDE;
            gap(turns(d));
            const x = (f) => '-w*' + f + '*' + E;
            const y = 'w*0.18*' + S;
            d.lines([[[x(0.5), '0'], [x(0.42), y], [x(0.34), '0'], [x(0.26), y], [x(0.18), '0']]], { width: 1.8 });
            d.lines([[[x(0.18), '0'], ['w*0.5*' + E, '0']]], { width: 1, dash: true });
            number(d);
            d.view = [90, 45];
        }],
        ['doorpocket', 'Pocket door', 900, 240, { kind: 'door', height: 2100, online: 'open', words: 'sliding cavity hidden' }, (d) => {
            d.wall = WALL;
            gap(turns(d));
            // From `a` to `b`, parts of the width from the end where the pocket begins.
            const panel = (a, b) => [[a, '-'], [b, '-'], [b, ''], [a, '']].map(([f, up]) => [
                (f < 0 ? '-' : '') + 'w*' + Math.abs(f) + '*' + E, up + d.wall + '*0.12']);
            d.poly(panel(0.5, 1.4), { fill: '#ffffff', width: 1, dash: true });
            d.poly(panel(-0.35, 0.65), { width: 1.4 });
            number(d);
            d.view = [50, 90];
        }],
        ['doorgarage', 'Garage door', 2400, 240, { kind: 'door', height: 2100, online: 'open', words: 'up and over roller overhead' }, (d) => {
            d.wall = WALL_OF_WIDE;
            gap(turnsFlip(d));
            d.lines([[['-' + HALF, '0'], [HALF, '0']]], { width: 1.8 });
            const y = 'w*0.45*' + S;
            d.lines([[['-w*0.48', '0'], ['-w*0.48', y], ['w*0.48', y], ['w*0.48', '0']]], { width: 1, dash: true });
            number(d);
            d.view = [90, 90];
        }],
        ['gap', 'Opening', 1000, 240, { kind: 'opening', height: 2100, online: 'open', words: 'archway doorway without door hole pass-through' }, (d) => {
            d.wall = WALL;
            gap(d);
            d.lines([[['-' + HALF, '-' + d.wall + '/2'], [HALF, '-' + d.wall + '/2']], [['-' + HALF, d.wall + '/2'], [HALF, d.wall + '/2']]], { width: 1, dash: true });
        }],
    ],
};
function turnsFlip(d) { return turns(d, false); }
/* ---- stairs ------------------------------------------------------------------------------------ */

const arrow = (d, list, size = 90) => {
    const [a, b] = list.slice(-2);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const back = (s) => [b[0] - ux * size * 1.6 - s * uy * size, b[1] - uy * size * 1.6 + s * ux * size];
    d.lines([list, [back(1), b, back(-1)]], { width: 1.2 });
};
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

const stairs = {
    file: 'stairs', name: 'Stairs', id: 'lekh.stairs', ratio: 50,
    keywords: ['stairs', 'staircase', 'steps', 'floor plan'],
    shapes: [
        ['straight', 'Stairs', 900, 3250, { kind: 'stairs', online: 'pack', words: 'straight flight' }, (d) => {
            d.rect(0, 0, 900, 3250);
            d.lines(range(12, (i) => [[0, 250 * (i + 1)], [900, 250 * (i + 1)]]), { width: 1 });
            arrow(d, [[450, 3125], [450, 125]]);
        }],
        ['corner', 'Stairs with a corner', 2150, 2150, { kind: 'stairs', online: 'pack', words: 'l-shaped quarter landing turn' }, (d) => {
            d.poly([[0, 0], [2150, 0], [2150, 900], [900, 900], [900, 2150], [0, 2150]]);
            d.lines([[[0, 900], [900, 900]], [[900, 0], [900, 900]], ...range(4, (i) => [[0, 1150 + 250 * i], [900, 1150 + 250 * i]]),
                ...range(4, (i) => [[1150 + 250 * i, 0], [1150 + 250 * i, 900]])], { width: 1 });
            arrow(d, [[450, 2025], [450, 450], [2025, 450]]);
        }],
        ['halfturn', 'Stairs with a half turn', 1900, 2650, { kind: 'stairs', online: 'pack', words: 'u-shaped landing dog-leg' }, (d) => {
            d.rect(0, 0, 1900, 2650);
            d.lines([[[0, 900], [1900, 900]], ...range(6, (i) => [[0, 1150 + 250 * i], [900, 1150 + 250 * i]]),
                ...range(6, (i) => [[1000, 1150 + 250 * i], [1900, 1150 + 250 * i]])], { width: 1 });
            d.rect(900, 900, 100, 1750, { width: 1 });
            arrow(d, [[450, 2525], [450, 450], [1450, 450], [1450, 2525]]);
        }],
        ['spiral', 'Spiral stairs', 1600, 1600, { kind: 'stairs', online: 'pack', words: 'round helical' }, (d) => {
            d.circle(800, 800, 1600);
            d.lines(range(12, (i) => { const a = (i * Math.PI) / 6; return [[800 + 100 * Math.cos(a), 800 + 100 * Math.sin(a)], [800 + 800 * Math.cos(a), 800 + 800 * Math.sin(a)]]; }), { width: 1 });
            d.circle(800, 800, 200);
        }],
        ['ramp', 'Ramp', 1200, 3000, { kind: 'ramp', online: 'pack', words: 'slope wheelchair access' }, (d) => {
            d.rect(0, 0, 1200, 3000);
            d.lines([[[0, 3000], [600, 0], [1200, 3000]]], { width: 1, stroke: DETAIL });
            arrow(d, [[600, 2700], [600, 250]]);
        }],
    ],
};

/* ---- fixed furniture ---------------------------------------------------------------------------- */

const furniture = {
    file: 'fixed_furniture', name: 'Fixed Furniture', id: 'lekh.furniture', ratio: 50,
    keywords: ['furniture', 'fitted', 'built-in', 'floor plan', 'room'],
    shapes: [
        ['wardrobe', 'Wardrobe', 1800, 600, { kind: 'wardrobe', height: 600, online: 'pack', words: 'closet clothes built-in' }, (d) => {
            d.rect(0, 0, 1800, 600);
            d.lines([[[60, 290], [1740, 290]], ...range(11, (i) => [[180 + 144 * i, 110], [200 + 144 * i, 470]])], { width: 1, stroke: DETAIL });
            d.lines([[[0, 550], [1800, 550]], [[900, 550], [900, 600]]], { width: 1 });
        }],
        ['cupboard', 'Cupboard', 1000, 450, { kind: 'cupboard', online: 'pack', words: 'cabinet storage unit' }, (d) => {
            d.rect(0, 0, 1000, 450);
            d.lines([[[0, 400], [1000, 400]], [[500, 400], [500, 450]]], { width: 1 });
            d.lines([[[0, 0], [1000, 400]], [[1000, 0], [0, 400]]], { width: 1, stroke: DETAIL });
        }],
        ['shelves', 'Shelves', 1200, 300, { kind: 'shelves', online: 'pack', words: 'bookcase bookshelf shelf' }, (d) => {
            d.rect(0, 0, 1200, 300);
            d.lines([[[400, 0], [400, 300]], [[800, 0], [800, 300]]], { width: 1 });
            d.lines([[[0, 300], [400, 0]], [[400, 300], [800, 0]], [[800, 300], [1200, 0]]], { width: 1, stroke: DETAIL });
        }],
        ['bench', 'Built-in bench', 1500, 500, { kind: 'bench', online: 'pack', words: 'seat window seat banquette' }, (d) => {
            d.rect(0, 0, 1500, 500);
            d.rect(40, 130, 700, 330, { r: 60, width: 1.2, fill: LIGHT });
            d.rect(760, 130, 700, 330, { r: 60, width: 1.2, fill: LIGHT });
        }],
        ['desk', 'Built-in desk', 1400, 600, { kind: 'desk', online: 'pack', words: 'worktop table office' }, (d) => {
            d.rect(0, 0, 1400, 600);
            d.lines([[[450, 0], [450, 600]]], { width: 1, dash: true });
            d.path('M700 640 Q700 520 925 520 Q1150 520 1150 640', { fill: false, width: 1.2, stroke: DETAIL });
        }],
        ['fireplace', 'Fireplace', 1500, 500, { kind: 'fireplace', online: 'pack', words: 'chimney breast hearth stove' }, (d) => {
            d.poly([[0, 0], [1500, 0], [1500, 350], [1100, 350], [1000, 100], [500, 100], [400, 350], [0, 350]], { fill: '#dfe3e8' });
            d.rect(200, 350, 1100, 150, { width: 1.2 });
            d.poly([[500, 100], [1000, 100], [1100, 350], [400, 350]], { width: 1.2 });
        }],
        ['radiator', 'Radiator', 1000, 100, { kind: 'radiator', online: 'pack', words: 'heating heater' }, (d) => {
            d.rect(0, 0, 1000, 100);
            d.lines(range(9, (i) => [[100 * (i + 1), 0], [100 * (i + 1), 100]]), { width: 1 });
        }],
        ['column', 'Column', 300, 300, { kind: 'column', online: 'pack', words: 'pillar post support' }, (d) => {
            d.rect(0, 0, 300, 300, { fill: '#dfe3e8' });
            d.lines([[[0, 0], [300, 300]], [[300, 0], [0, 300]]], { width: 1 });
        }],
    ],
};

/* ---- kitchen ------------------------------------------------------------------------------------ */

const front = (d, W, at = 560) => d.lines([[[0, at], [W, at]]], { width: 1 });

const kitchen = {
    file: 'kitchen', name: 'Kitchen', id: 'lekh.kitchen', ratio: 50,
    keywords: ['kitchen', 'floor plan', 'fitted kitchen'],
    shapes: [
        ['base', 'Base unit', 600, 600, { kind: 'base unit', online: 'pack', words: 'cabinet cupboard worktop counter' }, (d) => {
            d.rect(0, 0, 600, 600); front(d, 600);
        }],
        ['drawers', 'Drawer unit', 600, 600, { kind: 'drawer unit', online: 'pack', words: 'drawers cabinet' }, (d) => {
            d.rect(0, 0, 600, 600); front(d, 600);
            d.lines([[[60, 60], [60, 500], [540, 500], [540, 60]]], { width: 1, stroke: DETAIL });
            d.lines([[[230, 530], [370, 530]]], { width: 2 });
        }],
        ['corner', 'Corner unit', 900, 900, { kind: 'corner unit', online: 'pack', words: 'cabinet cupboard l-shaped' }, (d) => {
            d.poly([[0, 0], [900, 0], [900, 600], [600, 600], [600, 900], [0, 900]]);
            d.lines([[[900, 560], [560, 560], [560, 900]]], { width: 1 });
        }],
        ['wall', 'Wall unit', 600, 300, { kind: 'wall unit', online: 'pack', words: 'cabinet cupboard high overhead' }, (d) => {
            d.rect(0, 0, 600, 300, { dash: true });
            d.lines([[[0, 0], [600, 300]], [[600, 0], [0, 300]]], { width: 1, dash: true, stroke: DETAIL });
        }],
        ['island', 'Island', 1800, 900, { kind: 'island', online: 'pack', words: 'counter breakfast bar worktop' }, (d) => {
            d.rect(0, 0, 1800, 900);
            d.rect(60, 60, 1680, 600, { width: 1, stroke: DETAIL });
        }],
        ['sink', 'Sink', 1000, 600, { kind: 'sink', online: 'pack', words: 'single bowl drainer washing up' }, (d) => {
            d.rect(0, 0, 1000, 600);
            d.rect(60, 90, 400, 420, { r: 70, width: 1.2, fill: WATER });
            d.circle(260, 300, 70, { width: 1.2 });
            d.lines(range(5, (i) => [[540 + 85 * i, 130], [540 + 85 * i, 480]]), { width: 1, stroke: DETAIL });
            d.lines([[[260, 40], [260, 180]]], { width: 2.5 });
        }],
        ['sinktwo', 'Double sink', 1000, 600, { kind: 'sink', online: 'pack', words: 'two bowls washing up' }, (d) => {
            d.rect(0, 0, 1000, 600);
            for (const x of [60, 520]) {
                d.rect(x, 110, 420, 410, { r: 70, width: 1.2, fill: WATER });
                d.circle(x + 210, 315, 70, { width: 1.2 });
            }
            d.lines([[[500, 40], [500, 190]]], { width: 2.5 });
        }],
        ['hob', 'Hob', 600, 600, { kind: 'hob', online: 'pack', words: 'cooktop stove burner cooker' }, (d) => {
            d.rect(0, 0, 600, 600);
            d.rect(30, 50, 540, 480, { r: 30, width: 1.2, fill: LIGHT });
            for (const [x, y, r] of [[165, 175, 170], [430, 175, 210], [165, 400, 210], [430, 400, 170]]) {
                d.circle(x, y, r, { width: 1.4 });
                d.circle(x, y, r / 2, { width: 1, stroke: DETAIL });
            }
        }],
        ['cooker', 'Cooker', 600, 600, { kind: 'cooker', online: 'pack', words: 'oven range stove' }, (d) => {
            d.rect(0, 0, 600, 600);
            for (const [x, y] of [[165, 150], [435, 150], [165, 370], [435, 370]]) {
                d.circle(x, y, 180, { width: 1.4 });
                d.lines([[[x - 90, y], [x + 90, y]], [[x, y - 90], [x, y + 90]]], { width: 1, stroke: DETAIL });
            }
            front(d, 600, 500);
            for (const x of [120, 240, 360, 480]) { d.circle(x, 550, 40, { width: 1 }); }
        }],
        ['fridge', 'Fridge', 600, 650, { kind: 'fridge', online: 'pack', words: 'refrigerator freezer' }, (d) => {
            d.rect(0, 0, 600, 650);
            d.lines([[[0, 590], [600, 590]]], { width: 1 });
            d.lines([[[300, 130], [300, 430]], [[170, 205], [430, 355]], [[430, 205], [170, 355]]], { width: 1.4, stroke: DETAIL });
            d.lines([[[480, 620], [570, 620]]], { width: 2.5 });
        }],
        ['dishwasher', 'Dishwasher', 600, 600, { kind: 'dishwasher', online: 'pack', words: 'appliance dishes' }, (d) => {
            d.rect(0, 0, 600, 600); front(d, 600);
            d.circle(300, 280, 380, { width: 1.2 });
            d.circle(300, 280, 230, { width: 1, stroke: DETAIL });
            d.lines([[[60, 60], [60, 500]], [[540, 60], [540, 500]]], { width: 1, stroke: DETAIL });
        }],
        ['washer', 'Washing machine', 600, 600, { kind: 'washing machine', online: 'pack', words: 'laundry dryer tumble appliance' }, (d) => {
            d.rect(0, 0, 600, 600); front(d, 600);
            d.circle(300, 300, 380, { width: 1.4 });
            d.path('M150 320 Q225 250 300 320 Q375 390 450 320', { fill: false, width: 1.4, stroke: DETAIL });
            d.circle(500, 70, 60, { width: 1 });
        }],
    ],
};

/* ---- bathroom ----------------------------------------------------------------------------------- */

const bathroom = {
    file: 'bathroom', name: 'Bathroom', id: 'lekh.bathroom', ratio: 50,
    keywords: ['bathroom', 'washroom', 'plumbing', 'floor plan'],
    shapes: [
        ['toilet', 'Toilet', 380, 700, { kind: 'toilet', online: 'pack', words: 'wc lavatory loo' }, (d) => {
            d.path('M60 200 C0 420 40 700 190 700 C340 700 380 420 320 200 Z');
            d.path('M100 250 C60 430 90 640 190 640 C290 640 320 430 280 250 Z', { width: 1, stroke: DETAIL, fill: WATER });
            d.rect(0, 0, 380, 200, { r: 30 });
            d.circle(190, 100, 50, { width: 1 });
        }],
        ['bidet', 'Bidet', 380, 560, { kind: 'bidet', online: 'pack', words: 'washing' }, (d) => {
            d.path('M0 60 Q0 0 60 0 L320 0 Q380 0 380 60 C400 330 330 560 190 560 C50 560 -20 330 0 60 Z');
            d.path('M70 170 C60 340 100 490 190 490 C280 490 320 340 310 170 Q190 110 70 170 Z', { width: 1, stroke: DETAIL, fill: WATER });
            d.circle(190, 300, 45, { width: 1 });
            d.lines([[[190, 50], [190, 170]]], { width: 2.5 });
        }],
        ['urinal', 'Urinal', 400, 350, { kind: 'urinal', online: 'pack', words: 'toilet wc' }, (d) => {
            d.path('M0 0 L400 0 L400 100 C400 260 300 350 200 350 C100 350 0 260 0 100 Z');
            d.path('M70 80 L330 80 C330 210 270 280 200 280 C130 280 70 210 70 80 Z', { width: 1, stroke: DETAIL, fill: WATER });
            d.circle(200, 190, 40, { width: 1 });
        }],
        ['basin', 'Basin', 600, 450, { kind: 'basin', online: 'pack', words: 'sink wash hand' }, (d) => {
            d.path('M0 40 Q0 0 40 0 L560 0 Q600 0 600 40 L600 200 C600 370 460 450 300 450 C140 450 0 370 0 200 Z');
            d.ellipse(300, 250, 430, 290, { width: 1.2, fill: WATER });
            d.circle(300, 250, 45, { width: 1 });
            d.lines([[[300, 40], [300, 170]]], { width: 2.5 });
        }],
        ['basintwo', 'Double basin', 1200, 500, { kind: 'basin', online: 'pack', words: 'vanity unit two sinks' }, (d) => {
            d.rect(0, 0, 1200, 500);
            for (const x of [300, 900]) {
                d.ellipse(x, 270, 430, 300, { width: 1.2, fill: WATER });
                d.circle(x, 270, 45, { width: 1 });
                d.lines([[[x, 40], [x, 180]]], { width: 2.5 });
            }
        }],
        ['bath', 'Bath', 1700, 700, { kind: 'bath', online: 'pack', words: 'bathtub tub' }, (d) => {
            d.rect(0, 0, 1700, 700);
            d.path('M150 70 L1350 70 C1560 70 1630 200 1630 350 C1630 500 1560 630 1350 630 L150 630 Q70 630 70 550 L70 150 Q70 70 150 70 Z', { width: 1.2, fill: WATER });
            d.circle(210, 350, 70, { width: 1.2 });
            d.lines([[[20, 350], [120, 350]]], { width: 2.5 });
        }],
        ['shower', 'Shower', 900, 900, { kind: 'shower', online: 'pack', words: 'tray cubicle enclosure' }, (d) => {
            d.rect(0, 0, 900, 900);
            d.rect(45, 45, 810, 810, { r: 50, width: 1, fill: WATER });
            d.lines([[[45, 45], [855, 855]], [[855, 45], [45, 855]]], { width: 1, stroke: DETAIL });
            d.circle(450, 450, 90, { width: 1.2 });
        }],
        ['showercorner', 'Corner shower', 900, 900, { kind: 'shower', online: 'pack', words: 'quadrant tray cubicle' }, (d) => {
            const q = (a, r) => 'M' + a + ' ' + a + ' L' + r + ' ' + a + ' L' + r + ' 400 C' + r + ' ' + (400 + (r - 400) * K) + ' ' + (400 + (r - 400) * K) + ' ' + r + ' 400 ' + r + ' L' + a + ' ' + r + ' Z';
            d.path(q(0, 900));
            d.path(q(45, 850), { width: 1, fill: WATER });
            d.circle(170, 170, 90, { width: 1.2 });
        }],
        ['towelrail', 'Towel rail', 600, 120, { kind: 'towel rail', online: 'pack', words: 'heated radiator' }, (d) => {
            d.rect(0, 0, 600, 40, { width: 1.2 });
            d.lines([[[60, 40], [60, 100]], [[540, 40], [540, 100]]], { width: 1.4 });
            d.lines([[[0, 100], [600, 100]]], { width: 3 });
        }],
    ],
};

/* ---- gutter and fence fittings -------------------------------------------------------------------- */

const GUTTER = '#007aff';
const POST = 'min(12,w*0.12)';

/* A post of a gate just outside the opening. */
function gatePosts(d) {
    for (const s of ['-', '']) {
        d.box(s + '(w*0.5+' + POST + '/2)', '0', POST, POST, { width: 0, fill: WOOD });
    }
}
/* Nothing of the fence between the posts. */
function gateGap(d, turn) {
    d.poly(corners('h', turn), { stroke: false });
}
/* Its name, on the side away from the leaf and upright. */
function gateName(d) {
    d.text('Gate', ['0', '-18*' + S, 'w', '24', '-a'], { fontsize: 14 });
    d.sample = '\n';
}
const LEAF = { width: 3 };

const fittings = {
    file: 'gutter_fence', name: 'Gutter and Fence', id: 'lekh.fitting', ratio: 50,
    keywords: ['fitting', 'gutter', 'fence', 'roof', 'yard'],
    shapes: [
        ['downspout', 'Downspout', 75, 3000, { kind: 'downspout', online: 'on', length: 3000, stroke: '#0a9d8f', words: 'downpipe drainpipe rainwater leader' }, (d) => {
            const v = [['0', '-h/2'], ['0', 'h/2']];
            d.lines([v], { stroke: '#ffffff', width: 11 });
            d.lines([v], { width: 7 });
            for (const y of ['-h/2', 'h/2']) { d.circle('0', y, '13', { fill: '#ffffff', width: 2.5 }); }
            d.title('', 'right');
            d.view = [30, 100];
        }],
        ['outlet', 'Gutter outlet', 200, 200, { kind: 'outlet', online: 'on', stroke: GUTTER, words: 'drop connector rainwater' }, (d) => {
            d.rect(0, 0, 200, 90, { width: 2 });
            d.poly([[55, 90], [145, 90], [130, 200], [70, 200]], { width: 2 });
            d.title('');
        }],
        ['endcap', 'End cap', 60, 125, { kind: 'end cap', online: 'on', stroke: GUTTER, words: 'gutter stop end' }, (d) => {
            d.path('M0 0 L40 0 Q60 0 60 20 L60 105 Q60 125 40 125 L0 125 Z', { width: 2, fill: '#d9ebff' });
            d.title('');
        }],
        ['gutterjoint', 'Gutter joint', 150, 125, { kind: 'joint', online: 'on', stroke: GUTTER, words: 'union connector bracket' }, (d) => {
            d.rect(0, 0, 150, 125, { width: 2, fill: '#d9ebff' });
            d.lines([[[75, 0], [75, 125]]], { width: 1.2, dash: true });
            d.title('');
        }],
        ['gate', 'Gate', 1200, 100, { kind: 'gate', height: 1200, online: 'open', stroke: WOOD, words: 'garden fence entrance single' }, (d) => {
            gateGap(turns(d), E);
            const [tip, mid, end] = leaf(d, -0.5, 1, E, LEAF);
            gatePosts(d);
            gateName(d);
            pressed(d, 'h', E, [end, mid, tip]);
            d.view = [60, 120];
        }],
        ['gatedouble', 'Double gate', 3000, 100, { kind: 'gate', height: 1800, online: 'open', stroke: WOOD, words: 'drive entrance two leaves' }, (d) => {
            gateGap(turnsFlip(d));
            const a = leaf(d, -0.5, 0.5, '', LEAF);
            const b = leaf(d, 0.5, 0.5, '', LEAF);
            gatePosts(d);
            gateName(d);
            pressed(d, 'h', '', [b[0], b[1], b[2], a[1], a[0]]);
            d.view = [100, 100];
        }],
        ['gatesliding', 'Sliding gate', 3000, 100, { kind: 'gate', height: 1800, online: 'open', stroke: WOOD, words: 'drive entrance rolling' }, (d) => {
            gateGap(turns(d));
            const y = '9*' + S;
            d.lines([[['-w*0.5*' + E, y], ['w*0.62*' + E, y]]], { width: 3 });
            d.lines([[['w*0.62*' + E, y], ['w*1.5*' + E, y]]], { width: 1, dash: true });
            gatePosts(d);
            gateName(d);
            d.view = [50, 150];
        }],
        ['post', 'Fence post', 100, 100, { kind: 'post', online: 'on', stroke: WOOD, words: 'stake corner end square' }, (d) => {
            d.rect(0, 0, 100, 100, { fill: WOOD, stroke: false });
        }],
        ['postround', 'Round post', 100, 100, { kind: 'post', online: 'on', stroke: WOOD, words: 'stake pole' }, (d) => {
            d.circle(50, 50, 100, { fill: WOOD, stroke: false });
        }],
    ],
};

/* ---- duct parts ------------------------------------------------------------------------------------ */

const ducts = {
    file: 'duct_parts', name: 'Duct Parts', id: 'lekh.ductpart', ratio: 50,
    keywords: ['duct', 'air', 'ventilation', 'extraction', 'exhaust'],
    shapes: [
        ['hood', 'Hood', 1200, 700, { kind: 'hood', online: 'inline', stroke: '#4b5a6a', fill: '#dfe5ec', words: 'capture canopy extractor' }, (d) => {
            d.poly([[0, 700], [400, 0], [800, 0], [1200, 700]], { width: 2.5 }).title('Hood');
        }],
        ['filter', 'Filter', 1000, 820, { kind: 'filter', online: 'inline', stroke: '#333333', words: 'dust collector bag cartridge' }, (d) => {
            d.rect(0, 0, 1000, 820, { r: 45, width: 2.5 });
            d.lines([[[136, 118], [864, 700]], [[136, 309], [627, 700]], [[382, 118], [864, 500]], [[136, 500], [382, 700]], [[627, 118], [864, 309]]], { width: 2.5, stroke: DETAIL });
            d.title('Filter');
        }],
        ['fan', 'Fan', 800, 800, { kind: 'fan', online: 'inline', stroke: '#333333', words: 'blower ventilator extractor' }, (d) => {
            d.circle(400, 400, 800, { width: 2.5 });
            // One blade, turned three times by a quarter.
            const blade = [[0, 0], [-90, -190], [-20, -330], [110, -330], [200, -210], [110, -60], [0, 0]];
            for (let q = 0; q < 4; q++) {
                const p = blade.map(([x, y]) => { let r = [x, y]; for (let i = 0; i < q; i++) { r = [-r[1], r[0]]; } return (400 + r[0]) + ' ' + (400 + r[1]); });
                d.path('M' + p[0] + ' C' + p.slice(1, 4).join(' ') + ' C' + p.slice(4, 7).join(' ') + ' Z', { width: 1.5, fill: '#b7c3cf' });
            }
            d.title('Fan');
        }],
        ['damper', 'Damper', 300, 300, { kind: 'damper', online: 'inline', stroke: '#5d6b7a', fill: '#d6dee7', words: 'valve flow control blade' }, (d) => {
            d.rect(0, 0, 300, 300, { width: 2 });
            d.lines([[[50, 270], [250, 30]]], { width: 3 });
            d.circle(150, 150, 60, { width: 1.5, fill: '#ffffff' });
            d.title('Damper');
        }],
        ['stack', 'Stack', 420, 940, { kind: 'stack', online: 'inline', stroke: '#5d6b7a', fill: '#d6dee7', words: 'chimney outlet discharge roof' }, (d) => {
            d.rect(90, 160, 240, 780, { width: 2 });
            d.poly([[0, 180], [420, 180], [210, 0]], { fill: '#8fa0b2', stroke: false });
            d.title('Stack', 'left');
        }],
    ],
};

/* ---- stalls, vehicles, north arrow ------------------------------------------------------------------- */

const CAR = '#dbe7f5';
/* A vehicle seen from above, its front to the right. */
function vehicle(d, L, B, o) {
    for (const x of o.wheels) {
        for (const y of [0, B]) { d.rect(x - 330, y === 0 ? 0 : B - 140, 660, 140, { r: 50, fill: '#4b5563', stroke: false }); }
    }
    d.rect(0, 50, L, B - 100, { r: o.r });
}

const site = {
    file: 'site_plan', name: 'Site Plan', id: 'lekh.site', ratio: 200,
    keywords: ['site plan', 'yard', 'market', 'event', 'parking'],
    shapes: [
        ['stall', 'Stall', 3000, 3000, { kind: 'stall', online: 'pack', stroke: '#3b6ea8', fill: '#e8f1fd', words: 'market pitch booth stand' }, (d) => {
            d.rect(0, 0, 3000, 3000, { width: 1.5 });
            d.text('', ['0', '0', 'w', 'h'], { fontsize: 28, fontweight: 2, textfill: { type: 2, color: 0xff1f3f66 | 0 } });
            d.texts[0].fit = 'shrink';
            d.sample = 'S1';
        }],
        ['tent', 'Tent', 3000, 3000, { kind: 'tent', online: 'pack', stroke: '#3b6ea8', fill: '#e8f1fd', words: 'gazebo canopy marquee stall' }, (d) => {
            d.rect(0, 0, 3000, 3000, { width: 1.5 });
            d.lines([[[0, 0], [3000, 3000]], [[3000, 0], [0, 3000]]], { width: 1 });
            for (const [x, y] of [[0, 0], [3000, 0], [0, 3000], [3000, 3000]]) { d.circle(x, y, 200, { fill: '#3b6ea8', stroke: false }); }
            d.title('');
        }],
        ['car', 'Car', 4500, 1900, { kind: 'car', online: 'pack', stroke: INK, fill: CAR, words: 'vehicle automobile parking' }, (d) => {
            vehicle(d, 4500, 1900, { wheels: [900, 3600], r: 420 });
            d.path('M1050 330 Q820 950 1050 1570 L1450 1420 L1450 480 Z', { width: 1, fill: '#9fb3c8' });
            d.path('M3250 300 Q3550 950 3250 1600 L2700 1420 L2700 480 Z', { width: 1, fill: '#9fb3c8' });
            d.lines([[[1450, 480], [2700, 480]], [[1450, 1420], [2700, 1420]]], { width: 1 });
            d.title('');
        }],
        ['van', 'Van', 5500, 2100, { kind: 'van', online: 'pack', stroke: INK, fill: CAR, words: 'vehicle delivery transporter' }, (d) => {
            vehicle(d, 5500, 2100, { wheels: [1000, 4500], r: 250 });
            d.path('M4750 280 Q5000 1050 4750 1820 L4200 1700 L4200 400 Z', { width: 1, fill: '#9fb3c8' });
            d.lines([[[3900, 50], [3900, 2050]], ...range(4, (i) => [[700 + 750 * i, 250], [700 + 750 * i, 1850]])], { width: 1, stroke: DETAIL });
            d.title('');
        }],
        ['truck', 'Truck', 8500, 2500, { kind: 'truck', online: 'pack', stroke: INK, fill: CAR, words: 'vehicle lorry delivery hgv' }, (d) => {
            for (const x of [1300, 2500, 7600]) { for (const y of [0, 2360]) { d.rect(x - 450, y, 900, 140, { r: 50, fill: '#4b5563', stroke: false }); } }
            d.rect(6400, 100, 2100, 2300, { r: 300 });
            d.path('M7900 300 Q8250 1250 7900 2200 L7500 2050 L7500 450 Z', { width: 1, fill: '#9fb3c8' });
            d.rect(0, 50, 6200, 2400, { r: 60, fill: '#ffffff' });
            d.lines([[[6200, 1250], [6400, 1250]]], { width: 3 });
            d.title('');
        }],
        ['trailer', 'Food trailer', 4000, 2200, { kind: 'trailer', online: 'pack', stroke: INK, fill: CAR, words: 'catering truck kiosk vehicle' }, (d) => {
            for (const y of [0, 2060]) { d.rect(1100, y, 700, 140, { r: 50, fill: '#4b5563', stroke: false }); }
            d.lines([[[3200, 300], [4000, 1100], [3200, 1900]]], { width: 2 });
            d.rect(0, 50, 3250, 2100, { r: 200 });
            d.rect(500, 1600, 2200, 550, { width: 1, fill: '#ffffff' });
            d.title('');
        }],
        ['parking', 'Parking space', 2500, 5000, { kind: 'parking space', online: 'pack', stroke: '#6b6b70', words: 'car park bay lot' }, (d) => {
            d.rect(0, 0, 2500, 5000, { stroke: false });
            d.lines([[[0, 5000], [0, 0], [2500, 0], [2500, 5000]]], { width: 2 });
            d.text('P', ['0', '0', 'w', 'h'], { fontsize: 20, fontweight: 2, textfill: { type: 2, color: 0xff6b6b70 | 0 } });
        }],
        ['north', 'North arrow', 4000, 5200, { kind: 'north arrow', stroke: INK, words: 'compass orientation direction' }, (d) => {
            d.circle(2000, 3200, 4000, { width: 1.5 });
            d.poly([[2000, 1000], [3200, 4700], [2000, 3950]], { fill: INK, width: 1.2 });
            d.poly([[2000, 1000], [2000, 3950], [800, 4700]], { fill: '#ffffff', width: 1.2 });
            d.text('N', [2000, 480, 'w', 900], { fontsize: 14, fontweight: 2 });
        }],
    ],
};

module.exports = { number: 1, name: 'Shape pack 1', libraries: [openings, stairs, furniture, kitchen, bathroom, fittings, ducts, site] };
