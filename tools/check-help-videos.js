#!/usr/bin/env node
'use strict';

/*
 * check-help-videos.js — check the widget help video folders before a push.
 *
 * For every help/videos/vN/ folder (or the folders named on the command line):
 *   - index.json parses, its version is N, and every file it lists exists with
 *     the stated size and sha256; no other file is in the folder;
 *   - file names match ^[a-z0-9_]+\.(mp4|json)$;
 *   - every mp4 is H.264 High, yuv420p, at the stated width x height, has no
 *     audio stream, and its moov atom comes before mdat (fast start);
 *   - every captions file parses as {name, title, captions: [{start, end, msg}]}
 *     with start < end, entries in order, and the last end not after duration.
 * Then, against a git ref (default origin/main, i.e. the last push), no file
 * of a help/videos/vN folder that already exists on that ref is changed or
 * deleted: a released folder is frozen and a change makes the next vN.
 *
 * Needs ffprobe on PATH for the codec checks (--no-ffprobe skips them).
 *
 * Usage: node tools/check-help-videos.js [--ref <git ref>] [--no-ffprobe] [help/videos/vN ...]
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const VIDEOS_DIR = path.join(REPO_ROOT, 'help', 'videos');
const NAME_RE = /^[a-z0-9_]+\.(mp4|json)$/;

function parseArgs(argv) {
    const opts = { ref: 'origin/main', ffprobe: true, dirs: [] };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--ref') opts.ref = argv[++i];
        else if (a === '--no-ffprobe') opts.ffprobe = false;
        else opts.dirs.push(path.resolve(REPO_ROOT, a));
    }
    if (!opts.dirs.length && fs.existsSync(VIDEOS_DIR)) {
        for (const e of fs.readdirSync(VIDEOS_DIR, { withFileTypes: true })) {
            if (e.isDirectory() && /^v\d+$/.test(e.name)) opts.dirs.push(path.join(VIDEOS_DIR, e.name));
        }
    }
    return opts;
}

function sha256(buf) {
    return crypto.createHash('sha256').update(buf).digest('hex');
}

/** Top-level MP4 atom types in file order. */
function topAtoms(buf) {
    const out = [];
    let off = 0;
    while (off + 8 <= buf.length) {
        let size = buf.readUInt32BE(off);
        const type = buf.toString('latin1', off + 4, off + 8);
        if (size === 1) {
            if (off + 16 > buf.length) break;
            size = Number(buf.readBigUInt64BE(off + 8));
        } else if (size === 0) {
            size = buf.length - off;
        }
        if (size < 8) break;
        out.push(type);
        off += size;
    }
    return out;
}

function probe(file) {
    const json = execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', file], {
        encoding: 'utf8',
    });
    return JSON.parse(json).streams || [];
}

function checkFolder(dir, opts, errors) {
    const rel = path.relative(REPO_ROOT, dir);
    const err = (m) => errors.push(`${rel}: ${m}`);
    const indexPath = path.join(dir, 'index.json');
    let index;
    try {
        index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
    } catch (e) {
        err(`index.json: ${e.message}`);
        return 0;
    }
    const n = Number(path.basename(dir).slice(1));
    if (index.version !== n) err(`index.json version ${index.version}, folder is v${n}`);
    if (!Array.isArray(index.videos) || !index.videos.length) {
        err('index.json has no videos');
        return 0;
    }
    const listed = new Set(['index.json']);
    const names = new Set();
    for (const v of index.videos) {
        const tag = v && v.name ? v.name : '(unnamed)';
        if (!v || typeof v.name !== 'string' || !/^[a-z0-9_]+$/.test(v.name)) err(`${tag}: bad name`);
        if (names.has(v.name)) err(`${tag}: listed twice`);
        names.add(v.name);
        if (!(v.duration > 0)) err(`${tag}: bad duration`);
        for (const kind of ['mp4', 'captions']) {
            const f = v[kind];
            if (!f || typeof f.file !== 'string') {
                err(`${tag}: no ${kind} entry`);
                continue;
            }
            listed.add(f.file);
            if (!NAME_RE.test(f.file)) err(`${tag}: file name ${f.file} does not match ${NAME_RE}`);
            const p = path.join(dir, f.file);
            if (!fs.existsSync(p)) {
                err(`${tag}: ${f.file} missing`);
                continue;
            }
            const buf = fs.readFileSync(p);
            if (buf.length !== f.size) err(`${tag}: ${f.file} size ${buf.length}, index says ${f.size}`);
            if (sha256(buf) !== f.sha256) err(`${tag}: ${f.file} sha256 does not match the index`);
            if (kind === 'mp4') {
                const atoms = topAtoms(buf);
                const moov = atoms.indexOf('moov');
                const mdat = atoms.indexOf('mdat');
                if (moov < 0 || mdat < 0 || moov > mdat) err(`${tag}: ${f.file} moov is not before mdat (no fast start)`);
                if (opts.ffprobe) {
                    const streams = probe(p);
                    const video = streams.filter((s) => s.codec_type === 'video');
                    if (streams.some((s) => s.codec_type === 'audio')) err(`${tag}: ${f.file} has an audio stream`);
                    if (video.length !== 1) err(`${tag}: ${f.file} has ${video.length} video streams`);
                    const s = video[0] || {};
                    if (s.codec_name !== 'h264' || s.profile !== 'High') err(`${tag}: ${f.file} is ${s.codec_name} ${s.profile}, want h264 High`);
                    if (s.pix_fmt !== 'yuv420p') err(`${tag}: ${f.file} pix_fmt ${s.pix_fmt}`);
                    if (s.width !== v.width || s.height !== v.height) err(`${tag}: ${f.file} is ${s.width}x${s.height}, index says ${v.width}x${v.height}`);
                }
            } else {
                let c;
                try {
                    c = JSON.parse(buf.toString('utf8'));
                } catch (e) {
                    err(`${tag}: ${f.file}: ${e.message}`);
                    continue;
                }
                if (c.name !== v.name) err(`${tag}: ${f.file} name ${c.name}`);
                if (typeof c.title !== 'string' || !c.title) err(`${tag}: ${f.file} has no title`);
                if (!Array.isArray(c.captions) || !c.captions.length) {
                    err(`${tag}: ${f.file} has no captions`);
                    continue;
                }
                let prevEnd = -Infinity;
                c.captions.forEach((cap, i) => {
                    if (typeof cap.msg !== 'string' || !cap.msg) err(`${tag}: caption ${i} has no msg`);
                    if (!(typeof cap.start === 'number' && typeof cap.end === 'number' && cap.start < cap.end))
                        err(`${tag}: caption ${i} start ${cap.start} is not before end ${cap.end}`);
                    if (cap.start < prevEnd) err(`${tag}: caption ${i} starts before caption ${i - 1} ends`);
                    prevEnd = cap.end;
                });
                if (prevEnd > v.duration) err(`${tag}: last caption ends at ${prevEnd}, after the duration ${v.duration}`);
            }
        }
    }
    for (const f of fs.readdirSync(dir)) {
        if (!listed.has(f)) err(`${f} is not listed in index.json`);
    }
    return index.videos.length;
}

/** Files of help/videos/vN folders that exist on `ref` and differ in the working tree. */
function checkFrozen(ref, errors) {
    let tree;
    try {
        execFileSync('git', ['-C', REPO_ROOT, 'rev-parse', '--verify', '--quiet', ref + '^{commit}'], { stdio: 'ignore' });
    } catch {
        errors.push(`git ref ${ref} not found; fetch it or pass --ref`);
        return;
    }
    tree = execFileSync('git', ['-C', REPO_ROOT, 'ls-tree', '-r', '--name-only', ref, '--', 'help/videos'], {
        encoding: 'utf8',
    });
    const frozen = new Set();
    for (const f of tree.split('\n')) {
        const m = /^help\/videos\/(v\d+)\//.exec(f);
        if (m) frozen.add(m[1]);
    }
    if (!frozen.size) return;
    const paths = [...frozen].map((v) => `help/videos/${v}`);
    const diff = execFileSync('git', ['-C', REPO_ROOT, 'diff', '--name-status', ref, '--', ...paths], {
        encoding: 'utf8',
    }).trim();
    if (diff) {
        for (const line of diff.split('\n')) errors.push(`frozen folder changed since ${ref}: ${line}`);
    }
}

function main() {
    const opts = parseArgs(process.argv.slice(2));
    const errors = [];
    let videos = 0;
    for (const dir of opts.dirs) videos += checkFolder(dir, opts, errors);
    checkFrozen(opts.ref, errors);
    if (errors.length) {
        for (const e of errors) console.error(e);
        console.error(`check-help-videos: ${errors.length} problem(s)`);
        process.exit(1);
    }
    console.log(`check-help-videos: ${opts.dirs.length} folder(s), ${videos} video(s) OK; no frozen folder changed since ${opts.ref}`);
}

if (require.main === module) main();

module.exports = { topAtoms };
