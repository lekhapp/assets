'use strict';

/*
 * How a shape of the shape packs is drawn (tools/build-shape-packs.js). A shape is described in real
 * millimetres from the top left corner of its box, `W` wide and `H` high; this file turns that into a
 * stencil template: `data` expressions of `w` and `h`, `draw` paths of indices into them, and styles.
 * Every drawing is Lekh's own.
 */

const INK = '#1c1c1e';
const DETAIL = '#8e97a3';
const POINTS_PER_MM = 144 / 25.4; // at 1:1

const argb = (hex) => (0xff000000 | parseInt(hex.slice(1), 16)) | 0;
const paint = (hex) => ({ type: 2, color: argb(hex) });
const round = (n, digits = 5) => Number(n.toFixed(digits)) + 0;
/* Curves of a quarter circle. */
const K = 0.55228;

class Drawing {
    constructor(W, H) {
        this.W = W;
        this.H = H;
        this.data = [];
        this.known = new Map();
        this.draw = [];
        this.noFill = [];
        this.texts = [];
        this.params = {};
        this.sample = ''; // what the picker shows in place of the first text
        this.view = null; // the size in which the picker draws the shape, when not its own
        this.bound = '';
        this.wall = '';
    }

    /*
     * The two indices of a point. The engine turns and moves the two values of a point together, in
     * place, so a point never shares an index with another point or with a size.
     */
    pt(x, y) {
        const e = [typeof x === 'string' ? x : Drawing.part('w', x / this.W - 0.5), typeof y === 'string' ? y : Drawing.part('h', y / this.H - 0.5)];
        const key = e.join(' ');
        if (!this.known.has(key)) { this.known.set(key, (this.data.push(...e) - 2) + ' ' + (this.data.length - 1)); }
        return this.known.get(key);
    }
    /* The index of a size, an angle or another number that is no place. */
    num(expr) {
        const key = '#' + expr;
        if (!this.known.has(key)) { this.known.set(key, this.data.push(String(expr)) - 1); }
        return this.known.get(key);
    }

    static part(name, f) {
        const r = round(f);
        if (r === 0) { return '0'; }
        return r < 0 ? '-' + name + '*' + -r : name + '*' + r;
    }
    /* A size in the box, in millimetres, or an expression as it is. */
    wide(v) { return this.num(typeof v === 'string' ? v : Drawing.part('w', v / this.W)); }
    high(v) { return this.num(typeof v === 'string' ? v : Drawing.part('h', v / this.H)); }

    /*
     * Adds a path. `o.fill` is a colour, false for none, or left out: the fill of the shape, which the
     * user can change. `o.stroke` in the same way, `o.width` in points, `o.dash` true for a dashed line.
     */
    add(path, o = {}) {
        const style = {};
        if (typeof o.fill === 'string') { style.fillpaint = paint(o.fill); }
        if (typeof o.stroke === 'string') { style.strokepaint = paint(o.stroke); }
        if (o.stroke === false) { style.strokewidth = 0; }
        if (o.width !== undefined) { style.strokewidth = o.width; }
        if (o.dash) { style.dasharray = [4, 3]; style.dashpatternphase = 0; }
        if (o.fill === false) { this.noFill.push(this.draw.length); }
        this.draw.push(Object.keys(style).length > 0 ? { path, style } : path);
        return this;
    }

    points(list, closed) {
        return list.map(([x, y], i) => (i === 0 ? 'M ' : 'L ') + this.pt(x, y)).join(' ') + (closed ? ' Z' : '');
    }
    poly(list, o) { return this.add(this.points(list, true), o); }
    /* One path of open lines: each a list of points. Never filled. */
    lines(lists, o = {}) {
        return this.add(lists.map((l) => this.points(l, false)).join(' '), { ...o, fill: false });
    }
    rect(x, y, w, h, o = {}) {
        if (o.r === undefined) { return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o); }
        return this.add(['R', this.pt(x + w / 2, y + h / 2), this.wide(w), this.high(h), this.wide(o.r), this.high(o.r), this.num('0')].join(' '), o);
    }
    /* A box by its centre, in expressions. */
    box(cx, cy, w, h, o) {
        const pen = this.num('0.01');
        return this.add(['R', this.pt(cx, cy), this.num(w), this.num(h), pen, pen, this.num('0')].join(' '), o);
    }
    ellipse(cx, cy, w, h, o) {
        return this.add(['E', this.pt(cx, cy), this.wide(w), this.high(h), this.num('0')].join(' '), o);
    }
    circle(cx, cy, d, o) { return this.ellipse(cx, cy, d, d, o); }
    /* An SVG-like path in millimetres: absolute M L C Q Z. */
    path(d, o) {
        const out = [];
        let x = null;
        for (const t of d.match(/[A-Z]|-?\d+(?:\.\d+)?/g)) {
            if (/[A-Z]/.test(t)) { out.push(t); }
            else if (x === null) { x = Number(t); }
            else { out.push(this.pt(x, Number(t))); x = null; }
        }
        return this.add(out.join(' '), o);
    }

    /* A text of the shape in a box: its centre, size and angle. */
    text(text, [cx, cy, w, h, angle = '0'], style) {
        this.texts.push({ location: [this.pt(cx, cy), this.wide(w), this.high(h), this.num(angle)].join(' '), text, style });
        return this;
    }
    title(text, side = 'bottom') {
        this.texts.push({ text, external: side, style: { fontsize: 14 } });
        if (text !== '') { this.sample = '\n'; } // the picker has its own label
        return this;
    }
}

module.exports = { Drawing, INK, DETAIL, K, POINTS_PER_MM, argb, paint, round };
