/**
 * Writes what the language service produces on each fixture, one JSON line per fixture, for the
 * built-in diagnostics check (scripts/check-built-in-diagnostics.sh): the diagnostics, an error
 * if validation failed, and whatever the service logged.
 *
 *   node diagnostics-snapshot.mjs --package <dir> --fixtures <dir> --output <file.jsonl>
 *     [--only <list file>] [--prefix <key prefix>] [--coverage <file.json>]
 *
 * --package is the package directory whose ES build is loaded: this package, or the same package
 * in a checkout of the merge base. It is loaded through its own exports map, as an ESM consumer
 * loads it, so the check can run this script, as the change under test has it, on both builds
 * over the same fixtures, and the two snapshots differ only by what the code does. --only limits
 * the run to the fixtures a file lists (paths relative to --fixtures, one per line), and --prefix
 * is put before each fixture's path in the output.
 *
 * JSON Schema validation, semantic validation, reference validation in its default (legacy) mode
 * and semantic linting are on, with every JSON Schema provider the build exports and better
 * errors. The ApiDOM reference modes are left out: they resolve external references. Diagnostics
 * are kept whole, except for the Date.now() suffix of reference codes (issue #71), which is
 * masked so that two runs compare equal.
 *
 * The fixtures of a directory holding a custom-metadata.js are validated with the rules and
 * functions that module exports added to the built-in ones, as a host adds rules with `given` to
 * `metadata.rules` and registers functions in `metadata.linterFunctions`: it exports `rules`, and
 * may export `linterFunctions`, each shaped as that setting. Since a change that edits or deletes
 * the module changes what the fixtures beside it test, --only listing it stands for every fixture
 * of its directory.
 *
 * With --coverage, the script also records what the fixtures exercise: which codes of the loaded
 * rules fire, and how often each branch of rule processing that shapes a diagnostic is taken. It
 * does so by observing each call of the validation service's processRule, without changing what
 * the call does. When that method moves or its arguments change, the script fails rather than
 * reporting nothing, and it fails as well when no fixture takes one of the branches.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const usage =
  'usage: node diagnostics-snapshot.mjs --package <dir> --fixtures <dir> --output <file.jsonl> [--only <list file>] [--prefix <key prefix>] [--coverage <file.json>]';
let options;
try {
  ({ values: options } = parseArgs({
    options: {
      package: { type: 'string' },
      fixtures: { type: 'string' },
      output: { type: 'string' },
      only: { type: 'string' },
      prefix: { type: 'string', default: '' },
      coverage: { type: 'string' },
    },
  }));
} catch (parseError) {
  console.error(`${parseError.message}\n${usage}`);
  process.exit(2);
}
if (!options.package || !options.fixtures || !options.output) {
  console.error(usage);
  process.exit(2);
}

const packageRoot = path.resolve(options.package);
const fixturesRoot = path.resolve(options.fixtures);
const coveragePath = options.coverage;
const importBuilt = (relativePath) =>
  import(pathToFileURL(path.join(packageRoot, relativePath)).href);
const packageManifest = JSON.parse(fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8'));
const importExport = (subpath) => importBuilt(packageManifest.exports[subpath].import.default);
const packageRequire = createRequire(path.join(packageRoot, 'package.json'));
const { TextDocument } = packageRequire('vscode-languageserver-textdocument');

const entryModule = await importExport('.');

const ruleFeatures = [
  'marker: key',
  'marker: value',
  'markerTarget',
  'data (quick fixes)',
  'conditions',
  'negate',
  'given (semantic)',
  'given (JSONPath)',
  'root element',
  'registered function',
  'missing target',
  'target on a non-object',
  'error caught and logged',
];
const featureCounts = new Map(
  ruleFeatures.map((feature) => [feature, { occurrences: 0, fixtures: new Set() }]),
);
const firedCodes = new Set();
const loggedMessages = [];
let currentFixture;
let observedCalls = 0;
let unexpectedCalls = 0;

const isRootElement = (element) => !element.parent || element.parent.element === 'parseResult';
const isObjectElement = (element) => typeof element.hasKey === 'function';
const hasKey = (element, key) => isObjectElement(element) && element.hasKey(key);

const countFeature = (feature) => {
  const counts = featureCounts.get(feature);
  counts.occurrences += 1;
  counts.fixtures.add(currentFixture);
};

if (coveragePath) {
  const { DefaultValidationService } = await importBuilt(
    'src/services/validation/validation-service.mjs',
  );
  const { standardLinterfunctionsMap } = await importBuilt(
    'src/services/validation/linter-functions.mjs',
  );
  const processRule = DefaultValidationService?.prototype?.processRule;
  const matchesTargetSpecs = DefaultValidationService?.matchesTargetSpecs;
  if (
    typeof processRule !== 'function' ||
    typeof matchesTargetSpecs !== 'function' ||
    !(standardLinterfunctionsMap instanceof Map)
  ) {
    throw new Error(
      'DefaultValidationService.prototype.processRule, matchesTargetSpecs or standardLinterfunctionsMap is gone: move the coverage hook to where rules are processed now',
    );
  }
  // Each count follows the branch rule processing takes, not only what the rule configures: a
  // value marker acts only on a present target, and a marker target only with a key marker, as
  // toDiagnostic (rule-result.ts) builds the range. A change there needs these counts revisited.
  DefaultValidationService.prototype.processRule = function observedProcessRule(...args) {
    const [rule, diagnostics, , , element, namespace, specVersion] = args;
    const argumentsAsExpected =
      rule !== null &&
      typeof rule === 'object' &&
      Array.isArray(diagnostics) &&
      typeof element?.element === 'string' &&
      typeof namespace === 'string';
    if (!argumentsAsExpected) {
      unexpectedCalls += 1;
      return processRule.apply(this, args);
    }
    observedCalls += 1;
    const diagnosticsBefore = diagnostics.length;
    const loggedBefore = loggedMessages.length;
    const result = processRule.apply(this, args);
    if (rule.target && matchesTargetSpecs(rule, namespace, specVersion)) {
      if (!isObjectElement(element)) countFeature('target on a non-object');
      else if (!element.hasKey(rule.target)) countFeature('missing target');
    }
    // processRule logs only from its catch: a function or a condition that threw
    if (loggedMessages.length > loggedBefore) countFeature('error caught and logged');
    if (diagnostics.length > diagnosticsBefore) {
      firedCodes.add(rule.code);
      if (rule.marker === 'key') countFeature('marker: key');
      if (rule.marker === 'value' && rule.target && hasKey(element, rule.target)) {
        countFeature('marker: value');
      }
      if (rule.marker === 'key' && rule.markerTarget && hasKey(element, rule.markerTarget)) {
        countFeature('markerTarget');
      }
      if (rule.data) countFeature('data (quick fixes)');
      if (rule.conditions?.length > 0) countFeature('conditions');
      if (rule.negate) countFeature('negate');
      if (rule.given && rule.givenFormat === 'JSONPATH') countFeature('given (JSONPath)');
      else if (rule.given) countFeature('given (semantic)');
      if (isRootElement(element)) countFeature('root element');
      // a function found only in metadata.linterFunctions, as a host registers one
      if (!standardLinterfunctionsMap.has(rule.linterFunction)) {
        countFeature('registered function');
      }
    }
    return result;
  };
}

// A provider the loaded build does not export is left out, so a change that adds one shows the
// diagnostics it adds as differences instead of failing on the merge base.
const providerClasses = [
  ...[
    'OpenAPi20',
    'OpenAPi30',
    'OpenAPi31',
    'Arazzo1',
    'Arazzo11',
    'Overlay10',
    'Overlay11',
    'Overlay12',
  ].map((name) => entryModule[`${name}JsonSchemaValidationProvider`]),
  ...(await Promise.all(
    ['20', '21', '22', '23', '24', '25', '26'].map(async (version) => {
      const subpath = `./services/validation/providers/asyncapi-${version}-json-schema`;
      if (!packageManifest.exports[subpath]) return undefined;
      return (await importExport(subpath))[`Asyncapi${version}JsonSchemaValidationProvider`];
    }),
  )),
];
const createLanguageService = (metadata) =>
  entryModule.getLanguageService({
    metadata,
    validatorProviders: providerClasses
      .filter((ProviderClass) => typeof ProviderClass === 'function')
      .map((ProviderClass) => new ProviderClass()),
    validationContext: {
      jsonSchemaValidation: true,
      semanticValidation: true,
      referenceValidation: true,
      semanticLinting: true,
      betterAjvErrors: true,
    },
  });

const customMetadataFileName = 'custom-metadata.js';
// The module's rules and functions, added per namespace to the build's own, as a host adds them.
const readCustomMetadata = async (customMetadataFile) => {
  const customMetadata = await import(pathToFileURL(customMetadataFile).href);
  const exportedNames = Object.keys(customMetadata);
  const unknownNames = exportedNames.filter((name) => !['rules', 'linterFunctions'].includes(name));
  if (!customMetadata.rules || unknownNames.length > 0) {
    throw new Error(
      `${customMetadataFile} exports ${exportedNames.join(', ')}; it must export rules, and may export linterFunctions`,
    );
  }
  const builtInMetadata = entryModule.config();
  const rules = { ...builtInMetadata.rules };
  for (const [namespace, formatMeta] of Object.entries(customMetadata.rules)) {
    const builtInLint = rules[namespace]?.lint ?? [];
    rules[namespace] = { ...rules[namespace], lint: [...builtInLint, ...(formatMeta.lint ?? [])] };
  }
  const linterFunctions = { ...builtInMetadata.linterFunctions };
  for (const [namespace, functions] of Object.entries(customMetadata.linterFunctions ?? {})) {
    linterFunctions[namespace] = { ...linterFunctions[namespace], ...functions };
  }
  return { ...builtInMetadata, rules, linterFunctions };
};

const isFixture = (fileName) => /\.(ya?ml|json)$/.test(fileName);
const fixturesIn = (directory, { recursive }) =>
  fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return recursive ? fixturesIn(entryPath, { recursive }) : [];
    return isFixture(entry.name) ? [entryPath] : [];
  });
const listedFixtures = (listedPath) => {
  const listedFile = path.join(fixturesRoot, listedPath);
  if (path.basename(listedPath) === customMetadataFileName) {
    return fixturesIn(path.dirname(listedFile), { recursive: false });
  }
  return isFixture(listedPath) ? [listedFile] : [];
};

const fixtureFiles = [
  ...new Set(
    options.only
      ? fs.readFileSync(options.only, 'utf8').split('\n').flatMap(listedFixtures)
      : fixturesIn(fixturesRoot, { recursive: true }),
  ),
].sort();

// One language service with the built-in rules, and one for each directory with custom rules.
const builtInLanguageService = createLanguageService();
const languageServices = new Map(
  await Promise.all(
    [...new Set(fixtureFiles.map((fixtureFile) => path.dirname(fixtureFile)))].map(
      async (directory) => {
        const customMetadataFile = path.join(directory, customMetadataFileName);
        return [
          directory,
          fs.existsSync(customMetadataFile)
            ? createLanguageService(await readCustomMetadata(customMetadataFile))
            : builtInLanguageService,
        ];
      },
    ),
  ),
);

const maskTimestamps = (value) =>
  JSON.parse(
    JSON.stringify(value ?? null, (key, item) =>
      typeof item === 'string' ? item.replace(/\b1[7-9]\d{11}\b/g, '<time>') : item,
    ),
  );

// What the service logs is kept with the fixture, and kept out of this script's output.
for (const level of ['error', 'warn', 'log', 'info', 'debug']) {
  console[level] = (...args) =>
    loggedMessages.push(`${level}: ${args.map(String).join(' ').slice(0, 300)}`);
}

const withTimeout = (promise, milliseconds) =>
  Promise.race([
    promise,
    new Promise((resolve, reject) => {
      setTimeout(() => reject(new Error('timeout')), milliseconds).unref();
    }),
  ]);

const output = fs.createWriteStream(options.output);
let documentVersion = 0;

for (const fixtureFile of fixtureFiles) {
  documentVersion += 1;
  currentFixture = `${options.prefix}${path.relative(fixturesRoot, fixtureFile).split(path.sep).join('/')}`;
  const document = TextDocument.create(
    pathToFileURL(fixtureFile).href,
    fixtureFile.endsWith('.json') ? 'json' : 'yaml',
    documentVersion,
    fs.readFileSync(fixtureFile, 'utf8'),
  );
  loggedMessages.length = 0;
  let record;
  try {
    const languageService = languageServices.get(path.dirname(fixtureFile));
    const diagnostics = await withTimeout(languageService.doValidation(document), 60000);
    record = { file: currentFixture, diagnostics: maskTimestamps(diagnostics) };
  } catch (validationError) {
    record = {
      file: currentFixture,
      error: `${validationError?.constructor?.name}: ${String(validationError?.message).slice(0, 200)}`,
    };
  }
  if (loggedMessages.length > 0) record.logged = maskTimestamps(loggedMessages);
  output.write(`${JSON.stringify(record)}\n`);
}

const loadedRuleCodes = () => {
  const metadata = entryModule.config();
  const formatMetas = [
    ...Object.values(metadata.metadataMaps).flatMap((map) => Object.values(map)),
    ...Object.values(metadata.rules ?? {}),
  ];
  return new Set(
    formatMetas.flatMap((formatMeta) => (formatMeta.lint ?? []).map((rule) => rule.code)),
  );
};

const writeCoverage = () => {
  if (unexpectedCalls > 0) {
    throw new Error(
      `processRule was called ${unexpectedCalls} times with arguments the coverage hook does not expect: update the hook`,
    );
  }
  if (observedCalls === 0) {
    throw new Error(
      'the coverage hook observed no rule: it no longer sits where rules are processed',
    );
  }
  const ruleCodes = loadedRuleCodes();
  const codesNeverFired = [...ruleCodes]
    .filter((code) => !firedCodes.has(code))
    .sort((a, b) => a - b);
  const features = Object.fromEntries(
    [...featureCounts].map(([feature, counts]) => [
      feature,
      { occurrences: counts.occurrences, fixtures: counts.fixtures.size },
    ]),
  );
  const codesFired = ruleCodes.size - codesNeverFired.length;
  fs.writeFileSync(
    coveragePath,
    `${JSON.stringify({ fixtures: fixtureFiles.length, ruleCodes: ruleCodes.size, codesFired, codesNeverFired, features }, null, 2)}\n`,
  );
  const lines = [
    `coverage: ${codesFired} of the ${ruleCodes.size} codes the loaded rules report fire on some fixture (the others are listed in ${coveragePath})`,
    'rule processing branches taken: in diagnostics, except "missing target", "target on a non-object" and "error caught and logged", counted per rule call; then the fixtures they occur on',
    ...ruleFeatures.map((feature) => {
      const counts = features[feature];
      const label = `${feature}:`.padEnd(26);
      const note = counts.occurrences === 0 ? '   never' : '';
      return `  ${label}${String(counts.occurrences).padStart(7)} ${String(counts.fixtures).padStart(5)} fixtures${note}`;
    }),
  ];
  process.stdout.write(`${lines.join('\n')}\n`);
  // Later changes to rule processing rely on every branch being exercised, so losing the last
  // fixture that takes one fails the check.
  const branchesNeverTaken = ruleFeatures.filter((feature) => features[feature].occurrences === 0);
  if (branchesNeverTaken.length > 0) {
    process.stderr.write(
      `no fixture takes these branches of rule processing any more: ${branchesNeverTaken.join(', ')}; add a fixture that does (rules with given and registered functions come from a fixture directory's ${customMetadataFileName})\n`,
    );
    return false;
  }
  return true;
};

output.end(() => {
  const coverageComplete = coveragePath ? writeCoverage() : true;
  for (const languageService of new Set([builtInLanguageService, ...languageServices.values()])) {
    languageService.terminate?.();
  }
  process.exit(coverageComplete ? 0 : 1);
});
