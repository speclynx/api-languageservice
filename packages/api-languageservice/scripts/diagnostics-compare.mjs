/**
 * Compares two snapshots written by diagnostics-snapshot.mjs, the merge base's and the change's,
 * for the built-in diagnostics check (scripts/check-built-in-diagnostics.sh).
 *
 *   node diagnostics-compare.mjs <base.jsonl> <head.jsonl> [--expected <entry.json>]... [--write-observed <file>]
 *
 * Built-in diagnostics change only on purpose. A change that alters them adds an expected-delta
 * entry (see test/expected-diagnostic-deltas/README.md); the check passes it the entries the
 * change adds. The comparison passes when the differences it observes are exactly the ones those
 * entries list: nothing unlisted changed, and nothing listed failed to change.
 *
 * Per fixture it compares three things. The diagnostics, by content with object keys sorted, so
 * a change that only builds a diagnostic's object in another order shows no difference: those
 * that disappear, those that appear, and whether the ones on both sides come in another order.
 * The error, when validation failed. And what the service logged, which is where a rule whose
 * function throws leaves its only trace.
 *
 * --write-observed writes the observed differences in the entry format, with a reason to fill
 * in, so that an intended change can start its entry from what the check saw.
 */
import fs from 'node:fs';

const usage =
  'usage: node diagnostics-compare.mjs <base.jsonl> <head.jsonl> [--expected <entry.json>]... [--write-observed <file>]';
const positional = [];
const expectedPaths = [];
let observedPath;
const args = process.argv.slice(2);
for (let index = 0; index < args.length; index += 1) {
  if (args[index] === '--expected') expectedPaths.push(args[(index += 1)]);
  else if (args[index] === '--write-observed') observedPath = args[(index += 1)];
  else positional.push(args[index]);
}
const [basePath, headPath] = positional;
if (!basePath || !headPath || positional.length > 2 || expectedPaths.includes(undefined)) {
  console.error(usage);
  process.exit(2);
}

const sortedKeys = (value) => {
  if (Array.isArray(value)) return value.map(sortedKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortedKeys(value[key])]),
    );
  }
  return value;
};
const canonical = (value) => JSON.stringify(sortedKeys(value));

const readSnapshot = (snapshotPath) =>
  new Map(
    fs
      .readFileSync(snapshotPath, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
      .map((record) => [record.file, record]),
  );

// The items of `from` that `to` lacks, counting duplicates, in `from`'s order.
const multisetDifference = (from, to) => {
  const remaining = new Map();
  for (const key of to.map(canonical)) remaining.set(key, (remaining.get(key) ?? 0) + 1);
  return from.filter((item) => {
    const key = canonical(item);
    const count = remaining.get(key) ?? 0;
    if (count === 0) return true;
    remaining.set(key, count - 1);
    return false;
  });
};
const sameMultiset = (left, right) =>
  left.length === right.length && multisetDifference(left, right).length === 0;

const base = readSnapshot(basePath);
const head = readSnapshot(headPath);

const observed = new Map();
const failures = [];
for (const file of new Set([...base.keys(), ...head.keys()])) {
  const baseRecord = base.get(file);
  const headRecord = head.get(file);
  if (!baseRecord || !headRecord) {
    failures.push(`${file}: only in the ${baseRecord ? 'base' : 'head'} snapshot`);
    continue;
  }
  const baseDiagnostics = baseRecord.diagnostics ?? [];
  const headDiagnostics = headRecord.diagnostics ?? [];
  const removed = multisetDifference(baseDiagnostics, headDiagnostics);
  const added = multisetDifference(headDiagnostics, baseDiagnostics);
  // the diagnostics both sides share, each side in its own order
  const baseKept = multisetDifference(baseDiagnostics, removed);
  const headKept = multisetDifference(headDiagnostics, added);
  const delta = {};
  if (removed.length > 0) delta.removed = removed;
  if (added.length > 0) delta.added = added;
  if (canonical(baseKept) !== canonical(headKept)) delta.reordered = true;
  if ((baseRecord.error ?? null) !== (headRecord.error ?? null))
    delta.error = headRecord.error ?? null;
  if (canonical(baseRecord.logged ?? []) !== canonical(headRecord.logged ?? [])) {
    delta.logged = headRecord.logged ?? [];
  }
  if (Object.keys(delta).length > 0) observed.set(file, delta);
}

const entryKeys = new Set(['reason', 'fixtures']);
const fixtureKeys = new Set(['removed', 'added', 'reordered', 'error', 'logged']);
const expected = new Map();
for (const expectedPath of expectedPaths) {
  const entry = JSON.parse(fs.readFileSync(expectedPath, 'utf8'));
  const problems = [];
  const reason = typeof entry.reason === 'string' ? entry.reason.trim() : '';
  if (reason === '' || reason.startsWith('TODO')) {
    problems.push(
      'it needs a reason (an issue or defect id, a decision, or a migration-guide entry)',
    );
  }
  const unknownKeys = Object.keys(entry).filter((key) => !entryKeys.has(key));
  if (unknownKeys.length > 0) problems.push(`unknown keys ${unknownKeys.join(', ')}`);
  const fixtures = entry.fixtures && typeof entry.fixtures === 'object' ? entry.fixtures : {};
  if (Object.keys(fixtures).length === 0) problems.push('it lists no fixture');
  for (const [file, delta] of Object.entries(fixtures)) {
    const unknownFixtureKeys = Object.keys(delta ?? {}).filter((key) => !fixtureKeys.has(key));
    if (unknownFixtureKeys.length > 0 || Object.keys(delta ?? {}).length === 0) {
      problems.push(
        `${file} needs one or more of ${[...fixtureKeys].join(', ')}, and nothing else`,
      );
      continue;
    }
    if (expected.has(file)) {
      problems.push(`${file} is listed by more than one new entry`);
      continue;
    }
    expected.set(file, delta);
  }
  if (problems.length > 0) failures.push(`${expectedPath}: ${problems.join('; ')}`);
}

const matches = (delta, listed) =>
  sameMultiset(delta.removed ?? [], listed.removed ?? []) &&
  sameMultiset(delta.added ?? [], listed.added ?? []) &&
  Boolean(delta.reordered) === (listed.reordered === true) &&
  'error' in delta === 'error' in listed &&
  (!('error' in delta) || delta.error === listed.error) &&
  'logged' in delta === 'logged' in listed &&
  (!('logged' in delta) || canonical(delta.logged) === canonical(listed.logged));

const describe = (diagnostic) => {
  const start = diagnostic.range?.start ?? {};
  return `[${diagnostic.code}] ${start.line}:${start.character} ${String(diagnostic.message).slice(0, 100)}`;
};
const describeDelta = (delta) => [
  ...(delta.removed ?? []).map((diagnostic) => `    - ${describe(diagnostic)}`),
  ...(delta.added ?? []).map((diagnostic) => `    + ${describe(diagnostic)}`),
  ...(delta.reordered ? ['    the diagnostics on both sides come in another order'] : []),
  ...('error' in delta ? [`    validation error now: ${delta.error ?? 'none'}`] : []),
  ...('logged' in delta
    ? [
        `    logged now: ${delta.logged.length === 0 ? 'nothing' : delta.logged.join(' | ').slice(0, 300)}`,
      ]
    : []),
];

let approved = 0;
for (const [file, delta] of observed) {
  const listed = expected.get(file);
  if (listed && matches(delta, listed)) {
    approved += 1;
  } else {
    const verdict = listed ? 'not as its entry lists' : 'and no entry lists it';
    failures.push([`${file}: changed, ${verdict}`, ...describeDelta(delta)].join('\n'));
  }
}
for (const file of expected.keys()) {
  if (!observed.has(file)) failures.push(`${file}: an entry lists a change that did not happen`);
}

const totalDiagnostics = (snapshot) =>
  [...snapshot.values()].reduce((sum, record) => sum + (record.diagnostics?.length ?? 0), 0);

if (observedPath) {
  fs.writeFileSync(
    observedPath,
    `${JSON.stringify({ reason: 'TODO: the issue or defect id, decision or migration-guide entry this change carries out', fixtures: Object.fromEntries(observed) }, null, 2)}\n`,
  );
}

console.log(`fixtures: base ${base.size}, head ${head.size}`);
console.log(`diagnostics: base ${totalDiagnostics(base)}, head ${totalDiagnostics(head)}`);
const entryWord = expectedPaths.length === 1 ? 'entry' : 'entries';
console.log(
  `changed fixtures: ${observed.size}, of which listed by the ${expectedPaths.length} new expected-delta ${entryWord}: ${approved}`,
);
const maxShown = 30;
for (const failure of failures.slice(0, maxShown)) console.log(failure);
if (failures.length > maxShown) console.log(`… and ${failures.length - maxShown} more`);
if (observedPath && observed.size > 0)
  console.log(`observed differences written to ${observedPath}`);
console.log(
  failures.length === 0
    ? 'built-in diagnostics: as expected'
    : 'built-in diagnostics: unexpected differences',
);
process.exit(failures.length === 0 ? 0 : 1);
