'use strict';

/*
 * Tests of the rules for real sizes, lines and components in tools/check-templates.js (Work
 * 01MARJF5WER6WFCXFQAKNYRS76 spec 07 §1, AC-Q8), and of the shape packs. The fixtures in
 * tools/fixtures/check-equipment/ are shared by content with the engine's own suite: one file per
 * code, in which every object is one bad case with a `note`; pass.json; and versions/, three
 * folders in which the last one renames a port id.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { checkTemplate, checkLibraryFile, checkDir, checkSymbolPorts } = require('./check-templates');
const { PACKS, filesOf } = require('./build-shape-packs');

const REPO_ROOT = path.resolve(__dirname, '..');
const FIXTURES = path.join(__dirname, 'fixtures', 'check-equipment');
const TOOL = path.join(__dirname, 'check-templates.js');
const objects = (name) => JSON.parse(fs.readFileSync(path.join(FIXTURES, name + '.json'), 'utf8')).library[0].objects;

const CODES = ['real_invalid', 'online_unknown', 'online_without_real', 'equipment_invalid', 'equipment_ports_mismatch'];

test('the fixture folder holds one file per code, pass.json and versions/', () => {
    assert.deepEqual(fs.readdirSync(FIXTURES).sort(), [...CODES, 'symbol_ports_differ', 'pass'].map((c) => c + '.json').concat('versions').sort());
});

for (const code of CODES) {
    for (const { note, template } of objects(code)) {
        test(code + ' refuses: ' + note, () => {
            assert.deepEqual([...new Set(checkTemplate(template).map((f) => f.code))], [code]);
        });
    }
}

test('two symbols of one type need the same port ids', () => {
    const bad = objects('symbol_ports_differ').map((o) => o.template);
    assert.deepEqual(checkSymbolPorts(bad), [{ templateId: 'test.check.symbol_ports_differ', code: 'symbol_ports_differ', detail: 'relay, as test.check.relay.iec' }]);
    assert.deepEqual(bad.flatMap(checkTemplate), []);
});

test('pass.json passes', () => {
    const good = objects('pass').map((o) => o.template);
    assert.deepEqual(good.flatMap(checkTemplate), []);
    assert.deepEqual(checkSymbolPorts(good), []);
});

test('a port id of an earlier folder may not go; a new one may come', () => {
    const at = (v) => path.join(FIXTURES, 'versions', v);
    assert.deepEqual(checkDir(at('v1')).failures, []);
    assert.deepEqual(checkDir(at('v2')).failures, []);
    assert.deepEqual(checkDir(at('v3')).failures.map((f) => [f.templateId, f.code, f.detail]), [['test.check.port_ids_changed', 'port_ids_changed', 'p2 is gone']]);
    const r = spawnSync(process.execPath, [TOOL, at('v3')], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /port_ids_changed \(p2 is gone\)/);
});

test('the shape packs: the files are what the drawings give, and pass', () => {
    for (const f of PACKS.flatMap(filesOf)) {
        assert.equal(fs.readFileSync(path.join(REPO_ROOT, 'stencils', 'v8', f.name), 'utf8'), f.text, f.name);
        assert.deepEqual(checkLibraryFile(JSON.parse(f.text)), [], f.name);
    }
});

test('shape pack 1: every shape has a real size that fits its box, and a way on a line', () => {
    const POINTS_PER_MM = 144 / 25.4;
    const none = [];
    let count = 0;
    for (const f of filesOf(PACKS[0])) {
        for (const { template, params } of JSON.parse(f.text).library[0].objects) {
            count++;
            const real = JSON.parse(template.params.real.value);
            const board = (mm) => (mm * POINTS_PER_MM) / real.scale.ratio;
            assert.ok(Math.abs(board(real.width) - params.width) < 0.01, template.id);
            // The height of a door is not seen from above.
            if (template.online !== 'open') { assert.ok(Math.abs(board(real.height) - params.height) < 0.01, template.id); }
            if (template.online === undefined) { none.push(template.id); }
        }
    }
    assert.equal(count, 66);
    // A line would turn it, and then it would not point north.
    assert.deepEqual(none, ['lekh.site.north']);
});

/*
 * Shape pack 2. What wires on boards store: the shape, its component type and the ids of its connections. Nothing
 * here may ever be changed or taken away; a new id may be added behind the others.
 */
const SYMBOLS = {
    'fuse': ['fuse', 't1 t2'],
    'breaker': ['circuit-breaker', 't1 t2'],
    'breaker3': ['circuit-breaker-3-pole', 't1 t2 t3 t4 t5 t6'],
    'rcd': ['residual-current-breaker', 't1 t2 t3 t4'],
    'disconnect3': ['disconnect-switch-3-pole', 't1 t2 t3 t4 t5 t6'],
    'surge': ['surge-protector', 't1 PE'],
    'contactor': ['contactor', 'A1 A2 t1 t2 t3 t4 t5 t6'],
    'overload': ['overload-relay', 't1 t2 t3 t4 t5 t6 t95 t96'],
    'relay': ['relay', 'A1 A2 t11 t12 t14'],
    'coil': ['relay-coil', 'A1 A2'],
    'timercoil': ['timer-on-delay', 'A1 A2'],
    'contactno': ['contact-normally-open', 't13 t14'],
    'contactnc': ['contact-normally-closed', 't21 t22'],
    'contactco': ['contact-changeover', 't11 t12 t14'],
    'buttonno': ['push-button-normally-open', 't13 t14'],
    'buttonnc': ['push-button-normally-closed', 't21 t22'],
    'estop': ['emergency-stop', 't21 t22'],
    'selector': ['selector-switch', 't13 t14 t23 t24'],
    'limit': ['limit-switch', 't13 t14'],
    'switch': ['switch', 't1 t2'],
    'lamp': ['indicator-light', 'X1 X2'],
    'horn': ['horn', 't1 t2'],
    'motor3': ['motor-3-phase', 'U V W PE'],
    'motor1': ['motor-1-phase', 'L N PE'],
    'heater': ['heater', 't1 t2'],
    'transformer': ['transformer', 'P1 P2 S1 S2'],
    'supply': ['power-supply', 'L N PE plus minus'],
    'battery': ['battery', 'plus minus'],
    'earth': ['earth', 'PE'],
    'terminal': ['terminal', 't1 t2'],
};
const BOXES = {
    'lekh.access.supply': ['power-supply', 'plus minus'],
    'lekh.access.reader': ['card-reader', 'cable'],
    'lekh.access.exit': ['exit-button', 'cable'],
    'lekh.access.lock': ['magnetic-lock', 'cable'],
    'lekh.access.contact': ['door-contact', 'cable'],
    'lekh.access.strike': ['electric-strike', 'cable'],
    'lekh.access.keypad': ['keypad', 'cable'],
    'lekh.access.intercom': ['door-station', 'lan'],
    'lekh.access.motion': ['motion-detector', 'cable'],
    'lekh.access.siren': ['siren', 'cable'],
    'lekh.av.screen': ['screen', 'hdmi1 hdmi2 lan'],
    'lekh.av.projector': ['projector', 'hdmi1 hdmi2 lan'],
    'lekh.av.speaker': ['loudspeaker', 'cable'],
    'lekh.av.microphone': ['microphone', 'cable'],
    'lekh.av.amplifier': ['amplifier', 'in1 in2 out1 out2'],
    'lekh.av.player': ['media-player', 'hdmi lan'],
    'lekh.av.switcher': ['video-switcher', 'in1 in2 in3 in4 out1 out2 lan'],
    'lekh.av.touchpanel': ['touch-panel', 'lan'],
    'lekh.network.switch': ['network-switch', 'p1 p2'],
    'lekh.network.camera': ['camera', 'lan'],
    'lekh.network.router': ['router', 'wan lan'],
    'lekh.network.accesspoint': ['access-point', 'lan'],
    'lekh.network.recorder': ['video-recorder', 'lan'],
    'lekh.network.outlet': ['data-outlet', 'lan'],
};

const pack2 = () => filesOf(PACKS[1]).flatMap((f) => JSON.parse(f.text).library[0].objects).map(({ template, params }) => ({
    template, params, value: JSON.parse(template.params.equipment.value), ids: (template.ports || []).map((p) => p.id),
}));

test('shape pack 2: the ids of the connections are the ones of this list, the same in IEC and ANSI', () => {
    const want = { ...BOXES };
    for (const [name, said] of Object.entries(SYMBOLS)) { want['lekh.iec.' + name] = said; want['lekh.ansi.' + name] = said; }
    const has = pack2().filter((s) => s.value.picture !== 'panel').map((s) => [s.template.id, [s.value.type, s.ids.join(' ')]]);
    assert.deepEqual(Object.fromEntries(has), want);
    assert.equal(pack2().length, 98);
});

test('shape pack 2: connections stand on the grid, on the side and in the order that the value says', () => {
    const DIRS = { left: 'left', right: 'right', top: 'up', bottom: 'down' };
    for (const { template: t, params, value, ids } of pack2()) {
        assert.deepEqual(Object.keys(value.ports), ids, t.id);
        assert.ok(ids.every((id) => !/^\d+$/.test(id)), t.id); // they would not keep their order
        const at = (i) => Function('w', 'h', 'return ' + t.data[i])(params.width, params.height);
        for (const p of t.ports || []) {
            const { side } = value.ports[p.id];
            assert.equal(DIRS[side], p.dir, t.id + ' ' + p.id);
            const [x, y] = [at(p.x), at(p.y)];
            const along = side === 'left' || side === 'right' ? y : x;
            assert.ok(Math.abs(along / 24 - Math.round(along / 24)) < 1e-3, t.id + ' ' + p.id + ' at ' + along);
            const edge = side === 'left' ? x + params.width / 2 : side === 'right' ? x - params.width / 2 : side === 'top' ? y + params.height / 2 : y - params.height / 2;
            assert.ok(Math.abs(edge) < 1e-3, t.id + ' ' + p.id + ' is not on its edge');
        }
    }
});

test('shape pack 2: a panel part has its real size in both values, no connections, and the type and name of its symbol', () => {
    const MODULE = 18;
    const symbols = pack2().filter((s) => s.template.id.startsWith('lekh.iec.'));
    for (const { template: t, value, ids } of pack2()) {
        if (value.picture !== 'panel') { assert.equal(t.params.real, undefined, t.id); continue; }
        const real = JSON.parse(t.params.real.value);
        assert.deepEqual(ids, [], t.id);
        assert.deepEqual(value.real, { width: real.width, height: real.height }, t.id);
        assert.equal(real.kind, value.type, t.id);
        assert.equal(real.scale.ratio, 5, t.id);
        const s = symbols.find((x) => x.value.type === value.type);
        if (s) { assert.deepEqual([value.name, value.letter, value.real], [s.value.name, s.value.letter, s.value.real], t.id); }
    }
    const width = (id) => pack2().find((s) => s.template.id === 'lekh.panel.' + id).value.real;
    assert.equal(width('rail').height, 35);
    assert.deepEqual(['breaker', 'rcd', 'breaker3', 'fuses'].map((id) => width(id).width / MODULE), [1, 2, 3, 3]);
});

/*
 * Shape pack 3. Boards store these ids, kinds and component types, and the lists count by them: nothing here may
 * ever be changed or taken away.
 */
const FITTINGS = {
    'lekh.ductfitting': {
        elbow: 'elbow', elbow45: '45° elbow', tee: 'tee', ybranch: 'Y branch', cross: 'cross', reducer: 'reducer',
        squareround: 'square to round', flexible: 'flexible duct', connector: 'flexible connector', silencer: 'silencer',
        firedamper: 'fire damper', nonreturn: 'non-return damper', coil: 'heating coil', accessdoor: 'access door', cap: 'cap',
        grille: 'grille', diffuser: 'diffuser', louvre: 'louvre',
    },
    'lekh.pipefitting': {
        elbow: 'elbow', elbow45: '45° elbow', tee: 'tee', ybranch: 'Y branch', cross: 'cross', reducer: 'reducer',
        coupling: 'coupling', union: 'union', flange: 'flange joint', cap: 'cap', gatevalve: 'gate valve',
        globevalve: 'globe valve', ballvalve: 'ball valve', butterflyvalve: 'butterfly valve', checkvalve: 'check valve',
        reliefvalve: 'relief valve', reducingvalve: 'pressure reducing valve', strainer: 'strainer', pump: 'pump',
        meter: 'meter', gauge: 'pressure gauge', trap: 'trap', floordrain: 'floor drain', cleanout: 'cleanout', tap: 'tap',
    },
};
/* Kind, width and height in mm, and `pack` for those that grow along a line. */
const PLANTS = {
    tree: ['tree', 5000, 5000], treesmall: ['small tree', 2500, 2500], conifer: ['conifer', 3500, 3500], palm: ['palm', 4000, 4000],
    treeremove: ['tree to remove', 5000, 5000], shrub: ['shrub', 1200, 1200], shrubevergreen: ['evergreen shrub', 1200, 1200],
    hedge: ['hedge', 3000, 600, 'pack'], grass: ['ornamental grass', 800, 800], flowers: ['flowers', 600, 600],
    succulent: ['succulent', 500, 500], groundcover: ['ground cover', 1500, 1500], climber: ['climber', 1800, 300, 'pack'],
    potted: ['potted plant', 500, 500], planter: ['planter box', 1200, 400, 'pack'], flowerbed: ['flower bed', 3000, 1000, 'pack'],
    vegetables: ['vegetable bed', 2400, 1200, 'pack'],
};
/* Component type, letter in IEC, letter in ANSI. */
const PLAN = {
    socket: ['socket', 'X', 'REC'], socketdouble: ['socket-double', 'X', 'REC'], socketrcd: ['socket-residual-current', 'X', 'REC'],
    socketoutdoor: ['socket-outdoor', 'X', 'REC'], data: ['data-outlet', 'X', 'J'], tv: ['tv-outlet', 'X', 'J'],
    light: ['light', 'E', 'LT'], lightwall: ['light-wall', 'E', 'LT'], lightrecessed: ['light-recessed', 'E', 'LT'],
    lighttube: ['light-tube', 'E', 'LT'], lightemergency: ['light-emergency', 'E', 'LT'], switch: ['switch', 'S', 'SW'],
    switchtwopole: ['switch-two-pole', 'S', 'SW'], switchtwoway: ['switch-two-way', 'S', 'SW'],
    switchintermediate: ['switch-intermediate', 'S', 'SW'], dimmer: ['dimmer', 'S', 'SW'], switchpull: ['switch-pull-cord', 'S', 'SW'],
};
const pack3 = (lib) => filesOf(PACKS[2]).flatMap((f) => JSON.parse(f.text).library).filter((l) => l.id === lib)
    .flatMap((l) => l.objects).map((o) => ({ ...o, short: o.template.id.slice(lib.length + 1) }));

test('shape pack 3: every fitting has its kind, its real size, and goes in a line; its first text is its kind', () => {
    for (const [lib, want] of Object.entries(FITTINGS)) {
        const has = pack3(lib).map(({ template: t, short }) => {
            const real = JSON.parse(t.params.real.value);
            assert.equal(t.online, 'inline', t.id);
            assert.ok(real.width > 0 && real.height > 0, t.id);
            // The line writes the kind beside the fitting, and hides the same text of the shape.
            assert.equal(t.texts[0].text, real.kind.charAt(0).toUpperCase() + real.kind.slice(1), t.id);
            assert.equal(t.texts[0].external, 'bottom', t.id);
            return [short, real.kind];
        });
        assert.deepEqual(Object.fromEntries(has), want);
    }
});

test('shape pack 3: a fitting that has an upper side or one branch can be mirrored', () => {
    const has = Object.keys(FITTINGS).flatMap(pack3).filter((o) => o.template.params.mirror);
    assert.deepEqual([...new Set(has.map((o) => JSON.parse(o.template.params.real.value).kind))], ['elbow', '45° elbow', 'tee', 'Y branch', 'louvre',
        'gate valve', 'globe valve', 'ball valve', 'relief valve', 'pressure reducing valve', 'strainer', 'pressure gauge', 'trap', 'floor drain', 'tap']);
    for (const { template: t } of has) { assert.equal(t.params.mirror.value, 0, t.id); }
});

/* Width and height of what a template draws, in the units of its box. */
function drawnSize(t, { width, height }) {
    const at = (i) => Function('w', 'h', 'mirror', 'return ' + t.data[i])(width, height, 0);
    const [xs, ys] = [[], []];
    const hit = ([x, y]) => { xs.push(x); ys.push(y); };
    const mix = (q, u) => (q.length === 1 ? q[0] : mix(q.slice(1).map((v, j) => [0, 1].map((n) => q[j][n] * (1 - u) + v[n] * u)), u));
    for (const { path: p } of t.draw) {
        const k = p.split(' ');
        let i = 0;
        let pen = [0, 0];
        const point = () => { i += 2; return [at(k[i - 2]), at(k[i - 1])]; };
        while (i < k.length) {
            const op = k[i++];
            if (op === 'Z') { continue; }
            if (op === 'R' || op === 'E') {
                const [x, y] = point();
                const [w, h] = [at(k[i]) / 2, at(k[i + 1]) / 2];
                hit([x - w, y - h]); hit([x + w, y + h]);
                break;
            }
            const q = [pen, ...Array.from({ length: { M: 1, L: 1, Q: 2, C: 3 }[op] }, point)];
            if (op === 'M' || op === 'L') { hit(q[1]); }
            else { for (let n = 0; n <= 50; n++) { hit(mix(q, n / 50)); } }
            pen = q[q.length - 1];
        }
    }
    return [xs, ys].map((v) => Math.max(...v) - Math.min(...v));
}

test('shape pack 3: the real size of a fitting is that of what is drawn, not of its box', () => {
    for (const { template: t, params } of Object.keys(FITTINGS).flatMap(pack3)) {
        const real = JSON.parse(t.params.real.value);
        const mm = real.width / params.width;
        const [w, h] = drawnSize(t, params).map((v) => v * mm);
        assert.ok(Math.abs(w - real.width) <= 1 && Math.abs(h - real.height) <= 1, t.id + ' is drawn ' + w + ' x ' + h);
    }
});

test('shape pack 3: every plant has its kind and its real size', () => {
    const has = pack3('lekh.plant').map(({ template: t, short }) => {
        const real = JSON.parse(t.params.real.value);
        return [short, [real.kind, real.width, real.height, ...(t.online ? [t.online] : [])]];
    });
    assert.deepEqual(Object.fromEntries(has), PLANTS);
});

test('shape pack 3: plan symbols have the same types in IEC and ANSI, no connections and no real size', () => {
    ['lekh.planiec', 'lekh.planansi'].forEach((lib, i) => {
        const has = pack3(lib).map(({ template: t, short }) => {
            const value = JSON.parse(t.params.equipment.value);
            assert.equal(value.picture, 'plan', t.id);
            assert.equal(value.name, t.name, t.id);
            assert.deepEqual(value.ports, {}, t.id);
            assert.equal(t.ports, undefined, t.id);
            assert.equal(t.params.real, undefined, t.id);
            assert.equal(t.online, undefined, t.id);
            return [short, [value.type, value.letter]];
        });
        assert.deepEqual(Object.fromEntries(has), Object.fromEntries(Object.entries(PLAN).map(([k, v]) => [k, [v[0], v[1 + i]]])));
    });
    assert.equal(filesOf(PACKS[2]).flatMap((f) => JSON.parse(f.text).library[0].objects).length, 94);
});
