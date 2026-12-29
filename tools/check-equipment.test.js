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

test('shape pack 1: the files are what the drawings give, and pass', () => {
    for (const f of PACKS.flatMap(filesOf)) {
        assert.equal(fs.readFileSync(path.join(REPO_ROOT, 'stencils', 'v8', f.name), 'utf8'), f.text, f.name);
        assert.deepEqual(checkLibraryFile(JSON.parse(f.text)), [], f.name);
    }
});

test('shape pack 1: every shape has a real size that fits its box, and a way on a line', () => {
    const POINTS_PER_MM = 144 / 25.4;
    const none = [];
    let count = 0;
    for (const f of PACKS.flatMap(filesOf)) {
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
