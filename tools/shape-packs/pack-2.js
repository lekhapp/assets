'use strict';

/*
 * Shape pack 2 (Work 01MARJF5WER6WFCXFQAKNYRS76): electrical symbols in IEC and ANSI form, ready-made boxes
 * for access control, audio and video and networks, and the parts of a panel at real size.
 *
 * Every shape is a component: it has the hidden value `equipment` (spec 07 §1), and its connections have
 * ids that are stored by the wires on boards. AN ID IS NEVER RENAMED OR USED AGAIN. The ids of a type stand
 * once, in `TYPES`, for its IEC and its ANSI symbol; the two may have other names and letters.
 *
 * The circles of the connections are drawn by the engine, not here.
 *
 * Texts, in this order (lekhjs `equipmentSlots` reads them by it):
 *   symbols            0 number, 1 rating, then the name of each connection, then letters of the drawing
 *   boxes and panel    0 name, 1 the line under it, 2 number, then the name of each connection
 *
 * Symbols are described in points from the middle; the connections stand on a grid of 24, as those of the
 * boxes that users make, and the poles of one thing 48 apart. Panel parts are described in millimetres.
 */

const { Drawing, paint } = require('./drawing');

const DARK = '#1c1c1e';
const GREY = '#5b5b60';
const LINE = '#48484c';

/* ---- the component types ------------------------------------------------------------------------ */

/*
 * The connections of a type: id, kind, and the name on an IEC and on an ANSI symbol. The id of terminal 13 is
 * `t13`, not `13`: the connections of a component are listed in the order of the members of `ports`, and JSON in
 * JavaScript puts members that are whole numbers first, so a list with them could never be sorted by the user.
 */
const c = (name, kind, iec = name, ansi = iec) => ({ id: /^\d/.test(name) ? 't' + name : name, kind, iec, ansi });
const P = (...ids) => ids.map((id) => c(id, 'power'));
const O = (...ids) => ids.map((id) => c(id, 'other'));
const R = (...ids) => ids.map((id) => c(id, 'relay'));
const PE = c('PE', 'ground', 'PE', 'GND');

/* `real`: how large it is in a panel, in millimetres; the panel part of the same type is drawn with it. */
const MODULE = 18;
const FRONT = 85;
const modules = (n) => [n * MODULE, FRONT];

const TYPES = {
    'fuse': { ports: P('1', '2'), real: modules(1), iec: 'F', ansi: 'FU' },
    'fuse-3-pole': { ports: P('1', '2', '3', '4', '5', '6'), real: modules(3), iec: 'F', ansi: 'FU' },
    'circuit-breaker': { ports: P('1', '2'), real: modules(1), iec: 'Q', ansi: 'CB' },
    'circuit-breaker-3-pole': { ports: P('1', '2', '3', '4', '5', '6'), real: modules(3), iec: 'Q', ansi: 'CB' },
    'residual-current-breaker': { ports: P('1', '2', '3', '4'), real: modules(2), iec: 'Q', ansi: 'CB' },
    'disconnect-switch-3-pole': { ports: P('1', '2', '3', '4', '5', '6'), real: modules(3), iec: 'Q', ansi: 'DS' },
    'surge-protector': { ports: [c('1', 'power'), PE], real: modules(1), iec: 'F', ansi: 'SPD' },
    'contactor': { ports: [...O('A1', 'A2'), ...P('1', '2', '3', '4', '5', '6')], real: [45, FRONT], iec: 'K', ansi: 'M' },
    'overload-relay': { ports: [...P('1', '2', '3', '4', '5', '6'), ...R('95', '96')], iec: 'F', ansi: 'OL' },
    'relay': { ports: [...O('A1', 'A2'), ...R('11', '12', '14')], real: [16, 80], iec: 'K', ansi: 'CR' },
    'relay-coil': { ports: O('A1', 'A2'), iec: 'K', ansi: 'CR' },
    'timer-on-delay': { ports: O('A1', 'A2'), real: modules(1), iec: 'K', ansi: 'TR' },
    'contact-normally-open': { ports: R('13', '14'), iec: 'K', ansi: 'CR' },
    'contact-normally-closed': { ports: R('21', '22'), iec: 'K', ansi: 'CR' },
    'contact-changeover': { ports: R('11', '12', '14'), iec: 'K', ansi: 'CR' },
    'push-button-normally-open': { ports: O('13', '14'), iec: 'S', ansi: 'PB' },
    'push-button-normally-closed': { ports: O('21', '22'), iec: 'S', ansi: 'PB' },
    'emergency-stop': { ports: O('21', '22'), iec: 'S', ansi: 'PB' },
    'selector-switch': { ports: O('13', '14', '23', '24'), iec: 'S', ansi: 'SS' },
    'limit-switch': { ports: O('13', '14'), iec: 'S', ansi: 'LS' },
    'switch': { ports: O('1', '2'), iec: 'S', ansi: 'SW' },
    'indicator-light': { ports: O('X1', 'X2'), iec: 'P', ansi: 'LT' },
    'horn': { ports: O('1', '2'), iec: 'P', ansi: 'AH' },
    'motor-3-phase': { ports: [c('U', 'power', 'U', 'T1'), c('V', 'power', 'V', 'T2'), c('W', 'power', 'W', 'T3'), PE], iec: 'M', ansi: 'MTR' },
    'motor-1-phase': { ports: [...P('L', 'N'), PE], iec: 'M', ansi: 'MTR' },
    'heater': { ports: P('1', '2'), iec: 'E', ansi: 'HTR' },
    'transformer': { ports: [c('P1', 'power', 'P1', 'H1'), c('P2', 'power', 'P2', 'H2'), c('S1', 'power', 'S1', 'X1'), c('S2', 'power', 'S2', 'X2')], iec: 'T', ansi: 'T' },
    'power-supply': { ports: [...P('L', 'N'), PE, c('plus', 'power', '+'), c('minus', 'ground', '−')], iec: 'G', ansi: 'PS' },
    'battery': { ports: [c('plus', 'power', '+'), c('minus', 'ground', '−')], iec: 'G', ansi: 'BAT' },
    'earth': { ports: [PE], iec: '', ansi: '' },
    'terminal': { ports: O('1', '2'), iec: 'X', ansi: 'TB' },
};

/* ---- how a component is described ---------------------------------------------------------------- */

const SIDES = { left: 'left', right: 'right', up: 'top', down: 'bottom' };

/* A drawing in points from the middle of the box, with its connections. */
class Component extends Drawing {
    constructor(W, H) {
        super(W, H);
        this.ports = [];
        this.named = {};
    }
    x(v) { return v + this.W / 2; }
    y(v) { return v + this.H / 2; }
    /* Open lines; each a list of numbers x, y, x, y. */
    l(...lists) { return this.line({}, ...lists); }
    line(o, ...lists) {
        return this.lines(lists.map((l) => l.flatMap((v, i) => (i % 2 ? [] : [[this.x(v), this.y(l[i + 1])]]))), o);
    }
    dashed(...lists) { return this.line({ width: 1.2, dash: true }, ...lists); }
    area(list, o) { return this.poly(list.flatMap((v, i) => (i % 2 ? [] : [[this.x(v), this.y(list[i + 1])]])), o); }
    o(cx, cy, d, o) { return this.circle(this.x(cx), this.y(cy), d, o); }
    bar(x, y, w, h, o) { return this.rect(this.x(x), this.y(y), w, h, o); }
    /* A curve or several: 'M x y C ...' from the middle. */
    curve(d, o = { fill: false }) {
        let first = false;
        return this.path(d.replace(/-?\d+(?:\.\d+)?/g, (n) => { first = !first; return String(Number(((first ? this.x(Number(n)) : this.y(Number(n)))).toFixed(3))); }), o);
    }
    /*
     * A connection. Its point is its own in `data`: the engine reads it without what is drawn. `dir` is where a
     * wire leaves.
     */
    port(id, x, y, dir) {
        const at = (n, v, s) => (v === 0 ? '0' : Drawing.part(n, v / s));
        const i = this.data.push(at('w', x, this.W), at('h', y, this.H)) - 2;
        this.ports.push({ id, x: i, y: i + 1, dir });
        this.named[id] = [x, y, dir];
        return this;
    }
}

const from = (n, v, size) => { const p = Drawing.part(n, v / size); return p === '0' ? '' : p; };
const plus = (e, n) => (n === 0 ? e || '0' : e === '' ? String(n) : e + (n < 0 ? '-' : '+') + Math.abs(n));
const LEFT = { textalignhorizontal: 2, textalignvertical: 1 };
const MIDDLE = { textalignhorizontal: 1, textalignvertical: 1 };
const RIGHT = { textalignhorizontal: 3, textalignvertical: 1 };

/* A text whose size does not grow with the shape; it gets smaller where it does not fit. */
function words(d, text, where, style) {
    d.text(text, where, style);
    d.texts[d.texts.length - 1].fit = 'shrink';
    return d;
}

function equipment(type, name, letter, names, sides, picture, detail = '') {
    const t = TYPES[type];
    const real = t && t.real;
    return {
        version: 1, type, letter, number: '', name,
        properties: detail === '' ? {} : { detail },
        ports: Object.fromEntries(names.map(([id, kind, said], i) => [id, { name: said, kind, side: sides[i] }])),
        ...(real ? { real: { width: real[0], height: real[1] } } : {}),
        picture, partof: '',
    };
}

/* ---- symbols ------------------------------------------------------------------------------------- */

/*
 * One symbol. `o.beside`: number and rating to the right of it; otherwise above and below. The drawing puts
 * its connections with `port`; here they get their order, their kinds and their names. `o.plain`: the names are
 * not written. `o.view`: the size that the shape picker draws it in, so that its letters can be read there.
 */
function symbol(standard, id, type, name, W, H, keywords, draw, o = {}) {
    return [id, name, W, H, { words: keywords, points: true }, (d) => {
        // The texts come first, so that the number is the first text.
        const upright = { fontsize: 12, fontweight: 2, textfill: paint(DARK) };
        const small = { fontsize: 11, textfill: paint(GREY) };
        if (o.above) {
            const x = o.at || 0;
            words(d, '', [plus(from('w', x, W), 0), '-h*0.5-' + (o.lift || 9), '96', '16', '-a'], { ...upright, ...MIDDLE });
            words(d, '', [plus(from('w', x, W), 0), 'h*0.5+' + (o.drop || 9), '96', '16', '-a'], { ...small, ...MIDDLE });
        } else {
            const x = 'w*0.5+' + (42 + (o.beside || 0));
            // One under the other also when the symbol is turned.
            words(d, '', [x + '-8*sin(a)', '-8*cos(a)', '76', '16', '-a'], { ...upright, ...LEFT });
            words(d, '', [x + '+8*sin(a)', '8*cos(a)', '76', '16', '-a'], { ...small, ...LEFT });
        }
        draw(d);
        d.view = o.view || null;
        const t = TYPES[type];
        const order = t.ports.map((p) => p.id);
        d.ports.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
        if (d.ports.map((p) => p.id).join() !== order.join()) { throw new Error(id + ': the connections of ' + type + ' are ' + order.join()); }
        // The letters in the drawing go behind the names of the connections.
        const letters = d.texts.splice(2);
        for (const p of t.ports) {
            const [x, y, dir] = d.named[p.id];
            const [px, py] = [from('w', x, W), from('h', y, H)];
            const where = dir === 'up' ? [plus(px, 16), plus(py, 13)] : dir === 'down' ? [plus(px, 16), plus(py, -13)]
                // Farther from its line when it stands beside it, in a symbol that is turned.
                : [plus(px, dir === 'left' ? 17 : -17), plus(py, -8) + '-6*sin(a)*sin(a)'];
            words(d, o.plain ? '' : p[standard], [...where, '20', '11', '-a'], { fontsize: 9, textfill: paint(GREY), ...(dir === 'up' || dir === 'down' ? LEFT : dir === 'left' ? LEFT : RIGHT) });
        }
        d.texts.push(...letters);
        d.component = equipment(type, name, t[standard], t.ports.map((p) => [p.id, p.kind, p[standard]]), d.ports.map((p) => SIDES[p.dir]), 'symbol');
    }];
}

/* Letters that belong to the drawing, such as the M of a motor. The shape picker leaves them out where `o.view` is not set. */
function letters(d, text, x, y, w, h, size) {
    words(d, text, [d.x(x), d.y(y), String(w), String(h), '-a'], { fontsize: size, fontweight: 2, textfill: paint(DARK), ...MIDDLE });
}

const THICK = { width: 3.2 };
const SOLID = { fill: DARK, width: 1 };
/* Two leads of a pole at `x`, from the connections to `a` above and `b` below the middle. */
function leads(d, x, a, b, ids, end = 48) {
    d.l([x, -end, x, -a], [x, b, x, end]);
    if (ids) { d.port(ids[0], x, -end, 'up').port(ids[1], x, end, 'down'); }
}
/* The same from left to right at the height `y`. */
function across(d, y, a, b, ids, end = 48) {
    d.l([-end, y, -a, y], [b, y, end, y]);
    if (ids) { d.port(ids[0], -end, y, 'left').port(ids[1], end, y, 'right'); }
}
const poles = [['t1', 't2'], ['t3', 't4'], ['t5', 't6']];

/* IEC: the moving part of a contact turns at its lower end and opens to the left. */
function make(d, x, ids) {
    leads(d, x, 14, 14, ids);
    d.l([x, 14, x - 13, -15]);
}
function breakContact(d, x, ids) {
    leads(d, x, 12, 14, ids);
    d.l([x, -12, x + 12, -12], [x, 14, x + 13, -19]);
}
/* What a contact does, drawn on its fixed end. */
const cross = (d, x) => d.l([x - 5, -19, x + 5, -9], [x + 5, -19, x - 5, -9]);
const half = (d, x) => d.curve('M' + x + ' -24 C' + (x - 7) + ' -24 ' + (x - 7) + ' -14 ' + x + ' -14');
const isolate = (d, x) => { d.l([x - 6, -14, x + 6, -14]); d.o(x, -10.5, 6, { width: 1.4 }); };
/* The blade of `make` at the height of the middle. */
const BLADE = -6.3;
const coilIec = (d, x) => { leads(d, x, 11, 11, ['A1', 'A2']); d.bar(x - 18, -11, 36, 22); };
/* By what a contact is worked: to the left of it, joined by a dashed line. */
const push = (d, x) => d.l([x + 6, -7, x, -7, x, 7, x + 6, 7]);

const iecShapes = [
    symbol('iec', 'fuse', 'fuse', 'Fuse', 48, 96, 'fuse link cartridge protection', (d) => {
        d.bar(-7, -18, 14, 36);
        leads(d, 0, -48, -48, null);
        d.port('t1', 0, -48, 'up').port('t2', 0, 48, 'down');
    }),
    symbol('iec', 'breaker', 'circuit-breaker', 'Circuit breaker', 48, 96, 'mcb miniature protection trip', (d) => {
        make(d, 0, poles[0]); cross(d, 0);
    }),
    symbol('iec', 'breaker3', 'circuit-breaker-3-pole', '3-pole circuit breaker', 144, 96, 'mcb mccb three phase protection trip', (d) => {
        poles.forEach((ids, i) => { make(d, 48 * (i - 1), ids); cross(d, 48 * (i - 1)); });
        d.dashed([-48 + BLADE, 0, 48 + BLADE, 0]);
    }),
    symbol('iec', 'rcd', 'residual-current-breaker', 'Residual current breaker', 96, 96, 'rcd rccb rcbo gfci earth leakage ground fault', (d) => {
        for (const [x, ids] of [[-24, poles[0]], [24, poles[1]]]) { make(d, x, ids); cross(d, x); }
        d.ellipse(d.x(0), d.y(23), 66, 9, { fill: false, width: 1.4 });
        d.dashed([-42, 0, 24 + BLADE, 0]);
        d.line({ width: 1.2 }, [-33, 23, -42, 23, -42, 0]);
    }),
    symbol('iec', 'disconnect3', 'disconnect-switch-3-pole', '3-pole disconnect switch', 144, 96, 'isolator main switch disconnector load break', (d) => {
        poles.forEach((ids, i) => { make(d, 48 * (i - 1), ids); isolate(d, 48 * (i - 1)); });
        d.dashed([-48 + BLADE, 0, 48 + BLADE, 0]);
    }),
    symbol('iec', 'surge', 'surge-protector', 'Surge protector', 48, 96, 'spd surge arrester lightning overvoltage', (d) => {
        d.bar(-10, -20, 20, 40);
        d.l([0, -48, 0, 2], [0, 20, 0, 48]);
        d.area([-5, 0, 5, 0, 0, 11], SOLID);
        d.port('t1', 0, -48, 'up').port('PE', 0, 48, 'down');
    }),
    symbol('iec', 'contactor', 'contactor', 'Contactor', 192, 96, 'motor starter power relay three pole coil', (d) => {
        coilIec(d, -72);
        poles.forEach((ids, i) => { make(d, 48 * i - 24, ids); half(d, 48 * i - 24); });
        d.dashed([-54, 0, 72 + BLADE, 0]);
    }),
    symbol('iec', 'overload', 'overload-relay', 'Overload relay', 192, 96, 'thermal motor protection bimetal', (d) => {
        d.bar(-90, -19, 128, 38);
        poles.forEach((ids, i) => {
            const x = 48 * i - 72;
            d.l([x, -48, x, -10, x + 11, -10, x + 11, 10, x, 10, x, 48]);
            d.port(ids[0], x, -48, 'up').port(ids[1], x, 48, 'down');
        });
        breakContact(d, 72, ['t95', 't96']);
        d.dashed([38, 0, 77, 0]);
    }),
    symbol('iec', 'relay', 'relay', 'Relay', 144, 96, 'control relay coil changeover interface', (d) => {
        coilIec(d, -48);
        changeover(d, 24);
        d.dashed([-30, 0, 24 - 5.8, 0]);
    }),
    symbol('iec', 'coil', 'relay-coil', 'Relay coil', 48, 96, 'contactor coil operating device', (d) => coilIec(d, 0)),
    symbol('iec', 'timercoil', 'timer-on-delay', 'On-delay timer', 72, 96, 'time relay coil slow operating', (d) => {
        coilIec(d, 0);
        d.bar(-30, -11, 12, 22);
        d.l([-30, -11, -18, 11], [-18, -11, -30, 11]);
    }),
    symbol('iec', 'contactno', 'contact-normally-open', 'Normally open contact', 48, 96, 'make contact no auxiliary', (d) => make(d, 0, ['t13', 't14'])),
    symbol('iec', 'contactnc', 'contact-normally-closed', 'Normally closed contact', 48, 96, 'break contact nc auxiliary', (d) => breakContact(d, 0, ['t21', 't22'])),
    symbol('iec', 'contactco', 'contact-changeover', 'Changeover contact', 72, 96, 'spdt co transfer two-way', (d) => changeover(d, 0), { beside: -4 }),
    symbol('iec', 'buttonno', 'push-button-normally-open', 'Normally open push button', 72, 96, 'start pushbutton momentary', (d) => {
        make(d, 0, ['t13', 't14']); push(d, -32); d.dashed([-32, 0, BLADE, 0]);
    }, { beside: -10 }),
    symbol('iec', 'buttonnc', 'push-button-normally-closed', 'Normally closed push button', 72, 96, 'stop pushbutton momentary', (d) => {
        breakContact(d, 0, ['t21', 't22']); push(d, -32); d.dashed([-32, 0, 5.5, 0]);
    }, { beside: -10 }),
    symbol('iec', 'estop', 'emergency-stop', 'Emergency stop', 72, 96, 'e-stop mushroom safety', (d) => {
        breakContact(d, 0, ['t21', 't22']);
        d.curve('M-28 -10 C-41 -10 -41 10 -28 10 Z', {});
        d.dashed([-28, 0, 5.5, 0]);
    }, { beside: -10 }),
    symbol('iec', 'selector', 'selector-switch', 'Selector switch', 120, 96, 'rotary three position hand off auto', (d) => {
        make(d, -24, ['t13', 't14']); make(d, 24, ['t23', 't24']);
        d.l([-58, -8, -52, -8, -52, 8, -46, 8]);
        d.dashed([-52, 0, 24 + BLADE, 0]);
    }, { beside: -16 }),
    symbol('iec', 'limit', 'limit-switch', 'Limit switch', 48, 96, 'position switch door machine', (d) => {
        make(d, 0, ['t13', 't14']);
        d.area([-3.1, 7, -10.7, -10, -15, 2.5], { width: 1.4 });
    }),
    symbol('iec', 'switch', 'switch', 'Switch', 72, 96, 'single pole manual on off', (d) => {
        make(d, 0, ['t1', 't2']); d.l([-32, -8, -32, 8]); d.dashed([-32, 0, BLADE, 0]);
    }, { beside: -10 }),
    symbol('iec', 'lamp', 'indicator-light', 'Indicator light', 48, 96, 'lamp signal pilot light', (d) => {
        leads(d, 0, 17, 17, ['X1', 'X2']); d.o(0, 0, 34); d.l([-12, -12, 12, 12], [12, -12, -12, 12]);
    }),
    symbol('iec', 'horn', 'horn', 'Horn', 48, 96, 'sounder siren buzzer alarm', (d) => {
        d.bar(-6, -12, 12, 24); d.area([6, -12, 22, -22, 22, 22, 6, 12]); leads(d, 0, 12, 12, ['t1', 't2']);
    }),
    symbol('iec', 'motor3', 'motor-3-phase', '3-phase motor', 120, 96, 'three phase induction drive', (d) => motor3(d, 'M\n3~'), { view: [90, 72] }),
    symbol('iec', 'motor1', 'motor-1-phase', 'Single-phase motor', 72, 96, 'one phase fan pump', (d) => motor1(d, 'M\n1~'), { view: [54, 72] }),
    symbol('iec', 'heater', 'heater', 'Heater', 48, 96, 'heating element resistor', (d) => {
        leads(d, 0, 20, 20, ['t1', 't2']); d.bar(-8, -20, 16, 40); d.l([-8, -10, 8, -10], [-8, 0, 8, 0], [-8, 10, 8, 10]);
    }),
    symbol('iec', 'transformer', 'transformer', 'Transformer', 72, 96, 'single phase control isolating', (d) => windings(d)),
    symbol('iec', 'supply', 'power-supply', 'Power supply', 120, 96, 'rectifier converter dc ac 24v psu', (d) => {
        supply(d);
        d.l([56, -24, -56, 24]);
        d.curve('M-40 -12 C-36 -19 -32 -19 -28 -12 C-24 -5 -20 -5 -16 -12');
        d.l([18, 8, 40, 8], [18, 14, 40, 14]);
    }),
    symbol('iec', 'battery', 'battery', 'Battery', 48, 96, 'accumulator cell backup', (d) => battery(d)),
    symbol('iec', 'earth', 'earth', 'Protective earth', 48, 48, 'ground pe grounding', (d) => {
        d.o(0, 5, 36);
        ground(d, 1);
    }, { plain: true }),
    symbol('iec', 'terminal', 'terminal', 'Terminal', 48, 48, 'connection point clamp', (d) => {
        leads(d, 0, 5, 5, ['t1', 't2'], 24); d.o(0, 0, 10);
    }, { plain: true }),
];

function changeover(d, x) {
    d.l([x, 14, x, 48], [x - 24, -48, x - 24, -14, x - 7, -14], [x + 24, -48, x + 24, -24, x + 9, -24, x + 9, -12], [x, 14, x - 12, -21]);
    d.port('t11', x, 48, 'down').port('t12', x - 24, -48, 'up').port('t14', x + 24, -48, 'up');
}
function motor3(d, text) {
    d.l([-48, -48, -48, 2, -26, 2], [0, -48, 0, -24], [48, -48, 48, 2, 26, 2], [0, 28, 0, 48]);
    d.o(0, 2, 52);
    letters(d, text, 0, 2, 40, 36, 14);
    d.port('U', -48, -48, 'up').port('V', 0, -48, 'up').port('W', 48, -48, 'up').port('PE', 0, 48, 'down');
}
function motor1(d, text) {
    d.l([-24, -48, -24, -8], [24, -48, 24, -8], [0, 28, 0, 48]);
    d.o(0, 2, 52);
    letters(d, text, 0, 2, 40, 36, 14);
    d.port('L', -24, -48, 'up').port('N', 24, -48, 'up').port('PE', 0, 48, 'down');
}
/* Two windings of four turns; the ends of both are 48 apart. */
function windings(d) {
    const turns = (y, s) => 'M-24 ' + y + [-24, -12, 0, 12].map((x) => ' C' + x + ' ' + (y + 9 * s) + ' ' + (x + 12) + ' ' + (y + 9 * s) + ' ' + (x + 12) + ' ' + y).join('');
    d.l([-24, -48, -24, -14], [24, -48, 24, -14], [-24, 14, -24, 48], [24, 14, 24, 48]);
    d.curve(turns(-14, 1));
    d.curve(turns(14, -1));
    d.port('P1', -24, -48, 'up').port('P2', 24, -48, 'up').port('S1', -24, 48, 'down').port('S2', 24, 48, 'down');
}
function supply(d) {
    d.bar(-56, -24, 112, 48);
    d.l([-48, -48, -48, -24], [0, -48, 0, -24], [48, -48, 48, -24], [-24, 24, -24, 48], [24, 24, 24, 48]);
    d.port('L', -48, -48, 'up').port('N', 0, -48, 'up').port('PE', 48, -48, 'up').port('plus', -24, 48, 'down').port('minus', 24, 48, 'down');
}
function battery(d) {
    leads(d, 0, 12, 12, ['plus', 'minus']);
    d.l([-16, -12, 16, -12], [-16, 5, 16, 5]);
    d.line(THICK, [-8, -5, 8, -5], [-8, 12, 8, 12]);
    d.line({ width: 1.2, dash: true }, [0, -5, 0, 5]);
}
function ground(d, y) {
    d.l([0, -24, 0, y], [-13, y, 13, y], [-8, y + 6, 8, y + 6], [-3, y + 12, 3, y + 12]);
    d.port('PE', 0, -24, 'up');
}

/* ANSI: power circuits run from top to bottom, control circuits from left to right, as the rungs of a ladder. */
function arcPole(d, x, ids) {
    leads(d, x, 17, 17, ids);
    d.o(x, -14, 6, { width: 1.4 }); d.o(x, 14, 6, { width: 1.4 });
    d.curve('M' + (x + 5) + ' -18 C' + (x + 17) + ' -9 ' + (x + 17) + ' 9 ' + (x + 5) + ' 18');
}
function bars(d, y, ids, closed, end = 48) {
    across(d, y, 6, 6, ids, end);
    d.l([-6, y - 12, -6, y + 12], [6, y - 12, 6, y + 12]);
    if (closed) { d.l([-12, y + 13, 12, y - 13]); }
}
const coilAnsi = (d, y, text, end = 48) => { across(d, y, 17, 17, ['A1', 'A2'], end); d.o(0, y, 34); letters(d, text, 0, y, 26, 18, 12); };
/* The two fixed contacts of a switch. */
function dots(d, y, ids) {
    across(d, y, 20, 20, ids);
    d.o(-17, y, 6, { width: 1.4 }); d.o(17, y, 6, { width: 1.4 });
}

const ansiShapes = [
    symbol('ansi', 'fuse', 'fuse', 'Fuse', 48, 96, 'fuse link cartridge protection', (d) => {
        leads(d, 0, 21, 21, poles[0]);
        d.o(0, -18, 6, { width: 1.4 }); d.o(0, 18, 6, { width: 1.4 });
        d.curve('M0 -15 C12 -15 12 0 0 0 C-12 0 -12 15 0 15');
    }),
    symbol('ansi', 'breaker', 'circuit-breaker', 'Circuit breaker', 48, 96, 'mccb molded case protection trip', (d) => arcPole(d, 0, poles[0])),
    symbol('ansi', 'breaker3', 'circuit-breaker-3-pole', '3-pole circuit breaker', 144, 96, 'mccb three phase protection trip', (d) => {
        poles.forEach((ids, i) => arcPole(d, 48 * (i - 1), ids));
        d.dashed([-34, 0, 62, 0]);
    }),
    symbol('ansi', 'rcd', 'residual-current-breaker', 'Ground fault breaker', 96, 96, 'gfci gfi rcd earth leakage residual current', (d) => {
        arcPole(d, -24, poles[0]); arcPole(d, 24, poles[1]);
        d.dashed([-42, 0, 38, 0]);
        d.ellipse(d.x(0), d.y(23), 66, 9, { fill: false, width: 1.4 });
        d.line({ width: 1.2 }, [-33, 23, -42, 23, -42, 0]);
        letters(d, 'GF', 9, -10, 18, 12, 10);
    }),
    symbol('ansi', 'disconnect3', 'disconnect-switch-3-pole', '3-pole disconnect switch', 144, 96, 'isolator main switch safety switch', (d) => {
        poles.forEach((ids, i) => {
            const x = 48 * (i - 1);
            leads(d, x, 17, 17, ids);
            d.o(x, -14, 6, { width: 1.4 }); d.o(x, 14, 6, { width: 1.4 });
            d.l([x - 1, 11, x - 14, -15]);
        });
        d.dashed([-55, 0, 41, 0]);
    }),
    symbol('ansi', 'surge', 'surge-protector', 'Surge protector', 48, 96, 'spd tvss surge arrester lightning', (d) => {
        leads(d, 0, 14, 14, ['t1', 'PE']); d.bar(-18, -14, 36, 28); letters(d, 'SPD', 0, 0, 32, 18, 11);
    }, { view: [40, 80] }),
    symbol('ansi', 'contactor', 'contactor', 'Contactor', 192, 96, 'motor starter power relay three pole coil', (d) => {
        leads(d, -72, 17, 17, ['A1', 'A2']); d.o(-72, 0, 34); letters(d, 'M', -72, 0, 26, 18, 13);
        poles.forEach((ids, i) => {
            const x = 48 * i - 24;
            leads(d, x, 6, 6, ids);
            d.l([x - 12, -6, x + 12, -6], [x - 12, 6, x + 12, 6]);
        });
        d.dashed([-55, 0, 72, 0]);
    }),
    symbol('ansi', 'overload', 'overload-relay', 'Overload relay', 192, 96, 'thermal motor protection heater', (d) => {
        poles.forEach((ids, i) => {
            const x = 48 * i - 72;
            leads(d, x, 14, 14, ids);
            d.curve('M' + x + ' -14 C' + (x + 13) + ' -14 ' + (x + 13) + ' -2 ' + (x + 2) + ' -2 M' + x + ' 14 C' + (x - 13) + ' 14 ' + (x - 13) + ' 2 ' + (x - 2) + ' 2');
        });
        leads(d, 72, 6, 6, ['t95', 't96']);
        d.l([60, -6, 84, -6], [60, 6, 84, 6], [59, 12, 85, -12]);
        d.dashed([-72, 0, 72, 0]);
        letters(d, 'OL', 48, -9, 20, 14, 11);
    }),
    symbol('ansi', 'relay', 'relay', 'Relay', 144, 144, 'control relay coil form c', (d) => {
        coilAnsi(d, -48, 'CR', 72);
        d.l([-72, 0, -6, 0], [6, 0, 72, 0], [-36, 0, -36, 48, -6, 48], [6, 48, 72, 48]);
        for (const y of [0, 48]) { d.l([-6, y - 12, -6, y + 12], [6, y - 12, 6, y + 12]); }
        d.l([-12, 13, 12, -13]);
        d.o(-36, 0, 4, SOLID);
        d.port('t11', -72, 0, 'left').port('t12', 72, 0, 'right').port('t14', 72, 48, 'right');
    }, { above: true }),
    symbol('ansi', 'coil', 'relay-coil', 'Relay coil', 96, 48, 'control relay operating coil', (d) => coilAnsi(d, 0, 'CR'), { above: true, view: [60, 30] }),
    symbol('ansi', 'timercoil', 'timer-on-delay', 'On-delay timer', 96, 48, 'time relay coil ton', (d) => coilAnsi(d, 0, 'TR'), { above: true, view: [60, 30] }),
    symbol('ansi', 'contactno', 'contact-normally-open', 'Normally open contact', 96, 48, 'make contact no auxiliary', (d) => bars(d, 0, ['t13', 't14']), { above: true }),
    symbol('ansi', 'contactnc', 'contact-normally-closed', 'Normally closed contact', 96, 48, 'break contact nc auxiliary', (d) => bars(d, 0, ['t21', 't22'], true), { above: true }),
    symbol('ansi', 'contactco', 'contact-changeover', 'Changeover contact', 96, 96, 'form c spdt transfer', (d) => {
        d.l([-48, 0, -26, 0], [-26, -24, -26, 24]);
        for (const y of [-24, 24]) { d.l([-26, y, -6, y], [6, y, 48, y], [-6, y - 12, -6, y + 12], [6, y - 12, 6, y + 12]); }
        d.l([-12, -11, 12, -37]);
        d.port('t11', -48, 0, 'left').port('t12', 48, -24, 'right').port('t14', 48, 24, 'right');
    }, { above: true }),
    symbol('ansi', 'buttonno', 'push-button-normally-open', 'Normally open push button', 96, 48, 'start pushbutton momentary', (d) => {
        dots(d, 0, ['t13', 't14']); d.l([-20, -10, 20, -10], [0, -10, 0, -22], [-8, -22, 8, -22]);
    }, { above: true, lift: 12 }),
    symbol('ansi', 'buttonnc', 'push-button-normally-closed', 'Normally closed push button', 96, 48, 'stop pushbutton momentary', (d) => {
        dots(d, 0, ['t21', 't22']); d.l([-20, 4, 20, 4], [0, 4, 0, -14], [-8, -14, 8, -14]);
    }, { above: true }),
    symbol('ansi', 'estop', 'emergency-stop', 'Emergency stop', 96, 48, 'e-stop mushroom safety', (d) => {
        dots(d, 0, ['t21', 't22']); d.l([-20, 4, 20, 4], [0, 4, 0, -12]);
        d.curve('M-12 -12 C-12 -25 12 -25 12 -12 Z', {});
    }, { above: true, lift: 12 }),
    symbol('ansi', 'selector', 'selector-switch', 'Selector switch', 96, 96, 'rotary three position hand off auto', (d) => {
        dots(d, -24, ['t13', 't14']); dots(d, 24, ['t23', 't24']);
        d.l([-20, -33, 20, -33], [-20, 15, 20, 15], [0, -33, 0, -41], [-7, -47, 7, -35]);
        d.dashed([0, -33, 0, 15]);
    }, { above: true, lift: 12 }),
    symbol('ansi', 'limit', 'limit-switch', 'Limit switch', 96, 48, 'position switch door machine', (d) => {
        dots(d, 0, ['t13', 't14']); d.l([-14, 1, 20, 14]); d.area([-3, 5.2, 9, 9.8, 1, 17], { width: 1.4 });
    }, { above: true }),
    symbol('ansi', 'switch', 'switch', 'Switch', 96, 48, 'single pole toggle on off spst', (d) => {
        dots(d, 0, ['t1', 't2']); d.l([-14, -1, 15, -15]);
    }, { above: true }),
    symbol('ansi', 'lamp', 'indicator-light', 'Indicator light', 96, 48, 'lamp signal pilot light', (d) => {
        across(d, 0, 14, 14, ['X1', 'X2']); d.o(0, 0, 28);
        d.l([-10, -10, -16, -16], [10, -10, 16, -16], [-10, 10, -16, 16], [10, 10, 16, 16]);
    }, { above: true }),
    symbol('ansi', 'horn', 'horn', 'Horn', 96, 48, 'sounder siren alarm', (d) => {
        across(d, 0, 12, 12, ['t1', 't2']); d.bar(-12, -6, 24, 12); d.area([-12, -6, -22, -22, 22, -22, 12, -6]);
    }, { above: true, lift: 12 }),
    symbol('ansi', 'motor3', 'motor-3-phase', '3-phase motor', 120, 96, 'three phase induction drive', (d) => motor3(d, 'MTR'), { view: [80, 64] }),
    symbol('ansi', 'motor1', 'motor-1-phase', 'Single-phase motor', 72, 96, 'one phase fan pump', (d) => motor1(d, 'MTR'), { view: [48, 64] }),
    symbol('ansi', 'heater', 'heater', 'Heater', 96, 48, 'heating element resistor', (d) => {
        d.l([-48, 0, -21, 0, -17.5, -9, -10.5, 9, -3.5, -9, 3.5, 9, 10.5, -9, 17.5, 9, 21, 0, 48, 0]);
        d.port('t1', -48, 0, 'left').port('t2', 48, 0, 'right');
    }, { above: true }),
    symbol('ansi', 'transformer', 'transformer', 'Transformer', 72, 96, 'single phase control isolating', (d) => {
        windings(d); d.line({ width: 1.4 }, [-22, -2, 22, -2], [-22, 2, 22, 2]);
    }),
    symbol('ansi', 'supply', 'power-supply', 'Power supply', 120, 96, 'rectifier converter dc ac 24v', (d) => {
        supply(d); d.l([56, -24, -56, 24]); letters(d, 'AC', -30, -10, 28, 16, 12); letters(d, 'DC', 30, 10, 28, 16, 12);
    }, { view: [80, 64] }),
    symbol('ansi', 'battery', 'battery', 'Battery', 48, 96, 'accumulator cell backup', (d) => battery(d)),
    symbol('ansi', 'earth', 'earth', 'Ground', 48, 48, 'earth grounding gnd', (d) => ground(d, 0), { plain: true }),
    symbol('ansi', 'terminal', 'terminal', 'Terminal', 48, 48, 'terminal block connection point', (d) => {
        leads(d, 0, 5, 5, ['t1', 't2'], 24); d.o(0, 0, 10);
    }, { plain: true }),
];

/* ---- ready-made boxes ---------------------------------------------------------------------------- */

/* The middle of the picture in a box; it is in the middle of the box in the shape picker. */
const icon = (room) => '-w*0.5+min(' + room + ',w*0.5)';
/* Small pictures of our own, in 24 points around the middle. */
class Icon {
    constructor(d, room) { this.d = d; this.middle = icon(room); }
    at(x, y) { return [plus(this.middle, x), String(y)]; }
    l(...lists) { this.d.lines(lists.map((l) => l.flatMap((v, i) => (i % 2 ? [] : [this.at(v, l[i + 1])]))), { width: 1.8 }); return this; }
    area(list, o = {}) { this.d.poly(list.flatMap((v, i) => (i % 2 ? [] : [this.at(v, list[i + 1])])), { width: 1.8, fill: false, ...o }); return this; }
    o(x, y, r, o = {}) { const [cx, cy] = this.at(x, y); this.d.ellipse(cx, cy, String(2 * r), String(2 * r), { width: 1.8, fill: false, ...o }); return this; }
    dot(x, y) { return this.o(x, y, 1.1, { fill: LINE, width: 1 }); }
    arc(x, y, r, a, b) { // degrees, up to 90 between the two
        const [p, q] = [a, b].map((v) => (v * Math.PI) / 180);
        const k = (4 / 3) * Math.tan((q - p) / 4) * r;
        const pts = [[Math.cos(p) * r, Math.sin(p) * r], [Math.cos(p) * r - k * Math.sin(p), Math.sin(p) * r + k * Math.cos(p)],
            [Math.cos(q) * r + k * Math.sin(q), Math.sin(q) * r - k * Math.cos(q)], [Math.cos(q) * r, Math.sin(q) * r]]
            .map(([u, v]) => this.d.pt(...this.at(Number((x + u).toFixed(2)), Number((y + v).toFixed(2)))));
        this.d.add('M ' + pts[0] + ' C ' + pts.slice(1).join(' '), { width: 1.8, fill: false });
        return this;
    }
}

const ICONS = {
    bolt: (i) => i.area([2, -11, -7, 2, -1, 2, -3, 11, 7, -3, 1, -3]),
    reader: (i) => i.area([-6, -10, 6, -10, 6, 10, -6, 10]).l([-2, -5, 2, -5], [-2, 5, 2, 5]),
    button: (i) => i.o(0, 0, 8).l([-11, 0, 11, 0], [0, -11, 0, 11]),
    lock: (i) => i.area([-8, -2, 8, -2, 8, 10, -8, 10]).l([-5, -2, -5, -6]).l([5, -2, 5, -6]).arc(0, -6, 5, 180, 270).arc(0, -6, 5, 270, 360).dot(0, 4),
    door: (i) => i.l([-10, 10, 10, 10], [-6, 10, -6, -10, 6, -10, 6, 10]).dot(2, 1),
    keypad: (i) => { i.area([-8, -10, 8, -10, 8, 10, -8, 10]); for (const y of [-5, 0, 5]) { for (const x of [-4, 0, 4]) { i.dot(x, y); } } },
    strike: (i) => i.area([-7, -10, 1, -10, 1, 10, -7, 10]).l([1, -4, 8, -4, 8, 4, 1, 4]).dot(-3, 0),
    motion: (i) => i.o(-5, 0, 3.5).arc(-5, 0, 8, -45, 45).arc(-5, 0, 13, -45, 45),
    intercom: (i) => i.area([-7, -11, 7, -11, 7, 11, -7, 11]).o(0, -5, 3).l([-3, 2, 3, 2], [-3, 5, 3, 5]).dot(0, 8),
    horn: (i) => i.area([-9, -4, -4, -4, -4, 4, -9, 4]).area([-4, -4, 4, -9, 4, 9, -4, 4]).l([8, -4, 8, 4]),
    screen: (i) => i.area([-11, -8, 11, -8, 11, 5, -11, 5]).l([0, 5, 0, 9], [-5, 9, 5, 9]),
    projector: (i) => i.area([-11, -5, 11, -5, 11, 5, -11, 5]).o(5, 0, 2.6).l([-7, 0, -2, 0], [-7, 5, -7, 8], [7, 5, 7, 8]),
    speaker: (i) => i.area([-7, -11, 7, -11, 7, 11, -7, 11]).o(0, 4, 4).o(0, -6, 1.6),
    microphone: (i) => i.area([-3, -11, 3, -11, 3, 0, -3, 0]).l([-7, -3, -7, 1, -4, 5, 4, 5, 7, 1, 7, -3], [0, 5, 0, 10], [-4, 10, 4, 10]),
    amplifier: (i) => i.area([-11, -7, 11, -7, 11, 7, -11, 7]).o(6, 0, 2.6).l([-8, 2, -8, -2], [-5, 2, -5, -4], [-2, 2, -2, -1]),
    player: (i) => i.area([-11, -8, 11, -8, 11, 8, -11, 8]).area([-3, -4, 5, 0, -3, 4]),
    switcher: (i) => i.l([-11, -7, -5, -7, 3, 0, 11, 0], [-11, 0, -7, 0], [-11, 7, -7, 7], [7, -4, 11, 0, 7, 4]),
    touch: (i) => i.area([-11, -8, 11, -8, 11, 8, -11, 8]).l([-7, -3, -2, -3], [-7, 1, -2, 1]).o(5, 0, 2.6),
    rack: (i) => i.area([-9, -10, 9, -10, 9, 10, -9, 10]).l([-5, -5, 5, -5], [-5, 0, 5, 0], [-5, 5, 1, 5]),
    camera: (i) => i.area([-11, -6, 4, -6, 4, 6, -11, 6]).area([4, -1, 11, -5, 11, 5, 4, 1]),
    router: (i) => i.area([-11, 1, 11, 1, 11, 9, -11, 9]).dot(-6, 5).dot(-2, 5).l([6, 1, 6, -5]).arc(6, -5, 5, 225, 315),
    wireless: (i) => i.dot(0, 7).arc(0, 7, 6, 225, 315).arc(0, 7, 11, 225, 315).arc(0, 7, 16, 225, 315),
    recorder: (i) => i.area([-11, -7, 11, -7, 11, 7, -11, 7]).o(-4, 0, 3).l([3, -2, 7, -2], [3, 2, 7, 2]),
    socket: (i) => i.area([-9, -9, 9, -9, 9, 9, -9, 9]).l([-5, 5, -5, -1, -2, -1, -2, -4, 2, -4, 2, -1, 5, -1, 5, 5, -5, 5]),
};

/*
 * A box with a picture, its name and a line under it, in the look of the boxes that users make
 * (lekhjs `equipment-box.ts`). `ports`: [id, name, kind, side, place along the side from the middle].
 * The names of the connections are written only when there are several on one side (`o.names`).
 */
const BOX = [192, 64];
const DIRS = { left: 'left', right: 'right', top: 'up', bottom: 'down' };
function box(id, type, name, picture, keywords, ports, o = {}) {
    const [W, H] = [o.width || BOX[0], o.height || BOX[1]];
    return [id, name, W, H, { words: keywords, points: true, stroke: LINE }, (d) => {
        d.add(['R', d.pt(d.x(0), d.y(0)), d.num('w'), d.num('max(h,min(34,w*0.85))'), d.num('7'), d.num('7'), d.num('0')].join(' '));
        const named = (side) => (o.names && ports.some((p) => p[3] === side) ? 36 : 0);
        ICONS[picture](new Icon(d, 28 + named('left')));
        const [a, b] = [48 + named('left') - W / 2, W / 2 - 12 - named('right')];
        const at = o.detail ? -8 : 0;
        const slot = (y, h) => [d.x((a + b) / 2), d.y(y), b - a, h];
        words(d, name, slot(at, 20), { fontsize: 14, fontweight: 2, textfill: paint(DARK), ...MIDDLE });
        words(d, o.detail || '', [d.x((a + b) / 2), d.y(at + 18), b - a, 16], { fontsize: 12, textfill: paint(GREY), ...MIDDLE });
        words(d, '', slot(at - 18, 14), { fontsize: 11, textfill: paint(GREY), ...MIDDLE });
        for (const [pid, said, , side, v] of ports) {
            const [x, y] = side === 'left' ? [-W / 2, v] : side === 'right' ? [W / 2, v] : [v, side === 'top' ? -H / 2 : H / 2];
            d.port(pid, x, y, DIRS[side]);
            if (o.names) {
                const where = side === 'left' ? ['-w*0.5+28', d.y(y)] : side === 'right' ? ['w*0.5-28', d.y(y)] : [d.x(x), side === 'top' ? '-h*0.5+15' : 'h*0.5-15'];
                words(d, said, [...where, '34', '14'], { fontsize: 10, textfill: paint(GREY), ...(side === 'left' ? LEFT : side === 'right' ? RIGHT : MIDDLE) });
            }
        }
        d.component = { ...equipment('', name, '', ports.map((p) => [p[0], p[2], p[1]]), ports.map((p) => p[3]), 'box', o.detail), type, ...(o.real ? { real: o.real } : {}) };
    }];
}
/* A thing in the field with one cable. */
const cable = (kind, side = 'left') => [['cable', 'Cable', kind, side, 0]];
const lan = (v = 0, side = 'bottom') => ['lan', 'LAN', 'network', side, v];

const accessShapes = [
    box('supply', 'power-supply', 'Power supply', 'bolt', 'psu 12v dc transformer', [['plus', '12V', 'power', 'right', -24], ['minus', '0V', 'ground', 'right', 24]], { detail: '12 V, 5 A', height: 96, real: { width: 96, height: 90 } }),
    box('reader', 'card-reader', 'Card reader', 'reader', 'badge proximity rfid door entry', cable('data')),
    box('exit', 'exit-button', 'Exit button', 'button', 'request to exit rex door release', cable('other')),
    box('lock', 'magnetic-lock', 'Magnetic lock', 'lock', 'maglock door electromagnetic', cable('other')),
    box('contact', 'door-contact', 'Door contact', 'door', 'reed sensor monitor position', cable('other')),
    box('strike', 'electric-strike', 'Electric strike', 'strike', 'door release lock', cable('other')),
    box('keypad', 'keypad', 'Keypad', 'keypad', 'code pin door entry', cable('data')),
    box('intercom', 'door-station', 'Door station', 'intercom', 'intercom doorbell video entry', [lan(0, 'left')]),
    box('motion', 'motion-detector', 'Motion detector', 'motion', 'pir sensor alarm', cable('other')),
    box('siren', 'siren', 'Siren', 'horn', 'sounder alarm bell', cable('other')),
];

const avShapes = [
    box('screen', 'screen', 'Screen', 'screen', 'display monitor tv television', [['hdmi1', 'HDMI 1', 'input', 'left', -24], ['hdmi2', 'HDMI 2', 'input', 'left', 24], lan()], { names: true, height: 96, width: 240 }),
    box('projector', 'projector', 'Projector', 'projector', 'beamer display', [['hdmi1', 'HDMI 1', 'input', 'left', -24], ['hdmi2', 'HDMI 2', 'input', 'left', 24], lan()], { names: true, height: 96, width: 240 }),
    box('speaker', 'loudspeaker', 'Loudspeaker', 'speaker', 'speaker sound ceiling', cable('input')),
    box('microphone', 'microphone', 'Microphone', 'microphone', 'mic sound', cable('output', 'right')),
    box('amplifier', 'amplifier', 'Amplifier', 'amplifier', 'amp sound power', [['in1', 'IN 1', 'input', 'left', -24], ['in2', 'IN 2', 'input', 'left', 24], ['out1', 'OUT 1', 'output', 'right', -24], ['out2', 'OUT 2', 'output', 'right', 24]], { names: true, height: 96, width: 288 }),
    box('player', 'media-player', 'Media player', 'player', 'signage source streaming', [['hdmi', 'HDMI', 'output', 'right', 0], lan()], { names: true, height: 96, width: 240 }),
    box('switcher', 'video-switcher', 'Video switcher', 'switcher', 'hdmi matrix selector input', [['in1', 'IN 1', 'input', 'left', -72], ['in2', 'IN 2', 'input', 'left', -24], ['in3', 'IN 3', 'input', 'left', 24], ['in4', 'IN 4', 'input', 'left', 72], ['out1', 'OUT 1', 'output', 'right', -24], ['out2', 'OUT 2', 'output', 'right', 24], lan()], { names: true, height: 192, width: 288 }),
    box('touchpanel', 'touch-panel', 'Touch panel', 'touch', 'control room', [lan(0, 'left')]),
];

const networkShapes = [
    box('switch', 'network-switch', 'Network switch', 'rack', 'ethernet lan poe hub', [['p1', 'P1', 'network', 'top', 0], ['p2', 'P2', 'network', 'right', 0]]),
    box('camera', 'camera', 'Camera', 'camera', 'cctv ip security video', [lan(0, 'left')]),
    box('router', 'router', 'Router', 'router', 'gateway internet firewall', [['wan', 'WAN', 'network', 'left', 0], lan(0, 'right')]),
    box('accesspoint', 'access-point', 'Access point', 'wireless', 'wifi wireless', [lan(0, 'left')]),
    box('recorder', 'video-recorder', 'Video recorder', 'recorder', 'nvr dvr cctv storage', [lan(0, 'left')]),
    box('outlet', 'data-outlet', 'Data outlet', 'socket', 'rj45 wall jack socket', [lan(0, 'left')]),
];

/* ---- panel parts at real size --------------------------------------------------------------------- */

/* One module of a DIN rail is 17.5 to 18 mm (DIN 43880): 18, so that what fits in the drawing fits on the rail. */
const ORANGE = '#ffe9d6';
const BLUE = '#dcebff';
const GREEN = '#e6f5e8';
const METAL = '#c9ced6';
const INK = '#333333';

/* The row of terminals along the upper and the lower edge: `count` marks of `size` mm. */
function teeth(d, W, H, count, size = 2.6) {
    const step = (W - 5) / count;
    for (const y of [5, H - 8.4]) {
        for (let i = 0; i < count; i++) { d.rect(2.5 + step * (i + 0.5) - size / 2, y, size, 3.4, { fill: INK, stroke: false }); }
    }
}
/* A part on a rail: its number, its name and the line under it. The name is turned when the part is narrow. */
function part(id, type, name, [W, H], fill, keywords, count) {
    return [id, name, W, H, { kind: type, fill, stroke: INK, words: keywords }, (d) => {
        d.rect(0, 0, W, H, { r: 2.6, width: 1.5 });
        teeth(d, W, H, count);
        const bold = { fontweight: 2, textfill: paint(DARK), ...MIDDLE };
        const narrow = W < 40;
        if (narrow) { words(d, name, [W / 2, H / 2, H - 18, W - 3, '-1.570796'], { fontsize: 9, textfill: paint(DARK), ...MIDDLE }); }
        else { words(d, name, [W / 2, H / 2, W - 4, 40], { fontsize: 11, ...bold }); }
        // There is no room for more than the name on a narrow part: its number stands above it, the line below it.
        words(d, '', narrow ? ['0', 'h*0.5+9', '60', '14'] : [W / 2, H - 15, W - 2, 13], { fontsize: 9, textfill: paint(GREY), ...MIDDLE });
        words(d, '', narrow ? ['0', '-h*0.5-8', W + 4, '13'] : [W / 2, 14.5, W, 13], { fontsize: 9, ...bold });
        panel(d, type, name);
    }];
}
function panel(d, type, name) {
    const t = TYPES[type];
    d.component = { ...equipment(type, name, t ? t.iec : '', [], [], 'panel'), real: { width: d.W, height: d.H } };
}
const of = (type) => TYPES[type].real;
const panelShapes = [
    ['rail', 'DIN rail', 350, 35, { kind: 'din-rail', fill: METAL, stroke: '#777777', words: 'top hat mounting 35 mm ts35' }, (d) => {
        d.rect(0, 0, 350, 35, { width: 1 });
        d.lines([[[0, 7.5], [350, 7.5]], [[0, 27.5], [350, 27.5]]], { width: 0.8, stroke: '#9aa1ab' });
        // Slots of 15 mm, 25 mm apart.
        for (let i = 0; i < 14; i++) { d.rect(5 + 25 * i, 15.5, 15, 4, { fill: '#777777', stroke: false }); }
        d.view = [200, 20];
        partTexts(d);
        panel(d, 'din-rail', 'DIN rail');
    }],
    ['plate', 'Mounting plate', 400, 450, { kind: 'mounting-plate', fill: '#f4f5f7', stroke: '#555555', words: 'back plate enclosure cabinet panel' }, (d) => {
        d.rect(0, 0, 400, 450, { width: 5 });
        d.view = [90, 101];
        partTexts(d);
        panel(d, 'mounting-plate', 'Mounting plate');
    }],
    part('fuses', 'fuse-3-pole', 'Fuses', of('fuse-3-pole'), GREEN, 'fuse holder three pole', 6),
    part('fuse', 'fuse', 'Fuse', of('fuse'), GREEN, 'fuse holder single pole', 2),
    part('breaker', 'circuit-breaker', 'Circuit breaker', of('circuit-breaker'), GREEN, 'mcb single pole', 2),
    part('breaker3', 'circuit-breaker-3-pole', '3-pole circuit breaker', of('circuit-breaker-3-pole'), GREEN, 'mcb three phase', 6),
    part('rcd', 'residual-current-breaker', 'Residual current breaker', of('residual-current-breaker'), GREEN, 'rcd rccb gfci earth leakage ground fault', 4),
    part('disconnect3', 'disconnect-switch-3-pole', '3-pole disconnect switch', of('disconnect-switch-3-pole'), GREEN, 'isolator main switch', 6),
    part('surge', 'surge-protector', 'Surge protector', of('surge-protector'), GREEN, 'spd arrester lightning', 2),
    part('contactor', 'contactor', 'Contactor', of('contactor'), BLUE, 'motor starter power relay', 5),
    part('relay', 'relay', 'Relay', of('relay'), BLUE, 'interface control relay socket', 2),
    part('timer', 'timer-on-delay', 'On-delay timer', of('timer-on-delay'), BLUE, 'time relay', 2),
    ['terminals', 'Terminal strip', 52, 48, { kind: 'terminal-strip', fill: ORANGE, stroke: INK, words: 'terminal block clamps ten' }, (d) => {
        d.rect(0, 0, 52, 48, { width: 1.5 });
        d.lines(Array.from({ length: 9 }, (_, i) => [[5.2 * (i + 1), 0], [5.2 * (i + 1), 48]]), { width: 0.8, stroke: INK });
        for (const y of [5, 39.6]) { for (let i = 0; i < 10; i++) { d.rect(5.2 * i + 1.5, y, 2.2, 3.4, { fill: INK, stroke: false }); } }
        partTexts(d);
        panel(d, 'terminal-strip', 'Terminal strip');
        d.component.letter = 'X';
    }],
    ['duct', 'Cable duct', 400, 40, { kind: 'cable-duct', fill: '#e9edf2', stroke: '#777777', words: 'wiring trunking slotted wireway' }, (d) => {
        d.rect(0, 0, 400, 40, { width: 1.2 });
        d.lines([0, 1].flatMap((s) => Array.from({ length: 39 }, (_, i) => (s ? [[10 * (i + 1), 31], [10 * (i + 1), 40]] : [[10 * (i + 1), 0], [10 * (i + 1), 9]]))), { width: 0.8, stroke: '#9aa1ab' });
        partTexts(d);
        panel(d, 'cable-duct', 'Cable duct');
    }],
];
/* The three texts of a part that shows no name: it can be typed below the part, and its number above. */
function partTexts(d) {
    const style = { textfill: paint(DARK), ...MIDDLE };
    words(d, '', ['0', 'h*0.5+10', 'max(w,80)', '16'], { fontsize: 11, ...style });
    words(d, '', ['0', 'h*0.5+25', 'max(w,80)', '14'], { fontsize: 10, ...style });
    words(d, '', ['0', '-h*0.5-10', 'max(w,80)', '16'], { fontsize: 11, fontweight: 2, ...style });
}

module.exports = {
    Drawing: Component,
    TYPES,
    words, equipment, // for pack 3
    libraries: [
        { file: 'symbols_iec', name: 'Electrical symbols (IEC)', id: 'lekh.iec', keywords: ['electrical', 'electric', 'symbol', 'circuit', 'schematic', 'wiring', 'iec'], shapes: iecShapes },
        { file: 'symbols_ansi', name: 'Electrical symbols (ANSI)', id: 'lekh.ansi', keywords: ['electrical', 'electric', 'symbol', 'circuit', 'schematic', 'wiring', 'ladder', 'ansi', 'nema'], shapes: ansiShapes },
        { file: 'access_control', name: 'Access control', id: 'lekh.access', keywords: ['access control', 'equipment', 'security', 'door', 'wiring'], shapes: accessShapes },
        { file: 'audio_video', name: 'Audio and video', id: 'lekh.av', keywords: ['audio', 'video', 'av', 'equipment', 'meeting room', 'wiring'], shapes: avShapes },
        { file: 'network_equipment', name: 'Network', id: 'lekh.network', keywords: ['network', 'equipment', 'cabling', 'wiring'], shapes: networkShapes },
        { file: 'panel_parts', name: 'Panel parts', id: 'lekh.panel', ratio: 5, keywords: ['panel', 'equipment', 'cabinet', 'din rail', 'electrical'], shapes: panelShapes },
    ],
};
