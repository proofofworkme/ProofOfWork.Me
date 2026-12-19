// Boost txids whose tweet snapshot this node's Boost API withholds.
// First-party reader policy, not protocol state: the Boost, its chain bytes,
// Log, Search and independent readers are unaffected. Hiding is not deletion.
//
// One entry per Boost:
//   { txid: "<64 lowercase hex>", hiddenAt: "YYYY-MM-DD", reason: "copyright" | "privacy" | "legal" | "other" }
//
// A change takes effect when this file is installed on the node and the API
// restarts. A malformed list stops the API from starting, so the install is
// restored instead of a hidden snapshot being served again.
export const BOOST_TWEET_HIDE_LIST = [];
