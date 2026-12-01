/**
 * New-post alert emails, sent through Microsoft Graph as the account the
 * server already uses for Excel (delegated token, Mail.Send scope).
 */
import { env, isProd } from '../env';
import { getAccessToken, MAIL_SCOPE } from '../integrations/msTokens';
import type { FeedItem } from './types';

const BASE_URL = (process.env.BASE_URL || 'https://kennethjusino.com').replace(/\/$/, '');
const READER_URL = `${BASE_URL}/personal/reader`;

export interface AlertEntry {
    feedTitle: string;
    item: FeedItem;
}

/** Why email is off, or undefined when it's on. */
export function emailDisabledReason(): string | undefined {
    if (env.READER_NOTIFY_TO.toLowerCase() === 'off' || !env.READER_NOTIFY_TO) {
        return 'READER_NOTIFY_TO is off';
    }
    if (!isProd && !env.READER_EMAIL_IN_DEV) return 'off in local dev (set READER_EMAIL_IN_DEV=1)';
    if (!env.MS_CLIENT_ID || !env.MS_CLIENT_SECRET) return 'Microsoft credentials are not set';
    return undefined;
}

function esc(s: string): string {
    return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatDate(iso?: string): string {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'America/New_York',
    });
}

async function sendMail(subject: string, html: string): Promise<void> {
    const token = await getAccessToken(MAIL_SCOPE);
    const res = await fetch('https://graph.microsoft.com/v1.0/me/sendMail', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            message: {
                subject,
                body: { contentType: 'HTML', content: html },
                toRecipients: [{ emailAddress: { address: env.READER_NOTIFY_TO } }],
            },
            saveToSentItems: false,
        }),
    });
    if (!res.ok) {
        throw new Error(`sendMail failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
    }
}

function wrap(inner: string): string {
    return `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;max-width:640px;color:#1a1a1a;line-height:1.45">${inner}
<p style="margin-top:28px;font-size:12px;color:#777">Sent by your feed reader at <a href="${esc(READER_URL)}">${esc(READER_URL)}</a>. Turn alerts off per feed with the bell there.</p></div>`;
}

export async function sendNewPostsEmail(entries: AlertEntry[]): Promise<void> {
    if (entries.length === 0) return;
    const subject =
        entries.length === 1
            ? `New post: ${entries[0].item.title} (${entries[0].feedTitle})`
            : `${entries.length} new posts in your feed reader`;

    const blocks = entries
        .map(({ feedTitle, item }) => {
            const meta = [feedTitle, item.author, formatDate(item.published)].filter(Boolean).join(' · ');
            const title = item.link
                ? `<a href="${esc(item.link)}" style="color:#0b57d0;text-decoration:none">${esc(item.title)}</a>`
                : esc(item.title);
            return `<div style="margin:0 0 20px">
<div style="font-size:17px;font-weight:600">${title}</div>
<div style="font-size:12px;color:#666;margin:2px 0 6px">${esc(meta)}</div>
${item.summary ? `<div style="font-size:14px;color:#333">${esc(item.summary)}</div>` : ''}
</div>`;
        })
        .join('\n');

    await sendMail(subject.slice(0, 250), wrap(blocks));
}

export async function sendTestEmail(): Promise<void> {
    await sendMail(
        'Feed reader: test alert',
        wrap('<p>Email alerts from kennethjusino.com are working. New posts from feeds with the bell on will arrive here.</p>')
    );
}
