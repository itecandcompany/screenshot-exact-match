#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT
mock_bin="$tmp_dir/bin"
mkdir -p "$mock_bin"
touch "$tmp_dir/psql-called"
rm "$tmp_dir/psql-called"

cat > "$mock_bin/psql" <<'MOCK'
#!/usr/bin/env bash
touch "$PSQL_MARKER"
printf '%s\n' "$@" > "$PSQL_ARGS_MARKER"
printf '%s\n' "${PGCONNECT_TIMEOUT-unset}" > "$PSQL_TIMEOUT_MARKER"
exit 0
MOCK
chmod +x "$mock_bin/psql"

expect_rejected() {
  local label="$1"
  shift
  rm -f "$tmp_dir/psql-called"
  if env -i \
    PATH="$mock_bin:/usr/bin:/bin" \
    PSQL_MARKER="$tmp_dir/psql-called" \
    PGPASSWORD=test \
    "$@" \
    bash "$repo_root/scripts/verify-nextdoor-plus-migrations.sh" \
    >"$tmp_dir/stdout" 2>"$tmp_dir/stderr"; then
    echo "Expected unsafe configuration to be rejected: $label" >&2
    exit 1
  fi
  if [[ -e "$tmp_dir/psql-called" ]]; then
    echo "Unsafe configuration reached psql: $label" >&2
    exit 1
  fi
  printf 'Rejected before database connection: %s\n' "$label"
}

expect_rejected "comma-separated PGHOST fallback" PGHOST='127.0.0.1,db.example.com'
expect_rejected "non-loopback PGHOST" PGHOST='127.0.0.2'
expect_rejected "remote PGHOSTADDR" PGHOST=127.0.0.1 PGHOSTADDR=203.0.113.10
expect_rejected "wrong database name" PGHOST=127.0.0.1 PGDATABASE=postgres
expect_rejected "invalid port" PGHOST=127.0.0.1 PGPORT=70000

rm -f "$tmp_dir/psql-called"
if env -i PATH="$mock_bin:/usr/bin:/bin" PSQL_MARKER="$tmp_dir/psql-called" PGHOST=127.0.0.1 PGDATABASE=nextdoor_plus_test bash "$repo_root/scripts/verify-nextdoor-plus-migrations.sh" >"$tmp_dir/stdout" 2>"$tmp_dir/stderr"; then
  echo "Expected missing PGPASSWORD to be rejected." >&2
  exit 1
fi
if [[ -e "$tmp_dir/psql-called" ]]; then
  echo "Missing-password configuration reached psql." >&2
  exit 1
fi
printf 'Rejected before database connection: missing PGPASSWORD\n'

# A valid loopback target must reach the mocked client, and the runner must
# bound connection establishment using libpq's PGCONNECT_TIMEOUT setting.
rm -f "$tmp_dir/psql-called"
if ! env -i \
  PATH="$mock_bin:/usr/bin:/bin" \
  PSQL_MARKER="$tmp_dir/psql-called" \
  PSQL_ARGS_MARKER="$tmp_dir/psql-args" \
  PSQL_TIMEOUT_MARKER="$tmp_dir/psql-timeout" \
  PGHOST=localhost \
  PGDATABASE=nextdoor_plus_test \
  PGPASSWORD=test \
  bash "$repo_root/scripts/verify-nextdoor-plus-migrations.sh" \
  >"$tmp_dir/valid-stdout" 2>"$tmp_dir/valid-stderr"; then
  echo "Expected a valid loopback target to reach the mocked database client." >&2
  cat "$tmp_dir/valid-stderr" >&2
  exit 1
fi
if [[ ! -e "$tmp_dir/psql-called" ]]; then
  echo "Valid loopback configuration did not invoke the database client." >&2
  exit 1
fi
if [[ "$(cat "$tmp_dir/psql-timeout")" != "5" ]]; then
  echo "Migration runner did not enforce PGCONNECT_TIMEOUT=5." >&2
  exit 1
fi
if grep -Fq -- "--connect-timeout" "$tmp_dir/psql-args"; then
  echo "Migration runner passed an unsupported psql --connect-timeout option." >&2
  exit 1
fi
printf 'Accepted loopback target with bounded libpq connection timeout\n'


# IPv6 loopback is also a valid local-only destination. Exercise both the
# hostname and explicit address path so future guard edits cannot accidentally
# reject the PostgreSQL service's IPv6 listener or permit a remote fallback.
rm -f "$tmp_dir/psql-called"
if ! env -i \
  PATH="$mock_bin:/usr/bin:/bin" \
  PSQL_MARKER="$tmp_dir/psql-called" \
  PSQL_ARGS_MARKER="$tmp_dir/psql-args-ipv6" \
  PSQL_TIMEOUT_MARKER="$tmp_dir/psql-timeout-ipv6" \
  PGHOST=::1 \
  PGHOSTADDR=::1 \
  PGDATABASE=nextdoor_plus_test \
  PGPASSWORD=test \
  bash "$repo_root/scripts/verify-nextdoor-plus-migrations.sh" \
  >"$tmp_dir/ipv6-stdout" 2>"$tmp_dir/ipv6-stderr"; then
  echo "Expected an explicit IPv6 loopback target to reach the mocked database client." >&2
  cat "$tmp_dir/ipv6-stderr" >&2
  exit 1
fi
if [[ ! -e "$tmp_dir/psql-called" ]]; then
  echo "IPv6 loopback configuration did not invoke the database client." >&2
  exit 1
fi
if [[ "$(cat "$tmp_dir/psql-timeout-ipv6")" != "5" ]]; then
  echo "IPv6 loopback configuration did not retain PGCONNECT_TIMEOUT=5." >&2
  exit 1
fi
printf 'Accepted explicit IPv6 loopback target with bounded libpq connection timeout\\n'

echo "Nextdoor Plus migration target guard tests passed."
