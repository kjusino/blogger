// ── Scheduler: what to study today ──────────────────────────────────────────
//
// SM-2 style spaced repetition (the algorithm behind Anki's classic mode).
// Each answered card gets a grade; the grade sets when it comes back.
// A session is: every card that is due, then a few new cards in pack order.

import { Card, CardState, Grade, Pack, PackProgress } from './types';

const DAY = 24 * 60 * 60 * 1000;

export const emptyProgress = (): PackProgress => ({ version: 1, cards: {}, days: {} });

export const dayKey = (t: number): string => {
    const d = new Date(t);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
};

// Next state of a card after a review with the given grade.
export const review = (prev: CardState | undefined, grade: Grade, now: number): CardState => {
    const s: CardState = prev
        ? { ...prev }
        : { reps: 0, lapses: 0, ease: 2.5, interval: 0, due: now, last: now };

    if (grade === 1) {
        // Forgot it: see it again in a few minutes, and restart the ladder.
        s.reps = 0;
        s.lapses += prev ? 1 : 0;
        s.interval = 0;
        s.ease = Math.max(1.3, s.ease - 0.2);
        s.due = now + 5 * 60 * 1000;
    } else {
        s.reps += 1;
        if (s.reps === 1) s.interval = grade === 4 ? 3 : 1;
        else if (s.reps === 2) s.interval = grade === 2 ? 3 : 6;
        else s.interval = Math.round(s.interval * s.ease * (grade === 2 ? 0.8 : grade === 4 ? 1.3 : 1));
        s.ease = Math.max(1.3, s.ease + (grade === 2 ? -0.15 : grade === 4 ? 0.15 : 0));
        s.due = now + s.interval * DAY;
    }
    s.last = now;
    return s;
};

export interface Located {
    card: Card;
    unitId: string;
    topicId: string;
}

export const allCards = (pack: Pack): Located[] =>
    pack.units.flatMap((u) =>
        u.topics.flatMap((t) => t.cards.map((card) => ({ card, unitId: u.id, topicId: t.id }))),
    );

export const isDue = (s: CardState | undefined, now: number) => !!s && s.due <= now;

// Today's session: due reviews first (oldest first), then new cards in order.
// `unitId` narrows the session to one unit.
export const buildSession = (
    pack: Pack,
    progress: PackProgress,
    now: number,
    newLimit: number,
    unitId?: string,
): Located[] => {
    const cards = allCards(pack).filter((c) => !unitId || c.unitId === unitId);
    const due = cards
        .filter((c) => isDue(progress.cards[c.card.id], now))
        .sort((a, b) => progress.cards[a.card.id].due - progress.cards[b.card.id].due);
    const fresh = cards.filter((c) => !progress.cards[c.card.id]).slice(0, newLimit);
    return [...due, ...fresh];
};

export const counts = (pack: Pack, progress: PackProgress, now: number, unitId?: string) => {
    const cards = allCards(pack).filter((c) => !unitId || c.unitId === unitId);
    let seen = 0;
    let due = 0;
    let learned = 0; // answered correctly at least twice in a row
    for (const c of cards) {
        const s = progress.cards[c.card.id];
        if (!s) continue;
        seen += 1;
        if (s.due <= now) due += 1;
        if (s.reps >= 2) learned += 1;
    }
    return { total: cards.length, seen, due, learned, fresh: cards.length - seen };
};

// Days in a row (ending today or yesterday) with at least one card done.
export const streak = (progress: PackProgress, now: number): number => {
    let n = 0;
    let t = now;
    if (!progress.days[dayKey(t)]) t -= DAY; // today not done yet: count from yesterday
    while (progress.days[dayKey(t)]) {
        n += 1;
        t -= DAY;
    }
    return n;
};
