import { useEffect, useId, useMemo, useState } from "react";
import { ArrowUpRight, Check, CircleAlert, Copy, RefreshCw } from "lucide-react";
import { AppHeader } from "../../shared/components/AppHeader";
import { SocialFooter } from "../../shared/components/SocialFooter";
import { explorerAddressUrl, explorerTxUrl } from "../../shared/bitcoin/networks";
import { createVisibleReadLoop } from "../../shared/api/useVisibleReadLoop";
import { MARKETPLACE_APP_URL, LOCAL_MARKETPLACE_APP_URL } from "../../app/appLinks";
import { appHref } from "../../app/routeRegistry";
import { dnsRegistryAddressForNetwork, registryAddressForNetwork } from "../../shared/protocol/idRegistry";
import { JOBS_WORK_REGISTRY_ADDRESS } from "../../shared/protocol/jobs.mjs";
import { WORK_AMO_BUY_BACK_BOOKS, WORK_AMO_BUY_BACK_REGISTRY_FEE_SATS } from "../../shared/protocol/workAmoBuyBack.mjs";
import { fillBasisPoints, rankBuyBack, type RankedBuyBack } from "./liquidityRanking.mjs";
import { fetchAddressActivity, fetchAddressBalance, fetchBook, fetchWorkFloorQ8, fetchWorkRegistryBalance,
  type AddressActivity, type AddressBalance, type BookFace, type BookRead } from "./liquidityApi";
import "./liquidity.css";

const REFRESH_MS = 120_000;
const WORK_SUBATOM_DECIMALS = 16;
/** WORK stays first: balances are read in reverse, so its slow read is last. */
const REGISTRIES = [
  { label: "WORK registry", detail: "work@proofofwork.me · WORK mints and AMO fees", address: JOBS_WORK_REGISTRY_ADDRESS },
  { label: "ID registry", detail: "ProofOfWork ID registrations and mutations", address: registryAddressForNetwork("livenet") },
  { label: "DNS registry", detail: "domains@proofofwork.me · .pow registrations and mutations", address: dnsRegistryAddressForNetwork("livenet") },
] as const;

/** The last verified read stays visible when a later refresh fails. */
type Part<T> = { value?: T; error?: string };
type State = {
  floorQ8: Part<bigint>;
  books: Record<BookFace, Part<BookRead>>;
  balances: Record<string, Part<AddressBalance>>;
  activity: Record<string, Part<AddressActivity[]>>;
};

const EMPTY: State = { floorQ8: {}, books: { 25000: {}, 250000: {}, 2500000: {} }, balances: {}, activity: {} };

function errorText(error: unknown) {
  return error instanceof Error && error.message ? error.message : "This read is temporarily unavailable.";
}
function settle<T>(previous: Part<T> | undefined, result: PromiseSettledResult<T>): Part<T> {
  return result.status === "fulfilled" ? { value: result.value } : { value: previous?.value, error: errorText(result.reason) };
}
function proofs(value: bigint | number) { return BigInt(value).toLocaleString("en-US"); }
function signedProofs(value: bigint) { return `${value > 0n ? "+" : value < 0n ? "−" : ""}${proofs(value < 0n ? -value : value)}`; }
function workAmount(subatoms: bigint) {
  const text = subatoms.toString().padStart(WORK_SUBATOM_DECIMALS + 1, "0");
  const fraction = text.slice(-WORK_SUBATOM_DECIMALS).replace(/0+$/u, "");
  return `${BigInt(text.slice(0, -WORK_SUBATOM_DECIMALS)).toLocaleString("en-US")}${fraction ? `.${fraction}` : ""}`;
}
/** Truncated to two decimals for reading; the exact rational stays in the title. */
function arbProofs({ numerator, denominator }: RankedBuyBack["arb"]) {
  const negative = numerator < 0n;
  const hundredths = (negative ? -numerator : numerator) * 100n / denominator;
  return `${negative ? "−" : ""}${(hundredths / 100n).toLocaleString("en-US")}.${(hundredths % 100n).toString().padStart(2, "0")}`;
}
function percent(basisPoints: number) { return `${(basisPoints / 100).toFixed(2)}%`; }

function CopyValue({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2_000);
    return () => clearTimeout(timer);
  }, [copied]);
  return <button type="button" className="liquidity-copy" aria-label={copied ? `${label} copied` : `Copy ${label}`}
    onClick={() => { void navigator.clipboard.writeText(value).then(() => setCopied(true), () => setCopied(false)); }}>
    {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
  </button>;
}

function Evidence({ value, label, href }: { value: string; label: string; href: string }) {
  return <span className="liquidity-evidence">
    <code>{value}</code>
    <CopyValue value={value} label={label} />
    <a href={href} target="_blank" rel="noreferrer" aria-label={`View ${label} on the explorer`}><ArrowUpRight size={16} aria-hidden="true" /></a>
  </span>;
}

function Stale({ error }: { error?: string }) {
  return error ? <p className="liquidity-stale" role="status"><CircleAlert size={15} aria-hidden="true" /> Showing the last verified read. {error}</p> : null;
}

function BookPanel({ face, address, funding, state }: { face: BookFace; address: string; funding: string; state: State }) {
  const titleId = useId();
  const book = state.books[face];
  const balance = state.balances[address] ?? {};
  const activity = state.activity[address] ?? {};
  const floorQ8 = state.floorQ8.value;
  // An empty book has nothing to rank, so it does not wait for the floor.
  const ranked = useMemo(() => !book.value ? undefined : !book.value.candidates.length ? []
    : floorQ8 !== undefined ? rankBuyBack(book.value.candidates, floorQ8) : undefined, [book.value, floorQ8]);
  const next = ranked?.[0];
  const tied = next ? ranked.filter((entry) => entry.listingBlockHeight === next.listingBlockHeight &&
    entry.arb.numerator === next.arb.numerator).length : 0;
  const target = next?.priceSats ?? BigInt(face);
  const fill = balance.value ? fillBasisPoints(balance.value.confirmedSats, target) : undefined;
  const allIn = target + BigInt(WORK_AMO_BUY_BACK_REGISTRY_FEE_SATS);

  return <section className="liquidity-book" aria-labelledby={titleId} data-testid={`liquidity-book-${face}`}>
    <header>
      <h2 id={titleId}>{proofs(face)}-proof book</h2>
      {book.value && <span className="liquidity-count">{book.value.sealedCount.toLocaleString("en-US")} sealed listing{book.value.sealedCount === 1 ? "" : "s"}</span>}
    </header>

    <h3>Buy-back address</h3>
    <Evidence value={address} label="buy-back address" href={explorerAddressUrl(address, "livenet")} />
    <p className="liquidity-muted">Funded by: {funding}.</p>

    <h3>Filled for the next listing</h3>
    {!balance.value && !balance.error && <p className="liquidity-muted" role="status">Reading the address balance…</p>}
    {!balance.value && balance.error && <p className="liquidity-unavailable" role="alert">Balance unavailable. {balance.error}</p>}
    {balance.value && fill !== undefined && <>
      <div className="liquidity-fill">
        <strong data-testid="liquidity-fill">{percent(fill)}</strong>
        <span>{proofs(balance.value.confirmedSats)} of {proofs(target)} proofs confirmed</span>
      </div>
      <progress max={10_000} value={fill} aria-label={`Confirmed balance toward the next ${proofs(face)}-proof listing`}>{percent(fill)}</progress>
      <dl className="liquidity-facts">
        <div><dt>Pending, not counted</dt><dd>{proofs(balance.value.pendingSats)} proofs</dd></div>
        <div><dt>Needed to buy</dt><dd>{proofs(allIn)} proofs plus the miner fee</dd></div>
      </dl>
      <p className="liquidity-muted">The buy pays the {proofs(target)}-proof price and a {proofs(WORK_AMO_BUY_BACK_REGISTRY_FEE_SATS)}-proof WORK registry fee.</p>
      <Stale error={balance.error} />
    </>}

    <h3>Next listing to fill</h3>
    {!ranked && !(book.value ? state.floorQ8 : book).error && <p className="liquidity-muted" role="status">Reading the oldest sealed listings…</p>}
    {!book.value && book.error && <p className="liquidity-unavailable" role="alert">Book unavailable. {book.error}</p>}
    {book.value && !ranked && state.floorQ8.error &&
      <p className="liquidity-unavailable" role="alert">The next listing needs the WORK floor to rank buyer arb. {state.floorQ8.error}</p>}
    {ranked && !next && book.value && <>
      <p className="liquidity-muted">{book.value.sealedCount ? "No sealed listing in this book is open to the buy-back address."
        : "No sealed listing is waiting in this book."}</p>
      <p className="liquidity-muted">Read at block {book.value.checkpoint.height.toLocaleString("en-US")}. {book.value.sealedCount
        ? "Listings that ended, end within a day or are reserved for another buyer are skipped." : "When a listing is signed, AMO checks whether this size is open."}</p>
      <Stale error={book.error} />
    </>}
    {next && book.value && <>
      <dl className="liquidity-facts is-next">
        <div className="is-wide"><dt>Seller address to fill</dt><dd><Evidence value={next.sellerAddress} label="seller address" href={explorerAddressUrl(next.sellerAddress, "livenet")} /></dd></div>
        <div className="is-wide"><dt>Listing</dt><dd><Evidence value={next.listingId} label="listing transaction" href={explorerTxUrl(next.listingId, "livenet")} /></dd></div>
        <div><dt>Listing block</dt><dd>{next.listingBlockHeight.toLocaleString("en-US")} · position {next.listingBlockIndex.toLocaleString("en-US")}</dd></div>
        <div><dt>Price</dt><dd>{proofs(next.priceSats)} proofs</dd></div>
        <div><dt>WORK received</dt><dd>{workAmount(next.amountSubatoms)} WORK</dd></div>
        <div><dt>Buyer arb</dt><dd data-testid="liquidity-arb" title={`${next.arb.numerator} / ${next.arb.denominator} proofs`}>{arbProofs(next.arb)} proofs</dd></div>
      </dl>
      {tied > 1 && <p className="liquidity-muted">{tied} listings open to the buy-back address share this block and buyer arb. The earliest of them in the block goes first.</p>}
      <p className="liquidity-muted">Read at block {book.value.checkpoint.height.toLocaleString("en-US")}. An open listing can be bought by anyone, or delisted by its seller, before the buy-back confirms.</p>
      <Stale error={book.error ?? state.floorQ8.error} />
    </>}

    <h3>Recent address activity</h3>
    {!activity.value && !activity.error && <p className="liquidity-muted" role="status">Reading recent transactions…</p>}
    {!activity.value && activity.error && <p className="liquidity-unavailable" role="alert">Activity unavailable. {activity.error}</p>}
    {activity.value?.length === 0 && <p className="liquidity-muted">No recent transactions.</p>}
    {activity.value && activity.value.length > 0 && <ul className="liquidity-activity">
      {activity.value.slice(0, 6).map((row) => <li key={row.txid}>
        <span className={row.netSats < 0n ? "is-out" : "is-in"}>{signedProofs(row.netSats)} proofs</span>
        <span>{row.confirmed ? row.blockHeight !== null ? `Block ${row.blockHeight.toLocaleString("en-US")}` : "Confirmed" : "Pending"}</span>
        <a href={explorerTxUrl(row.txid, "livenet")} target="_blank" rel="noreferrer" aria-label={`View transaction ${row.txid} on the explorer`}>
          <code>{row.txid.slice(0, 10)}…{row.txid.slice(-6)}</code><ArrowUpRight size={14} aria-hidden="true" /></a>
      </li>)}
    </ul>}
    <Stale error={activity.value ? activity.error : undefined} />
  </section>;
}

export default function LiquidityRoot() {
  const [state, setState] = useState<State>(EMPTY);
  const [reading, setReading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const titleId = useId();

  useEffect(() => createVisibleReadLoop(async (signal) => {
    setReading(true);
    /** Show one read as soon as it settles; a cancelled cycle changes nothing. */
    const show = async <T,>(read: Promise<T>, apply: (previous: State, result: PromiseSettledResult<T>) => State) => {
      const [result] = await Promise.allSettled([read]);
      if (!signal.aborted) setState((previous) => apply(previous, result));
    };
    const showBalance = (address: string) => show(
      address === JOBS_WORK_REGISTRY_ADDRESS ? fetchWorkRegistryBalance(signal) : fetchAddressBalance(address, signal), (previous, result) =>
      ({ ...previous, balances: { ...previous.balances, [address]: settle(previous.balances[address], result) } }));
    const showActivity = (address: string) => show(fetchAddressActivity(address, signal), (previous, result) =>
      ({ ...previous, activity: { ...previous.activity, [address]: settle(previous.activity[address], result) } }));
    const readAddresses = async () => {
      await Promise.all(WORK_AMO_BUY_BACK_BOOKS.flatMap(({ address }) => [showBalance(address), showActivity(address)]));
      // Address reads share one node connection, so a long history delays the
      // reads beside it. Registries wait for the buy-back addresses, and the
      // WORK registry goes last: its shared balance is usually ready, but a
      // refresh on the node still reads the longest history.
      for (const { address } of [...REGISTRIES].reverse()) {
        if (signal.aborted) return;
        await showBalance(address);
      }
    };
    await Promise.all([
      show(fetchWorkFloorQ8(signal), (previous, result) => ({ ...previous, floorQ8: settle(previous.floorQ8, result) })),
      ...WORK_AMO_BUY_BACK_BOOKS.map(({ unitFaceProofs: face }) => show(fetchBook(face, signal), (previous, result) =>
        ({ ...previous, books: { ...previous.books, [face]: settle(previous.books[face], result) } }))),
      readAddresses(),
    ]);
    if (signal.aborted) return;
    setReading(false);
  }, REFRESH_MS), [attempt]);

  const amoHref = appHref(MARKETPLACE_APP_URL, LOCAL_MARKETPLACE_APP_URL);
  return <div className="liquidity-app">
    <AppHeader title="ProofOfWork Liquidity" titleAs="span" subtitle="Buy-back, in the open." />
    <main className="liquidity-main" id="main-content" aria-labelledby={titleId}>
      <section className="liquidity-intro">
        <div>
          <h1 id={titleId}>WORK buy-back liquidity</h1>
          <p>Three addresses buy sealed WORK listings back from the AMO books. Each buys from the earliest listing block first, taking the highest buyer arb within it.</p>
        </div>
        <div className="liquidity-intro-actions">
          <span className="liquidity-public">Public · No wallet needed</span>
          <button type="button" className="secondary" disabled={reading} onClick={() => setAttempt((value) => value + 1)}>
            <RefreshCw size={16} aria-hidden="true" /> {reading ? "Reading…" : "Refresh"}</button>
        </div>
      </section>

      <ol className="liquidity-rule" aria-label="How the next listing is chosen">
        <li><strong>Earliest listing block</strong><span>The oldest confirmed, sealed listing in the book. Listings that ended, end within a day or are reserved for another buyer are skipped.</span></li>
        <li><strong>Highest buyer arb</strong><span>Floor value of the WORK received, minus the price.</span></li>
        <li><strong>Position in the block</strong><span>Breaks a tie between equal listings.</span></li>
      </ol>

      <div className="liquidity-books">
        {WORK_AMO_BUY_BACK_BOOKS.map((book) => <BookPanel key={book.unitFaceProofs} face={book.unitFaceProofs}
          address={book.address} funding={book.funding} state={state} />)}
      </div>

      <section className="liquidity-registries" aria-labelledby={`${titleId}-registries`}>
        <h2 id={`${titleId}-registries`}>Registry addresses</h2>
        <p className="liquidity-muted">Fees paid to each registry, shown as the balance not yet moved out of the address.</p>
        <ul>
          {REGISTRIES.map((registry) => {
            const balance = state.balances[registry.address] ?? {};
            return <li key={registry.address} data-testid="liquidity-registry">
              <div><strong>{registry.label}</strong><span className="liquidity-muted">{registry.detail}</span></div>
              <Evidence value={registry.address} label={`${registry.label} address`} href={explorerAddressUrl(registry.address, "livenet")} />
              <div className="liquidity-registry-balance">
                {balance.value ? <><strong>{proofs(balance.value.confirmedSats)} proofs</strong>
                  <span className="liquidity-muted">{proofs(balance.value.pendingSats)} pending{balance.value.height ? ` · read at block ${proofs(balance.value.height)}` : ""}</span></>
                  : balance.error ? <span className="liquidity-unavailable" role="alert">Balance unavailable</span>
                  : <span className="liquidity-muted" role="status">Reading…</span>}
              </div>
            </li>;
          })}
        </ul>
      </section>

      <p className="liquidity-note">This page is display only. It does not connect a wallet, sign, or buy. Buy-back is an operating practice of ProofOfWork.Me; the listings and sales themselves are ordinary AMO records. <a href={amoHref}>Open AMO <ArrowUpRight size={14} aria-hidden="true" /></a></p>
    </main>
    <SocialFooter compact />
  </div>;
}
