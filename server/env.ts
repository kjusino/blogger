import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '..', '.env.local') });
dotenv.config();

function required(name: string): string {
    const v = process.env[name];
    if (!v || v.length === 0) {
        if (process.env.NODE_ENV === 'production') {
            throw new Error(`Missing required env var: ${name}`);
        }
        console.warn(`[env] ${name} is not set — using dev placeholder`);
        return `dev-placeholder-${name}`;
    }
    return v;
}

function optional(name: string): string {
    return process.env[name] ?? '';
}

export const env = {
    NODE_ENV: process.env.NODE_ENV ?? 'development',
    PORT: parseInt(process.env.PORT ?? '3001', 10),
    SIDE_PASSWORD_HASH: required('SIDE_PASSWORD_HASH'),
    SESSION_SECRET: required('SESSION_SECRET'),
    MS_CLIENT_ID: optional('MS_CLIENT_ID'),
    MS_CLIENT_SECRET: optional('MS_CLIENT_SECRET'),
    MS_REFRESH_TOKEN: optional('MS_REFRESH_TOKEN'),
    // /home is the only path Azure App Service Linux containers persist
    // across restarts. Dev defaults to the repo's data/ dir.
    MS_TOKEN_FILE:
        process.env.MS_TOKEN_FILE ??
        (process.env.NODE_ENV === 'production'
            ? '/home/data/ms-refresh.txt'
            : path.resolve(__dirname, '..', 'data', 'ms-refresh.txt')),
    // Personal feed reader state (subscriptions + seen posts). Lives next to
    // the refresh token so it survives App Service restarts.
    READER_STATE_FILE:
        process.env.READER_STATE_FILE ??
        (process.env.NODE_ENV === 'production'
            ? '/home/data/reader.json'
            : path.resolve(__dirname, '..', 'data', 'reader.json')),
    // Where new-post alerts go: the same hotmail account that sends them.
    // Set to "off" to turn email alerts off.
    READER_NOTIFY_TO: process.env.READER_NOTIFY_TO ?? 'kennethjusino@hotmail.com',
    // Minutes between background feed checks.
    READER_POLL_MINUTES: Math.max(5, parseInt(process.env.READER_POLL_MINUTES ?? '30', 10) || 30),
    // Local dev keeps its own reader.json, so it doesn't email unless asked to.
    READER_EMAIL_IN_DEV: process.env.READER_EMAIL_IN_DEV === '1',
};

export const isProd = env.NODE_ENV === 'production';
