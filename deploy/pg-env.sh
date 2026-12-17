# Sourced by backup.sh and restore.sh. Turns a postgresql:// URL into the libpq environment
# variables (PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE), so the password never appears on a
# command line or in output. PGDATABASE itself does NOT accept a URL, hence this helper.
# Usage: pg_env_from_url "$URL" [database-name-override]
pg_env_from_url() {
  local out
  out="$(PG_URL="$1" PG_DB="${2:-}" node -e '
    const u = new URL(process.env.PG_URL);
    const q = (s) => "\x27" + String(s).replace(/\x27/g, "\x27\\\x27\x27") + "\x27";
    const db = process.env.PG_DB || decodeURIComponent(u.pathname.replace(/^\//, ""));
    const sslmode = u.searchParams.get("sslmode");
    console.log(["PGHOST=" + q(u.hostname.replace(/^\[|\]$/g, "")), "PGPORT=" + q(u.port || 5432),
      "PGUSER=" + q(decodeURIComponent(u.username)), "PGPASSWORD=" + q(decodeURIComponent(u.password)),
      "PGDATABASE=" + q(db), sslmode ? "PGSSLMODE=" + q(sslmode) : ""].filter(Boolean).map((l) => "export " + l).join("\n"));
  ')" || return 1
  eval "$out"
}
