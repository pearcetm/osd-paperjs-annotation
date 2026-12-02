/**
 * Paper 0.17 boolean sanity at image / WSI-like coordinates.
 * Ensures unite/subtract areas stay stable when paths are translated far from origin
 * (the regime our float remapper historically targeted).
 */
import paper from 'paper/dist/paper-core.js';
import assert from 'node:assert/strict';

paper.setup(new paper.Size(8, 8));

function circlePair(cx, cy, r = 50) {
    const a = new paper.Path.Circle(new paper.Point(cx, cy), r);
    const b = new paper.Path.Circle(new paper.Point(cx + r * 0.5, cy), r);
    return { a, b };
}

function areas(cx, cy) {
    const { a, b } = circlePair(cx, cy);
    const united = a.unite(b);
    const subtracted = a.subtract(b);
    const out = {
        unite: Math.abs(united.area),
        subtract: Math.abs(subtracted.area),
    };
    united.remove();
    subtracted.remove();
    a.remove();
    b.remove();
    return out;
}

const small = areas(0, 0);
const wsi = areas(50_000, 40_000);
const large = areas(5_000_000, 4_000_000);

const rel = (x, y) => Math.abs(x - y) / Math.max(x, y);

assert.ok(small.unite > 0 && small.subtract > 0, 'small-coord booleans produce area');
assert.ok(rel(small.unite, wsi.unite) < 1e-6, `WSI unite area drifted: ${small.unite} vs ${wsi.unite}`);
assert.ok(rel(small.subtract, wsi.subtract) < 1e-6, `WSI subtract area drifted: ${small.subtract} vs ${wsi.subtract}`);
// Large coords may accumulate float noise; keep a looser bound than WSI.
assert.ok(rel(small.unite, large.unite) < 1e-4, `large unite area drifted: ${small.unite} vs ${large.unite}`);
assert.ok(rel(small.subtract, large.subtract) < 1e-4, `large subtract area drifted: ${small.subtract} vs ${large.subtract}`);

console.log('paperBooleanScale.test.mjs: ok');
