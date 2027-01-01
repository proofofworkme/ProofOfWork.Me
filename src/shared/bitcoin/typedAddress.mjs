import { address as bitcoinAddress } from "bitcoinjs-lib";

const IN_CAPITALS = /^(?:BC|TB)1[02-9AC-HJ-NP-Z]{6,87}$/u;

/**
 * Records name an address by its exact text, and wallets use small letters. So every complete bech32
 * address in the text that is written all in capitals gets its small letters. Everything else stays.
 */
export function addressesInSmallLetters(text) {
  return text.replace(/[0-9A-Za-z]+/gu, (word) => {
    if (!IN_CAPITALS.test(word)) return word;
    try {
      bitcoinAddress.fromBech32(word);
      return word.toLowerCase();
    } catch {
      return word;
    }
  });
}
