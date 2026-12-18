// ── Learning engine: shared types ────────────────────────────────────────────
//
// The engine knows nothing about any subject. A subject is a "course pack":
// units of topics, and topics of cards. Every card asks the learner to
// produce something (a number, a shape, a word, code, an explanation);
// nothing is multiple choice. Each card kind has a checker in checkers.ts.

export interface Source {
    label: string; // e.g. "D2L §2.1 Data Manipulation"
    url: string;
    embed?: boolean; // the page can be shown inside the app, scrolled to the anchor
}

interface CardBase {
    id: string; // unique within the pack, stable forever (progress is keyed on it)
    prompt: string; // markdown-lite: `code`, **bold**, $..$ is shown as-is
    code?: string; // optional code shown above the answer box
    hints?: string[]; // revealed one at a time, smallest first
    explanation: string; // shown after answering
    source?: Source;
}

// A number, e.g. a loss value or a gradient. Accepts within tolerance.
export interface NumericCard extends CardBase {
    kind: 'numeric';
    answer: number;
    tolerance?: number; // absolute; default 1e-3, or 1% of |answer| if larger
}

// A tensor shape, e.g. "(32, 10)". Brackets, spaces and torch.Size(...) are ignored.
export interface ShapeCard extends CardBase {
    kind: 'shape';
    answer: number[];
}

// A short exact answer: a word, an expression, a line of code.
export interface TextCard extends CardBase {
    kind: 'text';
    answers: string[]; // accepted answers; compared after normalising
    caseSensitive?: boolean;
}

// Python (NumPy) run in the browser. `tests` runs after the learner's code
// and must raise (e.g. AssertionError) when the answer is wrong.
export interface CodeCard extends CardBase {
    kind: 'code';
    starter: string;
    tests: string;
    solution: string;
}

// An explanation in your own words, checked against a rubric you tick off.
export interface ExplainCard extends CardBase {
    kind: 'explain';
    modelAnswer: string;
    rubric: string[];
}

export type Card = NumericCard | ShapeCard | TextCard | CodeCard | ExplainCard;

export interface Topic {
    id: string;
    title: string;
    cards: Card[];
}

export interface Unit {
    id: string;
    title: string;
    summary: string;
    readings: Source[];
    topics: Topic[]; // empty = planned, not written yet
}

export interface Pack {
    id: string;
    title: string;
    tagline: string;
    sources: Source[]; // the textbooks the pack follows
    units: Unit[]; // in order; a unit unlocks when the one before is started
}

// ── Progress ────────────────────────────────────────────────────────────────

// Grades, as in Anki: 1 again, 2 hard, 3 good, 4 easy.
export type Grade = 1 | 2 | 3 | 4;

export interface CardState {
    reps: number; // successful reviews in a row
    lapses: number;
    ease: number; // SM-2 ease factor
    interval: number; // days
    due: number; // epoch ms
    last: number; // epoch ms of the last review
}

export interface PackProgress {
    version: 1;
    cards: Record<string, CardState>;
    days: Record<string, number>; // 'YYYY-MM-DD' -> cards done that day
}
