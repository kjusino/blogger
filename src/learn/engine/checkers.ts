// ── Checkers: one per kind of answer ────────────────────────────────────────
//
// Numeric, shape and text answers are checked here, instantly. Code is run
// by the Python worker (python.ts). Explanations are checked by the learner
// against the card's rubric.

import { NumericCard, ShapeCard, TextCard } from './types';

export interface Verdict {
    ok: boolean;
    note?: string; // why it was rejected, when that helps
}

// "0.5", "1/2", "-3e-2", "2.0e3" → number.
export const parseNumber = (raw: string): number | null => {
    const s = raw.trim().replace(/,/g, '').replace(/−/g, '-');
    if (!s) return null;
    const frac = s.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/);
    if (frac) {
        const d = Number(frac[2]);
        return d === 0 ? null : Number(frac[1]) / d;
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
};

export const checkNumeric = (card: NumericCard, raw: string): Verdict => {
    const n = parseNumber(raw);
    if (n === null) return { ok: false, note: 'Enter a number (fractions like 1/2 are fine).' };
    const tol = card.tolerance ?? Math.max(1e-3, Math.abs(card.answer) * 0.01);
    return { ok: Math.abs(n - card.answer) <= tol };
};

// "(32, 10)", "[32,10]", "torch.Size([32, 10])", "32 x 10" → [32, 10].
export const parseShape = (raw: string): number[] | null => {
    const s = raw
        .trim()
        .replace(/^torch\.Size\s*\(/i, '')
        .replace(/[()[\]]/g, ' ')
        .replace(/[x×*]/gi, ',');
    if (!s.trim()) return [];
    const parts = s.split(/[,\s]+/).filter(Boolean);
    const nums = parts.map(Number);
    return nums.every((n) => Number.isInteger(n) && n >= 0) ? nums : null;
};

export const checkShape = (card: ShapeCard, raw: string): Verdict => {
    const shape = parseShape(raw);
    if (shape === null) return { ok: false, note: 'Write a shape like (32, 10). A scalar is ().' };
    const ok = shape.length === card.answer.length && shape.every((n, i) => n === card.answer[i]);
    if (!ok && shape.length !== card.answer.length)
        return { ok: false, note: `That has ${shape.length} dimension(s).` };
    return { ok };
};

const normText = (s: string, caseSensitive?: boolean) => {
    const t = s.trim().replace(/\s+/g, ' ').replace(/\s*([(),=:[\]])\s*/g, '$1').replace(/[;.]$/, '');
    return caseSensitive ? t : t.toLowerCase();
};

export const checkText = (card: TextCard, raw: string): Verdict => {
    const mine = normText(raw, card.caseSensitive);
    if (!mine) return { ok: false, note: 'Type an answer first.' };
    return { ok: card.answers.some((a) => normText(a, card.caseSensitive) === mine) };
};
