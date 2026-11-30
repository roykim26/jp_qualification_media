import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const sql = await readFile(
  new URL('../fixtures/ci/approved-facts.sql', import.meta.url),
  'utf8',
);
assert.match(sql, /^-- Generated sanitized CI fixture\./);
const factInserts = (sql.match(/INSERT INTO facts /g) ?? []).length;
const candidateInserts = (sql.match(/INSERT INTO candidate_facts /g) ?? [])
  .length;
const revisionInserts = (sql.match(/INSERT INTO fact_revisions /g) ?? [])
  .length;
const snapshotInserts = (sql.match(/INSERT INTO snapshots /g) ?? []).length;
// The fixture is generated from the database, so exact counts grow with each
// qualification batch. Assert the structural invariants instead of pinning a
// stale total: every fact has exactly one candidate and one revision, and the
// fixture never shrinks below the P1 snapshot size.
assert.equal(
  candidateInserts,
  factInserts,
  'candidate_facts and facts counts diverged',
);
assert.equal(
  revisionInserts,
  factInserts,
  'fact_revisions and facts counts diverged',
);
assert.ok(factInserts >= 1815, `fixture shrank to ${factInserts} facts`);
assert.ok(
  snapshotInserts >= 47,
  `fixture shrank to ${snapshotInserts} snapshots`,
);
// The export must keep the payment_method dimension column. The concrete
// values (convenience_store / pay_easy) were only carried by the two takken
// payment_deadline_rule facts, superseded by owner decision 2026-11-26
// (到期下架), so asserting the values would pin the fixture to those rows.
const candidateColumns = sql
  .match(/INSERT INTO candidate_facts \(([^)]*)\) VALUES/)?.[1]
  ?.split(',');
for (const dimension of ['payment_method', 'exam_session']) {
  assert.ok(
    candidateColumns?.includes(dimension),
    `fixture lost the ${dimension} dimension column`,
  );
}
for (const forbidden of [
  'local-reviewer',
  'AppData',
  'var/official-snapshots',
  'E:\\',
  'C:\\',
  'INSERT INTO reviews',
]) {
  assert.equal(
    sql.includes(forbidden),
    false,
    `fixture contains forbidden value: ${forbidden}`,
  );
}
assert.equal(
  /,true,'2026-01-01T00:00:00\.000Z'::timestamptz\)/.test(sql),
  false,
  'fixture contains synthetic=true rows',
);
console.log('Sanitized CI fixture structure verified.');
