// The wallet-scoped credit answer and the ID registry answer that Boost needs
// before it can choose payment coins, here for a wallet with no listings.
export const verifiedReservations = {
  network: "livenet", authoritativeWallet: true, walletScoped: true, summaryOnly: true,
  source: "proof-indexer-wallet-token-overlay+proof-indexer-wallet-address-state", records: [], listings: [],
};
export const reservationReadPath = (path) => path === "/api/v1/token" || path === "/api/v1/registry";
export const reservationResponse = (path) => path === "/api/v1/registry"
  ? { network: "livenet", records: [], listings: [] } : verifiedReservations;
