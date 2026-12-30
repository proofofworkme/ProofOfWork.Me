import assert from "node:assert/strict";
import { test } from "node:test";
import { addressesInSmallLetters } from "./typedAddress.mjs";

const SMALL = {
  segwit: "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4",
  script: "bc1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3qccfmv3",
  taproot: "bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0",
  testnet: "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx",
};

test("an address typed in capitals gets its small letters", () => {
  for (const address of Object.values(SMALL)) {
    assert.equal(addressesInSmallLetters(address.toUpperCase()), address);
    assert.equal(addressesInSmallLetters(address), address, "small letters stay");
    assert.equal(addressesInSmallLetters(`  ${address.toUpperCase()}\n`), `  ${address}\n`, "the text around it stays");
  }
});

test("each address in a list is corrected on its own", () => {
  const legacy = "1BoatSLRHtKNngkdXEeobR76b53LETtpyT";
  assert.equal(
    addressesInSmallLetters(`Alice, ${SMALL.segwit.toUpperCase()}; ${legacy}\n${SMALL.taproot.toUpperCase()} 2.5`),
    `Alice, ${SMALL.segwit}; ${legacy}\n${SMALL.taproot} 2.5`,
  );
});

test("everything else stays exactly as typed", () => {
  for (const text of [
    "", " ", "BC1", "BC1Q", "TB1", "alice", "ALICE@proofofwork.me", "BC1ALICE", "3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy", "1BoatSLRHtKNngkdXEeobR76b53LETtpyT",
    SMALL.segwit.toUpperCase().slice(0, -1), // still being typed
    `${SMALL.segwit.toUpperCase().slice(0, -1)}5`, // wrong checksum
    `B${SMALL.segwit.slice(1)}`, // a mix, which every address check refuses
    `X${SMALL.segwit.toUpperCase()}`, `${SMALL.segwit.toUpperCase()}X`, // part of a longer word
    "LTC1QW508D6QEJXTDG4Y5R3ZARVARY0C5XW7KGMN4N9", // another chain
  ]) assert.equal(addressesInSmallLetters(text), text);
});
