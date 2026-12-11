# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

The SpecLynx API Language Service is a TypeScript monorepo whose main package, `api-languageservice`, offers language service capabilities for API description languages (OpenAPI, AsyncAPI, JSON Schema, Arazzo, Overlay, etc.) and serialization formats (JSON, YAML) using ApiDOM (https://github.com/speclynx/apidom) as its foundation.

## Build & Development Commands

**Prerequisites:** Node.js =26.3.1 (exact version, see `.nvmrc`), npm >=11.16.0

**Important:** Always run nvm before executing any node/npm/npx commands to ensure the correct Node.js version is used:
```bash
source ~/.nvm/nvm.sh && nvm use
```

```bash
# Install dependencies (required before any other operation)
npm i

# Build all packages (required before running tests)
npm run build

# Build only ES modules (faster for development)
npm run build:es

# Run all tests (must build first)
npm run test

# Lint all packages
npm run lint
npm run lint:fix

# Type checking
npm run typescript:check-types

# Clean build artifacts
npm run clean

# Additional useful commands
npm run build:cjs       # Build CommonJS only
npm run build:es:quick  # Fast ES build (skips src/config/ rule definitions)
npm run watch:es        # Watch mode for development
npm run test:quick      # Quick test with limited build
npm run test:only       # Re-run tests without rebuilding (uses already-compiled .mjs)
npm run typescript:declaration  # Generate type declarations via api-extractor
```

### Working with Individual Packages

All npm scripts propagate to packages via lerna. To work with a specific package:

```bash
# Run tests for a single package
cd packages/api-languageservice && npm test

# Build a single package
cd packages/api-languageservice && npm run build:es

# Run a specific test file (must build first)
cd packages/api-languageservice && npx mocha 'test/validate.mjs'

# Run tests matching a grep pattern
cd packages/api-languageservice && npx mocha --grep 'should validate'
```

**Environment variables:**
```bash
export CPU_CORES=8      # Parallelization for builds (defaults to 2)
```

## Architecture

### Packages

The monorepo contains 1 package: `@speclynx/api-languageservice`. It was published as `@speclynx/apidom-ls` up to 2.12.0; that name received one final forwarding release, 2.13.0, and is deprecated.

The API Language Service provides LSP-compliant APIs for API description language editing. It's usable via an LSP Server wrapper in any editor or IDE.

### Key Entry Points (`packages/api-languageservice/src/`)

- `apidom-language-service.ts` — factory function `getLanguageService()` that wires up all services
- `apidom-language-types.ts` — all public interfaces (`LanguageService`, `LinterMeta`, `Metadata`, `ValidationContext`, etc.)
- `index.ts` — public API re-exports
- `parser-factory.ts` — document parsing with auto-detection of namespace/format
- `document-cache.ts` — LRU cache for parsed ApiDOM trees

### Service Architecture

The `services/` directory contains the core functionality, organized by LSP capability: `completion/`, `validation/`, `hover/`, `definition/`, `links/`, `formatting/`, `symbols/`, `semantic-tokens/`, `conversion/`, and `deref/`. Supporting directories include `config/` (rule/metadata definitions per API spec namespace) and `utils/` (shared utilities).

### Build Pipeline

Babel transpiles TypeScript to three output formats. Build artifacts are placed alongside source files in `src/` (not in a separate output directory):
- `*.mjs` - ES modules (Babel `es` preset)
- `*.cjs` - CommonJS modules (Babel `cjs` preset)
- `dist/` - UMD browser bundles (Webpack)
- `types/` - TypeScript declarations: the api-extractor rollup for the main entry, and tsc's per-file tree for the validation-provider subpaths. `scripts/declarations.mjs` then rewrites each subpath entry to re-export from the rollup (so a class is declared once and a subpath's provider is usable as the main entry's type; only what the rollup lacks, the AsyncAPI providers, stays declared there) and writes `.d.cts` copies for the `require` condition, because in a `"type": "module"` package TypeScript reads a `.d.ts` as ESM. It reads specifiers with TypeScript's scanner and fails the build on anything a `.d.cts` cannot represent. Each export nests `types` under both `import` and `require`; `npm run typescript:check-published-types` runs arethetypeswrong over the packed package with `--profile node16` (node10 resolution is not supported)
- `etc/api-languageservice.api.md` - the API report api-extractor writes while building the rollup: every exported signature of the main entry, and the shape of every type those signatures reference but the entry does not export (`includeForgottenExports`). It is committed. `npm run typescript:declaration` rewrites it locally (api-extractor's `-l` mode), so a change to the public API shows up as a diff of this file, to commit with the change; the `check-typescript-types` CI job fails when the committed report differs from the regenerated one. It covers the main entry only: the validation-provider subpaths (among them the AsyncAPI providers, which only they export) and the keys of `exports` are checked by arethetypeswrong and the package-contract check instead. api-extractor compares reports with whitespace collapsed, so a change of whitespace inside a string literal type does not show

`build:es:quick` skips `src/config/` which contains the bulk of the source (thousands of rule/completion/documentation definition files). Use it when working on service code, not rules.

### Testing

Tests use Mocha (config in `packages/api-languageservice/.mocharc.json`). Both source and test files must be transpiled before running since Mocha runs compiled `.mjs` output. The `npm test` script handles this: it runs `build:es` on src, then babel-transpiles `test/*.ts` to `test/*.mjs`, then runs mocha. Use `npm run test:only` (or `npx mocha` directly) to re-run without rebuilding when only test fixture changes are needed. Test files live in `packages/api-languageservice/test/` with fixtures in `test/fixtures/`.

`npm run check:diagnostics` (`scripts/check-built-in-diagnostics.sh`) guards the built-in diagnostics. It checks out the merge base with `origin/main` (or the ref given) in an ignored worktree, `.diagnostics-base/`, installs and builds it, and runs the package's `scripts/diagnostics-snapshot.mjs`, as the change has it, on both builds over the change's fixtures (and over the merge base's version of any fixture the change edits or deletes), with JSON Schema validation, semantic validation, legacy reference validation and semantic linting on; `scripts/diagnostics-compare.mjs` then fails on any difference in diagnostics, validation errors or logged output that no expected-delta entry added by the change lists. Entries are JSON files in `test/expected-diagnostic-deltas/` (format in its README), append-only, and each names its reason; a refactor needs none, because it must show no difference. The check writes what it observed to `temp/built-in-diagnostics/observed-delta.json` in the entry format, and prints coverage: how many of the codes the loaded rules report fire on some fixture, and how often each branch of rule processing that shapes a diagnostic (in `processRule` and `toDiagnostic`) is taken (markers, marker targets, quick-fix data, conditions, `negate`, `given`, root elements, a host-registered function, a missing target, a target on a non-object, an error caught and logged), observed by wrapping `DefaultValidationService.prototype.processRule`; when that method moves or its arguments change, the hook must move with it, and the snapshot fails until it does. The check also fails when no fixture takes one of those branches any more. Rules with `given` and registered functions exist only in custom metadata, so the fixtures of a directory holding a `custom-metadata.js` are validated with the `rules` it exports (shaped as `metadata.rules`) and the `linterFunctions` it may export added to the built-in ones; `test/fixtures/custom-rules/` uses it to exercise semantic and JSONPath `given`, `targetSpecs` on such rules, a target on a scalar, registered functions as rule and condition functions, and functions that throw, and `test/fixtures/custom-rules-invalid-jsonpath/` an invalid JSONPath expression. Its functions import nothing, so that they run on either build. Editing or deleting that module counts as editing every fixture beside it.

### Version Management

Lerna manages versioning with the Angular conventional commits preset. Releases are automated via GitHub Actions on the `main` branch.


## Rules Engine

The validation service (`packages/api-languageservice/src/services/validation/validation-service.ts`) implements a declarative rules engine that evaluates `LinterMeta` rule definitions against the parsed ApiDOM element tree. Each rule specifies a `linterFunction` (looked up by name from the standard library in `linter-functions.ts` or from custom metadata), parameters, target element/field, applicable spec versions (`targetSpecs`), optional `conditions`, and the diagnostic to produce on failure. Rules also support `negate` to invert function results, `marker`/`markerTarget` to control diagnostic positioning, and `data.quickFix` for automated code actions. The walk itself is the rule runner (`rule-runner.ts`, `runRules`): it visits each element once, selects the rules of its symbols (`*`, the type it references, its element type, its classes) with a per-symbol cache for the run, and calls back into the service to process each rule; the service's own work at each element (collecting references, legacy local-reference checks) runs first, through the same walk. A rule that fails fills a `RuleResult` (`rule-result.ts`), and `toDiagnostic` builds the LSP diagnostic from it: the range with the marker logic, the code, message, severity, source and data.

Rules are organized under `packages/api-languageservice/src/config/` in a hierarchy of `{namespace}/{element}/lint/{field}--{check}.ts` files, aggregated through `lint/index.ts` and `meta.ts` files into the `Metadata.metadataMaps` structure keyed by namespace (`openapi`, `asyncapi`, `arazzo`, `overlay`, `json-schema-2020-12`). A `'*'` key applies rules to all elements within a namespace. Custom rules can be added at runtime by extending `metadataMaps` for element-level rules, or by populating `metadata.rules[namespace].lint` with a `given` field for namespace-level rules using either semantic element names or JSONPath expressions (`givenFormat: 'JSONPATH'`). Custom linter functions are registered in `metadata.linterFunctions[namespace]`.

Standard linter functions in `linter-functions.ts` include field existence checks (`hasRequiredField`, `missingField`, `existFields`), type validation (`apilintType`, `apilintNumber`), pattern matching (`apilintValueRegex`, `apilintKeyRegex`), structural validation (`allowedFields`, `apilintElementOrClass`, `apilintNoDuplicateKeys`), casing enforcement (`apilintValueCasing`, `apilintKeyCasing` supporting camel/kebab/snake/pascal/flat/cobol/macro), and OpenAPI-specific validators for path templates and parameter validation.

For detailed documentation including the full `LinterMeta` field reference, all built-in functions, condition evaluation, custom rule examples, and testing patterns, see `docs/rules-engine.md`.

## Code Style

- TypeScript with strict mode
- ESLint (flat config) + Prettier: single quotes, trailing commas, 100 char print width, 2-space indent
- Conventional Commits enforced by commitlint (`commitlint.config.mjs`; max header: 69 chars)
- Git hooks are active: the root `prepare` script installs husky on `npm i`, so `commit-msg` runs commitlint and `pre-commit` runs lint-staged (ESLint on staged `.ts` files)
- The custom `no-assistant-session-metadata` commitlint rule rejects commit messages that name an assistant session (`Claude-Session:` trailers, `claude.ai` session URLs, `Co-Authored-By: Claude`, "Generated with Claude"). It matches the message text, so these strings cannot appear in a commit message even to describe the rule — put that explanation in the pull request description instead
- Branch naming: `username/description` (e.g. `frantuma/functions-contextual-return`)

## Dependencies

Key libraries:

* ApiDOM ecosystem (https://github.com/speclynx/apidom) — core, namespaces, parsers, reference, traverse

A bump of `@microsoft/api-extractor`, which bundles its own TypeScript, or of a dependency whose types appear in
exported signatures can change the API report (`etc/api-languageservice.api.md`); regenerate it with
`npm run typescript:declaration` and commit it in the same PR.

Two upgrades Dependabot proposes are declined on purpose, so a passing PR title is not
enough reason to take them:

* `typescript` is held below 7. TypeScript 7.0.x is the current release, but `typescript-eslint`
  declares a `typescript` peer of `>=4.8.4 <6.1.0` on every published version including its
  canary, so linting cannot run against it. Take the bump once that peer range moves, and in
  step with ApiDOM: this repo stays on the same `typescript` major as the SpecLynx ApiDOM
  monorepo (both pin `=5.9.3` today), so a major moves here when it moves there. The
  bump also needs `packages/api-languageservice/scripts/declarations.mjs` ported: it uses the
  compiler API (`ts.createProgram`, the type checker, `ts.preProcessFile`), and TypeScript 7's
  main export is only its version, with the API under `typescript/unstable/*`.
* `eslint-plugin-mocha` is held on 11. Version 12 removes `no-sibling-hooks` with no successor
  and renames `no-hooks-for-single-case` and `no-top-level-hooks`, all three configured in
  `eslint.config.js`. It buys nothing, because the 11 line accepts `eslint >=9` and so works
  with eslint 10 already.

The JSON Schema validators in `src/services/validation/json-schema/validators/` are generated, not
written: `npm run generate:validators` in the package compiles the embedded schemas with Ajv's
standalone code generator (`scripts/generate-json-schema-validators.mjs`). `ajv`, `ajv-errors` and
`ajv-formats` are exact-pinned devDependencies for the generator, and `fast-deep-equal` for the
notices; the package installs none of them. Changing a schema or bumping `ajv`, `ajv-errors` or
`ajv-formats` needs the validators regenerated and committed in the same PR, or the
`check-generated-validators` CI job fails. The generated code imports two helpers copied into
`json-schema/runtime/` from `ajv` and `fast-deep-equal`; a bump of either means comparing the copies
with the new release, and updating the versions NOTICE and `config/vendored-code.json` name. That
manifest lists every file copied or ported into the package, the better-errors port included, for
the release SBOM, and the package-contract check fails while a version in it differs from the
devDependency pin.

`overrides` in the root `package.json` pins transitives away from advisories — `smol-toml` is
there because no released nx carries a patched version. Entries are exact and stay on the major
the tree expects, so a newer advisory raises a fresh alert rather than being silently absorbed.

## CI/CD

Four GitHub Actions workflows: `build.yml` (commit-message lint, lint, types with the API report check, test, the built-in diagnostics check against the merge base, build, retired-identifier search, arethetypeswrong check of the packed declarations, package-contract check (which type-checks an ESM and a CommonJS consumer under `nodenext` and `node16` with `skipLibCheck` off, failing on errors in its own declarations and warning on those in dependencies', and that subpaths share the main entry's classes) with its dependency deny-list and SBOM generation, and generated-validator drift check on PRs), `release.yml` (manual publish to npm via lerna, which derives the version from conventional commits, and attaches the package's CycloneDX SBOM to the GitHub release; same shape as the SpecLynx ApiDOM release workflow), `nightly-build.yml` (daily at 04:30 UTC) and `codeql.yml` (weekly security scan, also dispatchable). Unattended Dependabot merging was removed: it handed a personal access token to third-party actions on a `pull_request_target` trigger.
