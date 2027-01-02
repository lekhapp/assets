#!/usr/bin/env node
'use strict';

/*
 * build-shape-packs.js — write the library files of the shape packs (Work 01MARJF5WER6WFCXFQAKNYRS76)
 * from their drawings in tools/shape-packs/ into the stencil folder that is being edited.
 *
 *   node tools/build-shape-packs.js [--out stencils/v8] [--check]
 *
 * `--check` writes nothing and fails when a file is not what the drawings give. Run
 * generate-stencil-index.js afterwards: it takes the search words of these files from
 * tools/stencil-keywords.json, which this tool prints them for (`--keywords`).
 */

const fs = require('fs');
const path = require('path');
const { Drawing, INK, POINTS_PER_MM, paint, round } = require('./shape-packs/drawing');

const REPO_ROOT = path.resolve(__dirname, '..');
const PACKS = [require('./shape-packs/pack-1'), require('./shape-packs/pack-2'), require('./shape-packs/pack-3')];
const GROUP = 'Trades';

/* The hidden value `real` (spec 02 §4): the size of the thing, in millimetres. */
function realOf(W, H, ratio, o) {
    return {
        version: 1,
        width: W,
        height: o.height || H,
        length: o.length || 0,
        kind: o.kind,
        label: '',
        number: '',
        material: '',
        measured: { width: ['', '', ''], height: ['', '', ''], diagonal: ['', ''] },
        drawing: '',
        scale: { units: 'mm', ratio, mmperpoint: 0, estimated: false },
    };
}

const hidden = (value) => ({ value: JSON.stringify(value), order: 999, editor: { type: 255 } });

/*
 * `pack.Drawing`: the kind of drawing its shapes are described in. A shape with `o.points` is described in
 * points and has no real size; `d.component` is its hidden value `equipment` and `d.ports` its connections.
 */
function objectOf(pack, lib, [id, name, W, H, o, draw]) {
    const d = new (pack.Drawing || Drawing)(W, H);
    draw(d);
    // The engine moves only the points of a `bound` that something drawn uses.
    const drawn = new Set(d.draw.flatMap((e) => (typeof e === 'string' ? e : e.path).match(/\d+/g)));
    for (const i of (d.bound || '').match(/\d+/g) || []) {
        if (!drawn.has(i)) { throw new Error(lib.id + '.' + id + ': bound uses a point that is not drawn: ' + i); }
    }
    const size = (mm) => (o.points ? mm : round((mm * POINTS_PER_MM) / lib.ratio, 2));
    // What the picker shows as the first text.
    const sample = d.sample;
    const template = {
        id: lib.id + '.' + id,
        name,
        data: d.data,
        draw: d.draw,
        ...(d.noFill.length > 0 ? { no_fill: d.noFill.join(' ') } : {}),
        ...(d.bound ? { bound: d.bound, primitive_for_distance: true, primitive_for_inside: true, primitive_for_intersection: true } : {}),
        ...(d.texts.length > 0 ? { texts: d.texts } : {}),
        ...(d.ports && d.ports.length > 0 ? { ports: d.ports, connect: 'ports' } : {}),
        style: { fillpaint: paint(o.fill || '#ffffff'), strokepaint: paint(o.stroke || INK), strokewidth: 1.5 },
        default: { width: size(W), height: size(H) },
        ...(d.view || sample ? { libraryview: { ...(d.view ? { scale: true, width: d.view[0], height: d.view[1] } : {}), ...(sample ? { text: sample } : {}) } } : {}),
        ...(o.online ? { online: o.online } : {}),
        params: {
            ...d.params,
            ...(d.component ? { equipment: hidden(d.component) } : {}),
            ...(o.points ? {} : { real: hidden(realOf(W, H, lib.ratio, o)) }),
        },
        aliases: o.words,
    };
    return { template, params: { width: size(W), height: size(H) } };
}

function filesOf(pack) {
    return pack.libraries.map((lib) => ({
        name: lib.file + '.json',
        text: JSON.stringify({
            library: [{ name: lib.name, id: lib.id, category: lib.name, group: GROUP, objects: lib.shapes.map((s) => objectOf(pack, lib, s)) }],
        }, null, 1) + '\n',
    }));
}

function main(argv) {
    let out = path.join(REPO_ROOT, 'stencils', 'v8');
    let check = false;
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--out' && argv[i + 1]) { out = path.resolve(argv[++i]); }
        else if (argv[i] === '--check') { check = true; }
        else if (argv[i] === '--keywords') {
            const words = {};
            for (const p of PACKS) { for (const l of p.libraries) { words[l.id] = l.keywords; } }
            for (const p of PACKS) { for (const l of p.libraries) { for (const s of l.shapes) { words[l.id + '.' + s[0]] = s[4].words.split(' ').filter((w) => !['up', 'and', 'over', 'two', 'without'].includes(w)); } } }
            process.stdout.write(JSON.stringify(words, null, 1) + '\n');
            return 0;
        } else {
            process.stderr.write('build-shape-packs: unknown argument: ' + argv[i] + '\n');
            return 1;
        }
    }
    const files = PACKS.flatMap(filesOf);
    const stale = files.filter((f) => {
        const p = path.join(out, f.name);
        return !fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== f.text;
    });
    if (check && stale.length > 0) {
        process.stderr.write('build-shape-packs: FAILED, out of date: ' + stale.map((f) => f.name).join(', ') + '\n');
        return 1;
    }
    if (!check) { for (const f of files) { fs.writeFileSync(path.join(out, f.name), f.text); } }
    process.stdout.write('build-shape-packs: ' + files.length + ' files ' + (check ? 'are up to date' : 'written') + ' in ' + path.relative(REPO_ROOT, out) + '\n');
    return 0;
}

module.exports = { PACKS, filesOf };

if (require.main === module) { process.exitCode = main(process.argv.slice(2)); }
