import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import * as bitcoin from 'bitcoinjs-lib';
import { reservationReadPath, reservationResponse } from '../fixtures/walletReservations.mjs';

const address = '1KNkUBREnfno2BeV7QsBf8XCWZN6YFfxPH';
const funding = new bitcoin.Transaction();
funding.addInput(Buffer.alloc(32, 1), 0);
funding.addOutput(bitcoin.address.toOutputScript(address), 2_000_000n);
const utxo = { txid: funding.getId(), vout: 0, value: 2_000_000, status: { confirmed: true } };
const tinyWebp = Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64');
const shotMedia = { mime: 'image/webp', name: 'tweet-20.webp', sha256: createHash('sha256').update(tinyWebp).digest('hex'),
  size: tinyWebp.length, source: 'same-tx-pwm1-attachment' };
const txid = n => n.toString(16).padStart(64, '0');
const post = (n, extra) => ({ txid: txid(n), eventId: `tweet-${n}`, authorAddress: address, authorId: 'reader', confirmed: true,
  kind: 'boost-post', text: `Feed item ${n}`, createdAt: '2026-12-19T12:00:00Z', proofSignalQ8: '54600000000',
  totalSignalQ8: '54600000000', likeCount: 0, reboostCount: 0, replyCount: 0, ...extra });
const jack = { id: '20', handle: 'jack', name: 'jack', text: 'just setting up my twttr', lang: 'en' };
const readerItems = [
  post(1, { text: 'Kept https://x.com/jack/status/20', tweet: jack }),
  post(2, { text: 'A later one', tweet: { id: '1585841080431321088', handle: 'elonmusk', text: 'the bird is freed\nline two', hasMedia: true, cut: true } }),
  post(3, { text: 'Screenshot only', media: shotMedia, tweet: { id: '20', handle: 'jack', shot: true } }),
  post(4, { text: 'Withheld by the node', tweetHidden: true }),
  post(5, { text: 'Malformed copy is not shown', tweet: { id: '20', handle: 'not a handle', text: 'x' } }),
  post(6, { text: 'Quoting a kept tweet', quotedPost: post(1, { text: 'Kept', tweet: jack }) }),
];

async function fixture(page, { theme = 'light', layout = 'focus', wallet = false, items = [], preview = { status: 'ok', tweet: jack } } = {}) {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await page.addInitScript(({ theme, layout, wallet, address, utxo }) => {
    localStorage.setItem('proofofwork-me-appearance-v1', theme);
    localStorage.setItem('proofofwork-me-computer-layout-v1', layout);
    window.signedPsbts = [];
    if (wallet) window.unisat = { getAccounts: async () => [address], requestAccounts: async () => [address],
      getNetwork: async () => 'livenet', getBitcoinUtxos: async () => [utxo], on() {}, removeListener() {},
      signPsbt: async psbtHex => { window.signedPsbts.push(psbtHex); throw new Error('Fixture wallet rejected signing'); },
      signMessage: async () => { throw new Error('Fixture cannot sign messages'); } };
  }, { theme, layout, wallet, address, utxo });
  const seen = { writes: [], external: [], previews: [], preview };
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/')) {
      if (route.request().method() !== 'GET') { seen.writes.push(url.pathname); return route.abort(); }
      if (url.pathname === '/api/v1/boost/tweet-preview') {
        seen.previews.push(url.searchParams.get('id'));
        const answer = typeof seen.preview === 'function' ? seen.preview(url.searchParams.get('id')) : seen.preview;
        if (typeof answer === 'number') return route.fulfill({ status: answer, json: { error: 'Not found.', ok: false } });
        return route.fulfill({ json: answer });
      }
      if (url.pathname.endsWith('/utxo')) return route.fulfill({ json: [utxo] });
      if (url.pathname.endsWith('/hex')) return route.fulfill({ json: { hex: funding.toHex() } });
      if (url.pathname.endsWith('/status')) return route.fulfill({ json: { status: 'confirmed' } });
      if (url.pathname === `/api/v1/tx/${txid(3)}`) return route.fulfill({ json: { attachment: {
        data: tinyWebp.toString('base64url'), mime: shotMedia.mime, name: shotMedia.name, sha256: shotMedia.sha256, size: shotMedia.size } } });
      if (reservationReadPath(url.pathname)) return route.fulfill({ json: reservationResponse(url.pathname) });
      if (url.pathname !== '/api/v1/boost') return route.fulfill({ json: { records: [], listings: [] } });
      return route.fulfill({ json: { complete: true, network: 'livenet', items, totalCount: items.length,
        hasMore: false, start: 0, indexedAt: '2026-12-19T12:00:00Z' } });
    }
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') { seen.external.push(url.hostname); return route.abort(); }
    return route.continue();
  });
  return seen;
}

const composer = page => page.getByRole('dialog', { name: 'What’s happening?', exact: true });
const option = form => form.getByTestId('boost-tweet-snapshot');
const noOverflow = async page => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

async function openComposer(page, text) {
  await page.goto('/?boost=1');
  await page.getByRole('button', { name: 'Connect UniSat', exact: true }).click();
  await page.getByRole('button', { name: 'Review Boost', exact: true }).click();
  const form = composer(page);
  await form.getByRole('textbox', { name: 'Boost text', exact: true }).fill(text);
  return form;
}

/** Every data output of the one transaction the fixture wallet was asked to sign. */
async function signedPayloads(page) {
  await expect.poll(() => page.evaluate(() => window.signedPsbts.length)).toBe(1);
  const psbt = bitcoin.Psbt.fromHex(await page.evaluate(() => window.signedPsbts[0]));
  return psbt.txOutputs.map(output => bitcoin.script.decompile(output.script))
    .filter(parts => parts?.[0] === bitcoin.opcodes.OP_RETURN)
    .map(parts => Buffer.concat(parts.slice(1).filter(part => part instanceof Uint8Array).map(part => Buffer.from(part))).toString('utf8'));
}
const postJson = payloads => JSON.parse(Buffer.from(payloads.find(payload => payload.startsWith('pwb1:post:')).slice(10), 'base64url').toString('utf8'));
function attachmentBytes(payloads) {
  const chunks = payloads.filter(payload => payload.startsWith('pwm1:a:')).map(payload => payload.split(':'))
    .sort((a, b) => Number(a[6].split('/')[0]) - Number(b[6].split('/')[0]));
  return Buffer.from(chunks.map(parts => parts[7]).join(''), 'base64url');
}
const screenshotPng = page => page.evaluate(() => {
  const canvas = document.createElement('canvas'); canvas.width = 1120; canvas.height = 620;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff'; context.fillRect(0, 0, 1120, 620);
  context.fillStyle = '#0f1419'; context.font = '600 34px sans-serif'; context.fillText('jack', 120, 80);
  context.font = '44px sans-serif'; context.fillText('just setting up my twttr', 40, 220);
  context.fillStyle = '#536471'; context.font = '28px sans-serif'; context.fillText('9:50 PM · Mar 21, 2006', 40, 330);
  return canvas.toDataURL('image/png').split(',')[1];
}).then(base64 => Buffer.from(base64, 'base64'));

for (const theme of ['light', 'dark']) for (const surface of ['standalone', 'focus']) {
  test(`reader shows committed tweet copies without contacting X: ${surface} ${theme}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 1100, height: 900 });
    const seen = await fixture(page, { theme, layout: surface, items: readerItems });
    await page.goto(surface === 'standalone' ? '/?boost=1' : '/?folder=boost');
    const posts = page.locator('.boost-post');
    await expect(posts).toHaveCount(6);
    const first = posts.nth(0).getByTestId('tweet-snapshot-card');
    await expect(first).toContainText('Tweet snapshot');
    await expect(first).toContainText('@jack');
    await expect(first.locator('blockquote')).toHaveText('just setting up my twttr');
    await expect(first.locator('blockquote')).toHaveAttribute('lang', 'en');
    await expect(first).toContainText('Not checked against X');
    await expect(first.getByRole('link', { name: 'Open on X' })).toHaveAttribute('href', 'https://x.com/jack/status/20');
    await expect(first.getByRole('link', { name: 'Open on X' })).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(first.locator('time')).toHaveCount(0);
    const second = posts.nth(1).getByTestId('tweet-snapshot-card');
    await expect(second.locator('time')).toHaveAttribute('datetime', '2022-10-28T03:49:11.734Z');
    await expect(second.locator('blockquote')).toHaveText('the bird is freed\nline two');
    await expect(second).toContainText('The text was cut to fit');
    await expect(second).toContainText('The original has media');
    const third = posts.nth(2);
    await expect(third.getByTestId('tweet-snapshot-card')).toContainText('poster’s screenshot of this tweet');
    await expect(third.locator('img.boost-post-media')).toBeVisible();
    await expect(posts.nth(3).getByTestId('tweet-snapshot-hidden')).toContainText('Tweet snapshot hidden');
    await expect(posts.nth(3).getByTestId('tweet-snapshot-card')).toHaveCount(0);
    await expect(posts.nth(4).locator('[data-testid^="tweet-snapshot"]')).toHaveCount(0);
    await expect(posts.nth(5).getByTestId('quoted-post').getByTestId('tweet-snapshot-card')).toContainText('just setting up my twttr');
    await expect(page.locator('iframe[src*="twitter"], iframe[src*="x.com"], script[src*="twitter"], script[src*="x.com"]')).toHaveCount(0);
    expect(seen.external.filter(host => /(?:^|\.)(?:x|twitter|twimg)\.com$/u.test(host))).toEqual([]);
    expect(seen.previews).toEqual([]);
    await noOverflow(page);
    await first.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('reader.png') });
    await page.setViewportSize({ width: 320, height: 640 });
    await expect(first).toBeVisible();
    await noOverflow(page);
    const link = await first.getByRole('link', { name: 'Open on X' }).boundingBox();
    expect(link.height).toBeGreaterThanOrEqual(44);
    await first.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('reader-320.png') });
  });
}

test('the text copy loads through the node, is reviewed, edited and signed in the post', async ({ page }, info) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  const seen = await fixture(page, { wallet: true });
  const form = await openComposer(page, 'Keep this https://x.com/jack/status/20?s=20');
  const box = option(form);
  await expect(box.getByRole('checkbox', { name: 'Snapshot this tweet' })).not.toBeChecked();
  expect(seen.previews).toEqual([]);
  await box.getByRole('checkbox', { name: 'Snapshot this tweet' }).check();
  await expect(box).toContainText('A snapshot is permanent and public');
  await expect(box.getByRole('textbox', { name: 'Tweet text', exact: true })).toHaveValue('just setting up my twttr');
  await expect(box.getByRole('textbox', { name: 'Handle', exact: true })).toHaveValue('jack');
  await expect(box).toContainText('Loaded from X. Check it against the tweet');
  await expect(box.getByTestId('tweet-snapshot-card').locator('blockquote')).toHaveText('just setting up my twttr');
  expect(seen.previews).toEqual(['20']);
  await box.getByRole('textbox', { name: 'Display name (optional)', exact: true }).fill('Jack D');
  await expect(box.getByTestId('tweet-snapshot-card')).toContainText('Jack D');
  await expect(box).toContainText(/adds about [\d,]+ bytes/u);
  await box.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('composer-text.png') });
  await form.getByRole('button', { name: 'Post', exact: true }).click();
  const payloads = await signedPayloads(page);
  expect(postJson(payloads)).toEqual({ v: 1, text: 'Keep this https://x.com/jack/status/20?s=20', proofSignalSats: 546,
    tweet: { id: '20', handle: 'jack', name: 'Jack D', text: 'just setting up my twttr', lang: 'en' } });
  expect(seen.writes).toEqual([]);
  // A rejected signature keeps the whole draft, snapshot included.
  await expect(box.getByRole('checkbox', { name: 'Snapshot this tweet' })).toBeChecked();
  await expect(box.getByRole('textbox', { name: 'Display name (optional)', exact: true })).toHaveValue('Jack D');
});

test('a screenshot is shrunk on the device and signed as the post’s one verified image', async ({ page }, info) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  const seen = await fixture(page, { wallet: true });
  const form = await openComposer(page, 'x.com/jack/status/20');
  const box = option(form);
  await box.getByRole('checkbox', { name: 'Snapshot this tweet' }).check();
  await expect(box.getByRole('textbox', { name: 'Tweet text', exact: true })).toHaveValue('just setting up my twttr');
  await box.getByRole('checkbox', { name: 'Keep the tweet text' }).uncheck();
  await expect(box.getByRole('textbox', { name: 'Tweet text', exact: true })).toHaveCount(0);
  await expect(box.getByRole('textbox', { name: 'Display name (optional)', exact: true })).toHaveValue('jack');
  await expect(box).toContainText('Add the tweet text or a screenshot');
  await expect(form.getByRole('button', { name: 'Post', exact: true })).toBeDisabled();
  const png = await screenshotPng(page);
  await box.locator('input[type=file]').setInputFiles({ name: 'Screenshot 2026-12-19.png', mimeType: 'image/png', buffer: png });
  const result = box.getByTestId('boost-tweet-shot');
  await expect(result).toContainText('560 × 310 px');
  await expect(result).toContainText(/About [\d,]+ proofs of miner fee at 1 proofs\/vB/u);
  await expect(form.locator('.boost-post-attachment-selected')).toContainText('tweet-20.webp');
  await expect(box.getByTestId('tweet-snapshot-card')).toContainText('poster’s screenshot of this tweet');
  await box.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('composer-shot.png') });
  await form.getByRole('button', { name: 'Post', exact: true }).click();
  const payloads = await signedPayloads(page);
  const signed = postJson(payloads), bytes = attachmentBytes(payloads);
  // The name stays because its field stays visible and editable without the text.
  expect(signed.tweet).toEqual({ id: '20', handle: 'jack', name: 'jack', shot: true });
  expect(signed.media).toEqual({ mime: 'image/webp', name: 'tweet-20.webp', size: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'), source: 'same-tx-pwm1-attachment' });
  expect(bytes.subarray(0, 4).toString('latin1')).toBe('RIFF');
  expect(bytes.subarray(8, 12).toString('latin1')).toBe('WEBP');
  expect(bytes.length).toBeLessThanOrEqual(15_000);
  expect(bytes.length).toBeLessThan(png.length);
  expect(seen.writes).toEqual([]);
  // Removing the image removes the claim; the post is held until one of the two is back.
  await result.getByRole('button', { name: 'Remove screenshot' }).click();
  await expect(form.locator('.boost-post-attachment-selected')).toHaveCount(0);
  await expect(box).toContainText('Add the tweet text or a screenshot');
});

test('text and screenshot together, pasted image, and a second tweet starting the draft over', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  const other = { id: '1585841080431321088', handle: 'elonmusk', text: 'the bird is freed' };
  const seen = await fixture(page, { wallet: true, preview: id => ({ status: 'ok', tweet: id === '20' ? jack : other }) });
  const form = await openComposer(page, 'https://twitter.com/jack/status/20');
  const box = option(form);
  await box.getByRole('checkbox', { name: 'Snapshot this tweet' }).check();
  await expect(box.getByRole('textbox', { name: 'Tweet text', exact: true })).toHaveValue('just setting up my twttr');
  const png = await screenshotPng(page);
  await box.getByRole('textbox', { name: 'Tweet text', exact: true }).evaluate((element, base64) => {
    const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
    const data = new DataTransfer();
    data.items.add(new File([bytes], 'image.png', { type: 'image/png' }));
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, png.toString('base64'));
  await expect(box.getByTestId('boost-tweet-shot')).toBeVisible();
  await form.getByRole('button', { name: 'Post', exact: true }).click();
  const signed = postJson(await signedPayloads(page));
  expect(signed.tweet).toEqual({ ...jack, shot: true });
  expect(signed.media.name).toBe('tweet-20.webp');
  // Another tweet's link: the old text and the old tweet's screenshot both go.
  await form.getByRole('textbox', { name: 'Boost text', exact: true }).fill('https://x.com/elonmusk/status/1585841080431321088');
  await expect(box.getByRole('textbox', { name: 'Tweet text', exact: true })).toHaveValue('the bird is freed');
  await expect(box.getByRole('textbox', { name: 'Handle', exact: true })).toHaveValue('elonmusk');
  await expect(box.getByTestId('boost-tweet-shot')).toHaveCount(0);
  await expect(form.locator('.boost-post-attachment-selected')).toHaveCount(0);
  expect(seen.previews).toEqual(['20', '1585841080431321088']);
  expect(seen.writes).toEqual([]);
});

test('a tweet X does not return is entered by hand; another attached file blocks the screenshot', async ({ page }, info) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  const seen = await fixture(page, { wallet: true, preview: { status: 'unavailable', reason: 'not-found' } });
  const form = await openComposer(page, 'gone https://x.com/i/status/1585841080431321088');
  const box = option(form);
  await box.getByRole('checkbox', { name: 'Snapshot this tweet' }).check();
  await expect(box).toContainText('X did not return this tweet');
  await expect(box.getByRole('textbox', { name: 'Handle', exact: true })).toHaveValue('');
  await expect(box.getByRole('textbox', { name: 'Tweet text', exact: true })).toHaveValue('');
  await expect(box).toContainText('Enter the tweet’s handle');
  await expect(form.getByRole('button', { name: 'Post', exact: true })).toBeDisabled();
  await box.getByRole('textbox', { name: 'Handle', exact: true }).fill('@someone');
  await expect(box).toContainText('Add the tweet text or a screenshot');
  await box.getByRole('textbox', { name: 'Tweet text', exact: true }).fill('typed from memory');
  await expect(box.getByTestId('tweet-snapshot-card').locator('blockquote')).toHaveText('typed from memory');
  await form.locator('.boost-post-attachment input[type=file]').first().setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('other file') });
  await expect(box).toContainText('This Boost already has a file attached');
  await expect(box.locator('input[type=file]')).toBeDisabled();
  await box.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('composer-manual.png') });
  await form.getByRole('button', { name: 'Post', exact: true }).click();
  const signed = postJson(await signedPayloads(page));
  expect(signed.tweet).toEqual({ id: '1585841080431321088', handle: 'someone', text: 'typed from memory' });
  expect(signed.media.name).toBe('notes.txt');
  expect(seen.writes).toEqual([]);
});

for (const [label, preview] of [['no snapshot route', 404], ['an unrecognized answer', { ok: true }]]) {
  test(`a node with ${label} is never sent a snapshot`, async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 900 });
    const seen = await fixture(page, { wallet: true, preview });
    const form = await openComposer(page, 'Keep https://x.com/jack/status/20');
    const box = option(form);
    await box.getByRole('checkbox', { name: 'Snapshot this tweet' }).check();
    await expect(box).toContainText('Tweet snapshots are not available on this node yet');
    await expect(box.getByRole('checkbox', { name: 'Snapshot this tweet' })).toBeDisabled();
    await expect(box.getByRole('checkbox', { name: 'Snapshot this tweet' })).not.toBeChecked();
    await expect(box.getByRole('textbox', { name: 'Tweet text', exact: true })).toHaveCount(0);
    await form.getByRole('button', { name: 'Post', exact: true }).click();
    expect(postJson(await signedPayloads(page))).toEqual({ v: 1, text: 'Keep https://x.com/jack/status/20', proofSignalSats: 546 });
    expect(seen.writes).toEqual([]);
  });
}

test('rate-limited lookups still allow a typed copy, and a post without the option carries no snapshot', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  const seen = await fixture(page, { wallet: true, preview: 429 });
  const form = await openComposer(page, 'https://x.com/jack/status/20');
  const box = option(form);
  await form.getByRole('button', { name: 'Post', exact: true }).click();
  expect(postJson(await signedPayloads(page))).toEqual({ v: 1, text: 'https://x.com/jack/status/20', proofSignalSats: 546 });
  expect(seen.previews).toEqual([]);
  await box.getByRole('checkbox', { name: 'Snapshot this tweet' }).check();
  await expect(box).toContainText('Too many lookups right now');
  await expect(box.getByRole('textbox', { name: 'Handle', exact: true })).toHaveValue('jack');
  await box.getByRole('textbox', { name: 'Tweet text', exact: true }).fill('typed while limited');
  await expect(box.getByTestId('tweet-snapshot-card')).toContainText('typed while limited');
  await expect(form.getByRole('button', { name: 'Post', exact: true })).toBeEnabled();
});

for (const theme of ['light', 'dark']) {
  test(`mobile composer keeps the snapshot option usable at 320px: ${theme}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const seen = await fixture(page, { theme, wallet: true });
    await page.goto('/?boost=1');
    await page.getByRole('button', { name: 'Connect UniSat', exact: true }).click();
    await page.getByRole('button', { name: 'Create Boost', exact: true }).click();
    const form = composer(page);
    await expect(option(form)).toHaveCount(0);
    await form.getByRole('textbox', { name: 'Boost text', exact: true }).fill('https://x.com/jack/status/20');
    const box = option(form);
    const toggle = box.locator('label', { hasText: 'Snapshot this tweet' });
    await toggle.scrollIntoViewIfNeeded();
    expect((await toggle.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await box.getByRole('checkbox', { name: 'Snapshot this tweet' }).check();
    await expect(box.getByRole('textbox', { name: 'Tweet text', exact: true })).toHaveValue('just setting up my twttr');
    await box.locator('input[type=file]').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: await screenshotPng(page) });
    await expect(box.getByTestId('boost-tweet-shot')).toBeVisible();
    for (const control of [box.getByRole('button', { name: 'Load from X again' }), box.getByRole('button', { name: 'Remove screenshot' }),
      box.locator('.attachment-picker')]) expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(44);
    const inset = await box.getByRole('textbox', { name: 'Tweet text', exact: true }).evaluate(element => {
      const style = getComputedStyle(element); return [parseFloat(style.paddingLeft), parseFloat(style.paddingTop), parseFloat(style.fontSize)];
    });
    expect(inset[0]).toBeGreaterThanOrEqual(12); expect(inset[1]).toBeGreaterThanOrEqual(8); expect(inset[2]).toBeGreaterThanOrEqual(16);
    expect(await form.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
    await noOverflow(page);
    await box.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('mobile-option.png') });
    const submit = form.getByRole('button', { name: 'Post', exact: true });
    await box.getByRole('textbox', { name: 'Tweet text', exact: true }).fill('edited by the poster');
    await submit.scrollIntoViewIfNeeded(); await expect(submit).toBeInViewport(); await expect(submit).toBeEnabled();
    // Dismissal keeps the snapshot draft with the rest of the Boost draft.
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Create Boost', exact: true }).click();
    await expect(box.getByRole('checkbox', { name: 'Snapshot this tweet' })).toBeChecked();
    await expect(box.getByTestId('boost-tweet-shot')).toBeVisible();
    await expect(box.getByRole('textbox', { name: 'Tweet text', exact: true })).toHaveValue('edited by the poster');
    expect(seen.previews).toEqual(['20']);
  });

  test(`Computer Boost offers the same snapshot option: ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const seen = await fixture(page, { theme, wallet: true, layout: theme === 'light' ? 'focus' : 'desktop' });
    await page.goto('/?folder=boost');
    await page.getByRole('button', { name: 'Connect UniSat', exact: true }).first().click();
    await page.getByRole('button', { name: 'Review Boost', exact: true }).click();
    const form = composer(page);
    await form.getByRole('textbox', { name: 'Boost text', exact: true }).fill('https://x.com/jack/status/20');
    const box = option(form);
    await box.getByRole('checkbox', { name: 'Snapshot this tweet' }).check();
    await expect(box.getByRole('textbox', { name: 'Tweet text', exact: true })).toHaveValue('just setting up my twttr');
    await form.getByRole('button', { name: 'Post', exact: true }).click();
    expect(postJson(await signedPayloads(page)).tweet).toEqual(jack);
    expect(seen.writes).toEqual([]);
  });
}
