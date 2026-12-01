/**
 * Sends one test alert through the feed reader's email path, from your
 * terminal, without starting the server.
 *
 *   npx tsx scripts/reader-test-email.ts
 *
 * Uses .env.local (MS_CLIENT_ID / MS_CLIENT_SECRET) and the refresh token in
 * data/ms-refresh.txt. Needs the Mail.Send consent from
 * `npx tsx scripts/connect-excel.ts`.
 */
process.env.READER_EMAIL_IN_DEV = '1';

async function main() {
    const { env } = await import('../server/env');
    const { emailDisabledReason, sendTestEmail } = await import('../server/reader/mail');

    const disabled = emailDisabledReason();
    if (disabled) {
        console.error(`Email is off: ${disabled}`);
        process.exit(1);
    }
    console.log(`Sending a test alert to ${env.READER_NOTIFY_TO}…`);
    await sendTestEmail();
    console.log('Sent. Check your inbox (and Junk, the first time).');
}

main().catch((e) => {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`\nFailed: ${msg}`);
    if (/consent|scope|AADSTS65001|invalid_grant|403/i.test(msg)) {
        console.error(
            '\nThe token lacks Mail.Send. Run `npx tsx scripts/connect-excel.ts`, approve,\n' +
                'then save the printed token with:  pbpaste > data/ms-refresh.txt\n' +
                '(after copying it), and run this again.'
        );
    }
    process.exit(1);
});
