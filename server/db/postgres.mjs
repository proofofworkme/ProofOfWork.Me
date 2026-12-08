import pg from "pg";

const { Pool } = pg;

export function proofIndexDatabaseUrl(env = process.env) {
  return String(
    env.POW_INDEX_DATABASE_URL ??
      env.PROOF_INDEX_DATABASE_URL ??
      env.DATABASE_URL ??
      "",
  ).trim();
}

export function proofIndexDatabaseConfigured(env = process.env) {
  return Boolean(proofIndexDatabaseUrl(env));
}

export function createProofIndexPool(options = {}) {
  const env = options.env ?? process.env;
  const connectionString = options.connectionString ?? proofIndexDatabaseUrl(env);

  if (!connectionString) {
    throw new Error(
      "POW_INDEX_DATABASE_URL, PROOF_INDEX_DATABASE_URL, or DATABASE_URL is required.",
    );
  }

  const pool = new Pool({
    application_name: String(env.POW_INDEX_DB_APP_NAME ?? "proof-indexer"),
    connectionString,
    connectionTimeoutMillis: Number(env.POW_INDEX_DB_CONNECT_TIMEOUT_MS ?? 10_000),
    idleTimeoutMillis: Number(env.POW_INDEX_DB_IDLE_TIMEOUT_MS ?? 30_000),
    max: Number(env.POW_INDEX_DB_POOL_MAX ?? 4),
    options: "-c search_path=pg_catalog,\\ pg_temp",
    statement_timeout: Number(env.POW_INDEX_DB_STATEMENT_TIMEOUT_MS ?? 120_000),
  });
  // pg removes a failed idle client before emitting this event. Handling it
  // keeps a transient database interruption from terminating the process;
  // subsequent acquisitions reconnect, while active query failures still reject.
  const logClientError = (event, error) => {
    const code = String(error?.code ?? "");
    console.error(JSON.stringify({
      service: "proof-index-database",
      event,
      code: /^[A-Z0-9]{5}$/u.test(code) ? code : "UNKNOWN",
    }));
  };
  pool.on("error", (error) => logClientError("idle-client-error", error));
  // pg listens for connection errors only while a client is idle. A client
  // that is checked out when the database drops it would otherwise emit an
  // unhandled error and terminate the process. Its holder's next query still
  // rejects, and pg discards the broken client when it is released.
  const checkedOut = new WeakSet();
  pool.on("acquire", (client) => checkedOut.add(client));
  pool.on("release", (_error, client) => checkedOut.delete(client));
  pool.on("connect", (client) => {
    client.on("error", (error) => {
      if (checkedOut.has(client)) logClientError("active-client-error", error);
    });
  });
  return pool;
}

export async function withProofIndexClient(callback, options = {}) {
  const pool = options.pool ?? createProofIndexPool(options);
  const shouldEndPool = !options.pool;
  const client = await pool.connect();

  try {
    return await callback(client, pool);
  } finally {
    client.release();
    if (shouldEndPool) {
      await pool.end();
    }
  }
}
