import { useEffect, useState } from 'react';
import { Source } from '../engine/types';

// The textbook section a card practises, shown live from the book itself
// (the page is embedded and scrolled to the section's anchor). On wide
// screens it sits beside the problem; on phones it sits below it, in its
// own scrollable window, so you can read and answer on one screen.

const OPEN_KEY = 'learn:readerOpen';

const readOpen = (): boolean => {
    try {
        // Open unless you've closed it before.
        return window.localStorage.getItem(OPEN_KEY) !== '0';
    } catch {
        return true;
    }
};

export const Reader = ({ source }: { source: Source }) => {
    const [open, setOpen] = useState(readOpen);
    // The iframe keeps its page when only the #anchor changes, so moving
    // between cards in the same chapter just scrolls to the new section.
    const [src, setSrc] = useState(source.url);
    useEffect(() => setSrc(source.url), [source.url]);

    const toggle = () => {
        const next = !open;
        setOpen(next);
        try {
            window.localStorage.setItem(OPEN_KEY, next ? '1' : '0');
        } catch {
            /* storage unavailable: the choice lasts for this page only */
        }
    };

    return (
        <aside className={`lr-reader${open ? ' is-open' : ''}`}>
            <div className="lr-reader-bar">
                <button type="button" className="lr-reader-toggle" onClick={toggle} aria-expanded={open}>
                    <span className="lr-reader-icon" aria-hidden>
                        📖
                    </span>
                    <span className="lr-reader-label">
                        <span className="lr-reader-eyebrow">{open ? 'Hide the reading' : 'Read the section'}</span>
                        <span className="lr-reader-title">{source.label}</span>
                    </span>
                </button>
                <a className="lr-reader-ext" href={source.url} target="_blank" rel="noreferrer">
                    Open ↗
                </a>
            </div>
            {source.embed && (
                <iframe
                    className="lr-reader-frame"
                    title={source.label}
                    src={src}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                />
            )}
        </aside>
    );
};
