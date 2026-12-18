import { useEffect, useRef, useState } from 'react';
import { Card, Grade } from '../engine/types';
import { checkNumeric, checkShape, checkText, Verdict } from '../engine/checkers';
import { runPython } from '../engine/python';
import { Code, Rich } from './Rich';

// One card: the learner produces an answer, the card checks it, then shows
// the explanation. It reports a grade for the scheduler:
//   right first try, no hints → 3 (good) · right after hints or retries → 2
//   gave up (showed the answer) → 1 · tapped "too easy" → 4.

type Phase = 'answering' | 'right' | 'revealed';

export const CardView = ({ card, onDone }: { card: Card; onDone: (g: Grade) => void }) => {
    const [phase, setPhase] = useState<Phase>('answering');
    const [input, setInput] = useState(card.kind === 'code' ? card.starter : '');
    const [verdict, setVerdict] = useState<Verdict | null>(null);
    const [tries, setTries] = useState(0);
    const [hintsShown, setHintsShown] = useState(0);
    const [running, setRunning] = useState(false);
    const [output, setOutput] = useState('');
    const [ticked, setTicked] = useState<boolean[]>([]);
    const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

    useEffect(() => {
        if (card.kind !== 'code') inputRef.current?.focus({ preventScroll: true });
    }, [card]);

    const grade: Grade = tries <= 1 && hintsShown === 0 ? 3 : 2;

    const submit = async () => {
        if (phase !== 'answering') return;
        if (card.kind === 'explain') {
            if (input.trim().length < 20) {
                setVerdict({ ok: false, note: 'Write a sentence or two first; then compare.' });
                return;
            }
            setTicked(card.rubric.map(() => false));
            setPhase('revealed');
            return;
        }
        let v: Verdict;
        if (card.kind === 'numeric') v = checkNumeric(card, input);
        else if (card.kind === 'shape') v = checkShape(card, input);
        else if (card.kind === 'text') v = checkText(card, input);
        else {
            setRunning(true);
            setOutput(tries === 0 ? 'Running… (the first run loads Python, about 10 seconds)' : 'Running…');
            const res = await runPython(`${input}\n\n${card.tests}`);
            setRunning(false);
            setOutput(res.output.trim() || (res.ok ? 'All tests passed.' : 'Error'));
            v = { ok: res.ok };
        }
        if (v.note && !v.ok && card.kind !== 'code' && !v.note.startsWith('That has')) {
            // A format problem, not a wrong answer: don't count it.
            setVerdict(v);
            return;
        }
        setTries((t) => t + 1);
        setVerdict(v);
        if (v.ok) setPhase('right');
    };

    const reveal = () => setPhase('revealed');

    const answerText = () => {
        switch (card.kind) {
            case 'numeric':
                return String(card.answer);
            case 'shape':
                return `(${card.answer.join(', ')}${card.answer.length === 1 ? ',' : ''})`;
            case 'text':
                return card.answers[0];
            default:
                return '';
        }
    };

    const explainGrade = (): Grade => {
        const n = ticked.filter(Boolean).length;
        if (n === ticked.length) return 3;
        if (n >= Math.ceil(ticked.length / 2)) return 2;
        return 1;
    };

    const onKey = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey && card.kind !== 'code' && card.kind !== 'explain') {
            e.preventDefault();
            if (phase === 'answering') submit();
            else if (phase === 'right') onDone(grade);
            else onDone(1);
        }
        if (card.kind === 'code' && e.key === 'Tab') {
            e.preventDefault();
            const el = e.target as HTMLTextAreaElement;
            const { selectionStart: a, selectionEnd: b } = el;
            const next = input.slice(0, a) + '    ' + input.slice(b);
            setInput(next);
            requestAnimationFrame(() => el.setSelectionRange(a + 4, a + 4));
        }
    };

    const kindLabel = {
        numeric: 'Compute',
        shape: 'Predict the shape',
        text: 'Answer',
        code: 'Write code',
        explain: 'Explain',
    }[card.kind];

    return (
        <div className="lr-card">
            <div className="lr-kind">{kindLabel}</div>
            <div className="lr-prompt">
                <Rich text={card.prompt} />
            </div>
            {card.code && (
                <div className="lr-code">
                    <Code code={card.code} />
                </div>
            )}

            {/* ── The answer ── */}
            {card.kind === 'code' ? (
                <textarea
                    ref={(el) => (inputRef.current = el)}
                    className="lr-editor"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={onKey}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoCorrect="off"
                    rows={Math.min(22, Math.max(8, input.split('\n').length + 1))}
                    readOnly={phase !== 'answering'}
                    aria-label="Your code"
                />
            ) : card.kind === 'explain' ? (
                <textarea
                    ref={(el) => (inputRef.current = el)}
                    className="lr-textarea"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="In your own words…"
                    rows={5}
                    readOnly={phase !== 'answering'}
                    aria-label="Your explanation"
                />
            ) : (
                <input
                    ref={(el) => (inputRef.current = el)}
                    className={`lr-input ${verdict && !verdict.ok && phase === 'answering' ? 'is-wrong' : ''} ${
                        phase === 'right' ? 'is-right' : ''
                    }`}
                    value={input}
                    onChange={(e) => {
                        setInput(e.target.value);
                        if (verdict && !verdict.ok) setVerdict(null);
                    }}
                    onKeyDown={onKey}
                    placeholder={card.kind === 'shape' ? '(rows, cols)' : card.kind === 'numeric' ? 'A number' : 'Your answer'}
                    inputMode={card.kind === 'numeric' ? 'decimal' : 'text'}
                    autoCapitalize="off"
                    autoCorrect="off"
                    autoComplete="off"
                    spellCheck={false}
                    readOnly={phase !== 'answering'}
                    aria-label="Your answer"
                />
            )}

            {card.kind === 'code' && output && <pre className={`lr-output ${verdict?.ok ? 'is-ok' : ''}`}>{output}</pre>}

            {verdict && !verdict.ok && phase === 'answering' && (
                <div className="lr-verdict is-wrong">{verdict.note ?? 'Not quite. Try again, or take a hint.'}</div>
            )}

            {/* ── Hints ── */}
            {phase === 'answering' && card.hints && hintsShown > 0 && (
                <ul className="lr-hints">
                    {card.hints.slice(0, hintsShown).map((h, i) => (
                        <li key={i}>
                            <Rich text={h} />
                        </li>
                    ))}
                </ul>
            )}

            {/* ── Actions while answering ── */}
            {phase === 'answering' && (
                <div className="lr-actions">
                    <button className="lr-btn is-primary" onClick={submit} disabled={running}>
                        {card.kind === 'code' ? (running ? 'Running…' : 'Run tests') : card.kind === 'explain' ? 'Compare' : 'Check'}
                    </button>
                    {card.hints && hintsShown < card.hints.length && (
                        <button className="lr-btn" onClick={() => setHintsShown((h) => h + 1)}>
                            {hintsShown === 0 ? 'Hint' : 'Another hint'}
                        </button>
                    )}
                    {card.kind !== 'explain' && (tries > 0 || hintsShown > 0) && (
                        <button className="lr-btn is-quiet" onClick={reveal}>
                            Show answer
                        </button>
                    )}
                </div>
            )}

            {/* ── After answering ── */}
            {phase === 'right' && (
                <>
                    <div className="lr-verdict is-right">
                        {tries <= 1 && hintsShown === 0 ? 'Correct.' : 'Correct, after a miss or a hint. It will come back a little sooner.'}
                    </div>
                    <div className="lr-explain">
                        <Rich text={card.explanation} />
                    </div>
                    <div className="lr-actions">
                        <button className="lr-btn is-primary" onClick={() => onDone(grade)} autoFocus>
                            Next
                        </button>
                        {grade === 3 && (
                            <button className="lr-btn is-quiet" onClick={() => onDone(4)}>
                                Too easy
                            </button>
                        )}
                    </div>
                </>
            )}

            {phase === 'revealed' && card.kind === 'explain' && (
                <>
                    <div className="lr-model">
                        <div className="lr-model-label">A good answer</div>
                        <Rich text={card.modelAnswer} />
                    </div>
                    <div className="lr-rubric">
                        <div className="lr-model-label">Tick what your answer covered</div>
                        {card.rubric.map((r, i) => (
                            <label key={i} className="lr-check">
                                <input
                                    type="checkbox"
                                    checked={!!ticked[i]}
                                    onChange={() => setTicked((t) => t.map((v, j) => (j === i ? !v : v)))}
                                />
                                <span>{r}</span>
                            </label>
                        ))}
                    </div>
                    <div className="lr-explain">
                        <Rich text={card.explanation} />
                    </div>
                    <div className="lr-actions">
                        <button className="lr-btn is-primary" onClick={() => onDone(explainGrade())}>
                            Next
                        </button>
                    </div>
                </>
            )}

            {phase === 'revealed' && card.kind !== 'explain' && (
                <>
                    {card.kind === 'code' ? (
                        <div className="lr-code">
                            <div className="lr-model-label">One solution</div>
                            <Code code={card.solution} />
                        </div>
                    ) : (
                        <div className="lr-model">
                            <div className="lr-model-label">Answer</div>
                            <code className="lr-answer">{answerText()}</code>
                        </div>
                    )}
                    <div className="lr-explain">
                        <Rich text={card.explanation} />
                    </div>
                    <div className="lr-actions">
                        <button className="lr-btn is-primary" onClick={() => onDone(1)} autoFocus>
                            Next (it comes back soon)
                        </button>
                    </div>
                </>
            )}

            {card.source && !card.source.embed && (
                <a className="lr-source" href={card.source.url} target="_blank" rel="noreferrer">
                    {card.source.label} ↗
                </a>
            )}
        </div>
    );
};
