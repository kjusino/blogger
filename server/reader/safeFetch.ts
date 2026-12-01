/**
 * Outbound HTTP for the feed reader.
 *
 * Feed URLs are typed in by the (logged-in) owner, but the server still
 * shouldn't be talked into fetching its own internals: every hop of a
 * redirect chain is checked against private, loopback and link-local
 * addresses (including Azure's 169.254.169.254 metadata endpoint).
 */
import dns from 'dns/promises';
import net from 'net';

const TIMEOUT_MS = 15_000;
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;
export const USER_AGENT = 'kennethjusino.com feed reader (+https://kennethjusino.com)';

function isPrivateIPv4(ip: string): boolean {
    const [a, b] = ip.split('.').map(Number);
    return (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
        (a === 169 && b === 254) || // link-local, cloud metadata
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        a >= 224 // multicast + reserved
    );
}

function isPrivateIp(ip: string): boolean {
    if (net.isIPv4(ip)) return isPrivateIPv4(ip);
    const v6 = ip.toLowerCase();
    // IPv4-mapped addresses, dotted (::ffff:127.0.0.1) or hex (::ffff:7f00:1)
    const mapped = v6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIPv4(mapped[1]);
    const mappedHex = v6.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (mappedHex) {
        const hi = parseInt(mappedHex[1], 16);
        const lo = parseInt(mappedHex[2], 16);
        return isPrivateIPv4(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    return (
        v6 === '::' ||
        v6 === '::1' ||
        v6.startsWith('fc') ||
        v6.startsWith('fd') || // unique local
        v6.startsWith('fe8') ||
        v6.startsWith('fe9') ||
        v6.startsWith('fea') ||
        v6.startsWith('feb') // link-local
    );
}

async function assertPublicUrl(raw: string): Promise<URL> {
    let url: URL;
    try {
        url = new URL(raw);
    } catch {
        throw new Error('not a valid URL');
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new Error('only http and https URLs are allowed');
    }
    if (url.username || url.password) {
        throw new Error('URLs with credentials are not allowed');
    }
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
    if (addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address))) {
        throw new Error(`refusing to fetch a private or local address (${url.hostname})`);
    }
    return url;
}

/** Reads the body but stops at MAX_BYTES, even when no Content-Length was sent. */
async function readCapped(res: Response): Promise<Buffer> {
    if (!res.body) return Buffer.alloc(0);
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_BYTES) {
            await reader.cancel();
            throw new Error('response too large');
        }
        chunks.push(value);
    }
    return Buffer.concat(chunks);
}

export interface FetchResult {
    status: number; // 200, or 304 when the conditional headers matched
    finalUrl: string;
    contentType: string;
    body: string;
    etag?: string;
    lastModified?: string;
}

export async function safeFetch(
    rawUrl: string,
    conditional: { etag?: string; lastModified?: string } = {}
): Promise<FetchResult> {
    let current = rawUrl;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        const url = await assertPublicUrl(current);
        const headers: Record<string, string> = {
            'User-Agent': USER_AGENT,
            Accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.9, text/html;q=0.5, */*;q=0.1',
        };
        if (conditional.etag) headers['If-None-Match'] = conditional.etag;
        if (conditional.lastModified) headers['If-Modified-Since'] = conditional.lastModified;

        const res = await fetch(url, {
            headers,
            redirect: 'manual',
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });

        if (res.status >= 300 && res.status < 400 && res.status !== 304) {
            const location = res.headers.get('location');
            if (!location) throw new Error(`HTTP ${res.status} without a Location header`);
            current = new URL(location, url).toString();
            continue;
        }
        if (res.status === 304) {
            return { status: 304, finalUrl: url.toString(), contentType: '', body: '' };
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const declared = Number(res.headers.get('content-length') ?? '0');
        if (declared > MAX_BYTES) throw new Error('response too large');
        const buf = await readCapped(res);

        return {
            status: 200,
            finalUrl: url.toString(),
            contentType: res.headers.get('content-type') ?? '',
            body: buf.toString('utf8'),
            etag: res.headers.get('etag') ?? undefined,
            lastModified: res.headers.get('last-modified') ?? undefined,
        };
    }
    throw new Error('too many redirects');
}
