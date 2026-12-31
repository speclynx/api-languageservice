# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [3.1.1](https://github.com/speclynx/api-languageservice/compare/v3.1.0...v3.1.1) (2026-12-31)

### Bug Fixes

- **ls:** use what ApiDOM 7.7.0 recovers from broken YAML ([#179](https://github.com/speclynx/api-languageservice/issues/179)) ([4ccb75e](https://github.com/speclynx/api-languageservice/commit/4ccb75ea6df056b91e0c18dd5e6fa0832ad1ecb5))

# [3.1.0](https://github.com/speclynx/api-languageservice/compare/v3.0.9...v3.1.0) (2026-12-20)

### Bug Fixes

- **arazzo:** accept an object as the type of a criterion in 1.0 ([8ae7a9e](https://github.com/speclynx/api-languageservice/commit/8ae7a9e62cc9af85793d505f00317e6a4e232f82)), closes [OAI/Arazzo-Specification#336](https://github.com/OAI/Arazzo-Specification/issues/336)
- give each diagnostic its own copy of the rule's data ([f4cb0e7](https://github.com/speclynx/api-languageservice/commit/f4cb0e7995fec3717d659d95205f2683f6fa3f1f))
- **ls:** parse repaired text at the location of the document ([2280e77](https://github.com/speclynx/api-languageservice/commit/2280e770d7a9641ccbbc6234bf4a40da1f8f4df0))

### Features

- **arazzo:** look up operationId in parsed source descriptions ([a050e6e](https://github.com/speclynx/api-languageservice/commit/a050e6e1d3db461b8645061bf26ad07061c58ef5))
- **arazzo:** report $message in a step that targets OpenAPI ([dc97826](https://github.com/speclynx/api-languageservice/commit/dc97826766021812444fa508d4c933b26f3fff28))
- **arazzo:** report $sourceDescriptions that name no source ([3b0e2c6](https://github.com/speclynx/api-languageservice/commit/3b0e2c6f9372695cb4278b719279e24d8efa2e1b))
- **arazzo:** report $steps expressions that name no step ([54954c3](https://github.com/speclynx/api-languageservice/commit/54954c3c46aba2834bd81e87df2ee2256a00f5e0))
- **arazzo:** report action in a step that targets OpenAPI ([bc0cee0](https://github.com/speclynx/api-languageservice/commit/bc0cee0db0ec5fe1552c00f2d1f63043485f7635))
- **arazzo:** report an action other than the AsyncAPI 3 operation's ([9e35d96](https://github.com/speclynx/api-languageservice/commit/9e35d9660867e56218d740fa320d8d6f0e99ee0d)), closes [OAI/Arazzo-Specification#692](https://github.com/OAI/Arazzo-Specification/issues/692)
- **arazzo:** report conditions that are not valid JSONPath ([466f937](https://github.com/speclynx/api-languageservice/commit/466f9379d3e4b1116992d0a5fd55f7bd630c367e))
- **arazzo:** report operationPath and channelPath with no source ([7f33b28](https://github.com/speclynx/api-languageservice/commit/7f33b2848c8c71baf511fd1dc77aa384d7ed6251))
- **arazzo:** report requestBody in a step that targets a workflow ([ed85a4f](https://github.com/speclynx/api-languageservice/commit/ed85a4f1e9d7c79ba1567422eb5f5744b73d3698))
- **arazzo:** report Reusable Object references that do not resolve ([325c8eb](https://github.com/speclynx/api-languageservice/commit/325c8ebeb2784ecc185d4d042b1b91091f4ae612))
- **arazzo:** report unqualified operationId with several sources ([a6cc735](https://github.com/speclynx/api-languageservice/commit/a6cc7353094cce766ba064d28e9c0bb6b4ec55f1))
- **arazzo:** require action in a step that targets AsyncAPI ([84b3de8](https://github.com/speclynx/api-languageservice/commit/84b3de89d5b621d66aca4f766f55f75c67bec054)), closes [OAI/Arazzo-Specification#692](https://github.com/OAI/Arazzo-Specification/issues/692)

## [3.0.9](https://github.com/speclynx/api-languageservice/compare/v3.0.8...v3.0.9) (2026-12-15)

### Bug Fixes

- **arazzo:** accept any type of value in the JSON Schemas ([0357484](https://github.com/speclynx/api-languageservice/commit/0357484cf8439aeb2772eadd1a66db307ba2cb65)), closes [OAI/Arazzo-Specification#559](https://github.com/OAI/Arazzo-Specification/issues/559)
- **arazzo:** accept any type of value on a Reusable Object ([e71942e](https://github.com/speclynx/api-languageservice/commit/e71942ea1ecdc198a8663443980a39c15e371b41)), closes [#148](https://github.com/speclynx/api-languageservice/issues/148)
- **arazzo:** count only workflows toward workflowId uniqueness ([7c5c4f7](https://github.com/speclynx/api-languageservice/commit/7c5c4f71dbafd5eeb9f6b75e6d725cc7abf227ae)), closes [#108](https://github.com/speclynx/api-languageservice/issues/108)
- **arazzo:** report a reference in an entry of components ([74792b9](https://github.com/speclynx/api-languageservice/commit/74792b9ced127fcbd4ea7a8d38be0889893898e0))
- **arazzo:** require version on Expression Type Objects in 1.1 ([92dc33b](https://github.com/speclynx/api-languageservice/commit/92dc33b6f73f3fdd5c098d06a2d1894ca4d71c10)), closes [#155](https://github.com/speclynx/api-languageservice/issues/155)
- **asyncapi:** report messages that share a messageId ([398e03a](https://github.com/speclynx/api-languageservice/commit/398e03a2563d6fdf5eaeae32651a42143c4d9639)), closes [#153](https://github.com/speclynx/api-languageservice/issues/153)
- **validation:** keep YAML valid when a quick fix adds a child ([9269a3d](https://github.com/speclynx/api-languageservice/commit/9269a3de09f1cce839178cc4ef9aa48d74968734))

## [3.0.8](https://github.com/speclynx/api-languageservice/compare/v3.0.7...v3.0.8) (2026-12-13)

### Bug Fixes

- **deps:** update ApiDOM to 7.2.0 ([63b37d9](https://github.com/speclynx/api-languageservice/commit/63b37d9da1fd3863dba154442fad6639def9d6d2))
- **deps:** update ApiDOM to 7.4.1 and jsonpath to v5 ([#147](https://github.com/speclynx/api-languageservice/issues/147)) ([6e8aeec](https://github.com/speclynx/api-languageservice/commit/6e8aeece80bf9976b6486d78623404ba6e02a776))
- keep the document cache and metadata across configure() ([8958e97](https://github.com/speclynx/api-languageservice/commit/8958e973e6c656f08f244c548bf8eea4abe2ff17))

## [3.0.7](https://github.com/speclynx/api-languageservice/compare/v3.0.6...v3.0.7) (2026-11-26)

### Bug Fixes

- export JsonSchemaValidationProvider and LinterGivenFormat ([c20aed9](https://github.com/speclynx/api-languageservice/commit/c20aed9f2f8df840389de9c1efd7cc7e10163859))
- share the rollup's declarations with the subpath entries ([660ccfd](https://github.com/speclynx/api-languageservice/commit/660ccfdaba632c5049a39f1173354fa67683226c))

## [3.0.6](https://github.com/speclynx/api-languageservice/compare/v3.0.5...v3.0.6) (2026-11-26)

### Bug Fixes

- **deps:** update ApiDOM to 7.1.1 ([686ee58](https://github.com/speclynx/api-languageservice/commit/686ee58178dd88676e9cb9792f59b50b008c1854))
- point top-level types at the published rollup ([35916c5](https://github.com/speclynx/api-languageservice/commit/35916c5216656c6b076e6978f9fb7f82468e60a1))
- ship .d.cts declarations for CommonJS consumers ([0d7a7ba](https://github.com/speclynx/api-languageservice/commit/0d7a7ba58a649c85e4f8100b96cf135908e610cb)), closes [speclynx/apidom#807](https://github.com/speclynx/apidom/issues/807)

## [3.0.5](https://github.com/speclynx/api-languageservice/compare/v3.0.4...v3.0.5) (2026-11-12)

### Bug Fixes

- **deps:** update ApiDOM to 7.0.2 ([51b3cd8](https://github.com/speclynx/api-languageservice/commit/51b3cd8908451ed8bc63466b168b881433fcda3d)), closes [speclynx/apidom#776](https://github.com/speclynx/apidom/issues/776)

## [3.0.4](https://github.com/speclynx/api-languageservice/compare/v3.0.3...v3.0.4) (2026-11-08)

### Bug Fixes

- **arazzo:** report the in field on action parameters ([#107](https://github.com/speclynx/api-languageservice/issues/107)) ([d06e145](https://github.com/speclynx/api-languageservice/commit/d06e145d15d7281d2b79cc032f19a6797ba22dc9)), closes [#106](https://github.com/speclynx/api-languageservice/issues/106)
- **deps:** update ApiDOM to 7.0.1 ([#109](https://github.com/speclynx/api-languageservice/issues/109)) ([a616988](https://github.com/speclynx/api-languageservice/commit/a61698820635d53892f08bf44ed787bd7e138112)), closes [speclynx/apidom#769](https://github.com/speclynx/apidom/issues/769)

## [3.0.3](https://github.com/speclynx/api-languageservice/compare/v3.0.2...v3.0.3) (2026-11-08)

### Bug Fixes

- **deps:** update ApiDOM to 7.0.0 ([#104](https://github.com/speclynx/api-languageservice/issues/104)) ([7bec5fe](https://github.com/speclynx/api-languageservice/commit/7bec5fef8c34d59227f0f4b754801fb6e36bf2af)), closes [speclynx/apidom#757](https://github.com/speclynx/apidom/issues/757)

## [3.0.2](https://github.com/speclynx/api-languageservice/compare/v3.0.1...v3.0.2) (2026-10-31)

### Bug Fixes

- **arazzo:** accept querystring as a 1.1 parameter location ([#97](https://github.com/speclynx/api-languageservice/issues/97)) ([7a0005f](https://github.com/speclynx/api-languageservice/commit/7a0005f70a2bbdb76e9668c574b5444ec2ad6acc))

## [3.0.1](https://github.com/speclynx/api-languageservice/compare/v3.0.0...v3.0.1) (2026-10-31)

### Bug Fixes

- **deps:** update ApiDOM to 6.1.2 ([#85](https://github.com/speclynx/api-languageservice/issues/85)) ([bd7a366](https://github.com/speclynx/api-languageservice/commit/bd7a366ba651b08f7b4e97573cc8b6369b424655)), closes [speclynx/apidom#646](https://github.com/speclynx/apidom/issues/646) [speclynx/apidom#694](https://github.com/speclynx/apidom/issues/694)

# [3.0.0](https://github.com/speclynx/api-languageservice/compare/v2.14.0...v3.0.0) (2026-10-20)

- feat(validation)!: ship precompiled JSON Schema validators ([d0fb667](https://github.com/speclynx/api-languageservice/commit/d0fb667e0ba24eade26b8d98c618847ca71c3777))

### Bug Fixes

- **deps:** move @types/ramda to devDependencies ([4cb4981](https://github.com/speclynx/api-languageservice/commit/4cb4981cba2f968677d74f221bf31740a20ca877))
- **validation:** compile the AsyncAPI 2.3 to 2.6 schemas ([66d537f](https://github.com/speclynx/api-languageservice/commit/66d537f0e02fd6412a510589a1f82071e44f7aef))
- **validation:** resolve JSON positions without json-source-map ([cd8c54d](https://github.com/speclynx/api-languageservice/commit/cd8c54d8b6b5ae99902c2b11d23f8b636645f1b9))
- **validation:** resolve positions in documents with lone CR breaks ([4d50431](https://github.com/speclynx/api-languageservice/commit/4d50431d7f520cc8076910d190ca4437e5d865c0))

### Performance Improvements

- **validation:** look up mapping keys in linear time ([c117d13](https://github.com/speclynx/api-languageservice/commit/c117d13767e7004c2a7b525da5d59ae04a9e2090))
- **validation:** stop keeping yaml source tokens for positions ([a25b8af](https://github.com/speclynx/api-languageservice/commit/a25b8af525aa83169706534f99a9e7a553b7d064))
- **validation:** trim and size the edit distance like leven did ([0836e64](https://github.com/speclynx/api-languageservice/commit/0836e64d680884e2d13cf9f19e49bb274026aef8))

### BREAKING CHANGES

- the JSON Schema validation providers no longer accept
  a schema of their own. The OpenAPI 2.0, 3.0 and 3.1, Arazzo 1.0 and 1.1
  and Overlay providers take no constructor arguments, and
  JsonSchemaValidationProvider takes a validation function instead of a
  schema and no longer exposes its ajv, ajv2020 and jsonSchema fields. To
  validate against a schema of your own, compile it with your own Ajv and
  pass the function to a subclass of JsonSchemaValidationProvider, as the
  README's "Migrating to 3.0" section shows.

# [2.14.0](https://github.com/speclynx/api-languageservice/compare/v2.13.2...v2.14.0) (2026-10-15)

### Features

- **overlay:** add Overlay 1.2.0 support ([#66](https://github.com/speclynx/api-languageservice/issues/66)) ([85e5331](https://github.com/speclynx/api-languageservice/commit/85e533104e0c566c578284127bf15ad0d3105538)), closes [#68](https://github.com/speclynx/api-languageservice/issues/68)

## [2.13.2](https://github.com/speclynx/api-languageservice/compare/v2.13.1...v2.13.2) (2026-09-26)

### Bug Fixes

- **deps:** bump the dependencies to latest ([#45](https://github.com/speclynx/api-languageservice/issues/45)) ([05710eb](https://github.com/speclynx/api-languageservice/commit/05710eb53a61a42b80dddfab441ee8da6e4df344)), closes [#41](https://github.com/speclynx/api-languageservice/issues/41) [#42](https://github.com/speclynx/api-languageservice/issues/42)
- **docs:** list Arazzo 1.1.0 among the supported versions ([e5eb0a8](https://github.com/speclynx/api-languageservice/commit/e5eb0a851681852b8cab67041535218d2b3c606c))

## [2.13.1](https://github.com/speclynx/api-languageservice/compare/v2.13.0...v2.13.1) (2026-09-14)

### Bug Fixes

- **lint:** clear latent dead stores and a dropped assertion ([#31](https://github.com/speclynx/api-languageservice/issues/31)) ([278104e](https://github.com/speclynx/api-languageservice/commit/278104e9b5fdbc55be80df1331b1d0abd98acfac))
- **test:** anchor the links fixture host rewrite ([#23](https://github.com/speclynx/api-languageservice/issues/23)) ([9ce6993](https://github.com/speclynx/api-languageservice/commit/9ce6993c253636b012fbc75858ccbca05ceefdd3))
- **test:** confine the fixture HTTP server to its own cwd ([#22](https://github.com/speclynx/api-languageservice/issues/22)) ([100b6ee](https://github.com/speclynx/api-languageservice/commit/100b6ee715de0b962d4a2c2ac23a0841a08ec992))

# [2.13.0](https://github.com/speclynx/api-languageservice/compare/v2.12.0...v2.13.0) (2026-09-09)

### Bug Fixes

- **release:** carry the two commits that never reached this repository ([cefc422](https://github.com/speclynx/api-languageservice/commit/cefc422b54e96084a6a112f97d7f1380224a8b6b))

### Reverts

- undo the 2.13.0 version bump ([78646e3](https://github.com/speclynx/api-languageservice/commit/78646e30c83fd07ab832d7f3b19d3ece9f3b5d3a))

Entries up to and including 2.12.0 were made while this project was developed privately as
`speclynx/apidom-internal` under the package name `@speclynx/apidom-ls`. The `#NNN` issue and
pull request numbers and the commit SHAs they cite refer to that repository, which is not
public and whose commit SHAs did not survive the filtering that produced this history, so
they are given as plain identifiers rather than as links. Entries from 2.13.0 onward refer to
this repository and link normally.

# 2.12.0 (2026-08-31)

### Features

- **ls:** add Arazzo 1.1 validation rules (#201) (99c965e), closes #297

## 2.11.7 (2026-08-04)

### Bug Fixes

- **apidom-ls:** bump apidom to 5.0.2 for Arazzo $ref fix (#196) (e9671ca), closes #194
- **apidom-ls:** guard metadata.linterFunctions/metadataMaps lookups (#195) (e2e24d9), closes #191
- **arazzo:** skip param/action rules on Reusable Objects (#193) (071542f), closes #192

## 2.11.6 (2026-07-20)

### Bug Fixes

- remove JavaScript obfuscation from build (#181) (a1c9506)

## 2.11.5 (2026-07-07)

**Note:** Version bump only for package @speclynx/apidom-ls

## 2.11.4 (2026-05-20)

### Bug Fixes

- **apidom-ls:** enable hover docs and completion for Overlay 1.0 (#166) (8d6069e)

## 2.11.3 (2026-05-20)

### Bug Fixes

- **apidom-ls:** use correct JSON Schema for Overlay 1.0 validation (#165) (f334135)

## 2.11.2 (2026-05-20)

### Bug Fixes

- **docs:** claim Olverlay support in README (8864dbd)

## 2.11.1 (2026-05-13)

**Note:** Version bump only for package @speclynx/apidom-ls

# 2.11.0 (2026-04-22)

### Features

- **apidom-ls:** add completion rules for Overlay 1.1.0 (#160) (4810a34)
- **apidom-ls:** add documentation rules for Overlay 1.1.0 (#159) (95fd548)

# 2.10.0 (2026-04-20)

### Bug Fixes

- **apidom-ls:** scope Arazzo no-script-tags per field (#158) (06f57f0)

### Features

- **ls:** add semantic linting rules for Overlay 1.x (#157) (0cbe437)

# 2.9.0 (2026-04-16)

### Features

- **apidom-ls:** add Overlay 1.x parsing and JSON Schema validation (#156) (9cabb2b)

# 2.8.0 (2026-04-15)

### Bug Fixes

- **apidom-ls:** add JSONSchema202012 to apilintElementOrClass checks (82819ec)
- **apidom-ls:** fix JSON Schema rules for Arazzo (6842d9d)
- **apidom-ls:** fix SCHEMA_PATTERNPROPERTIES_KEY (dbb6111)
- **apidom-ls:** resolve api-extractor warnings (#155) (9c3e41e)
- **apidom-ls:** support MIME type params in regex (0e3e037)
- **apidom-ls:** validate sourceDescription refs (12d5181)
- **arazzo-rules:** improve script tag detection (b99ea3a)
- **build:** align obfuscation with vscode-openapi-toolkit (#153) (4329702)
- **deps:** bump [@speclynx](https://github.com/speclynx) deps to 4.7.0 and yaml to 2.8.3 (#152) (5e1fe69)
- fix code linting errors (c17aa69)

### Features

- **apidom-ls:** add Arazzo and JSON Schema rules (86bcbd6)
- **apidom-ls:** add Arazzo element rule tests (36769aa)
- **apidom-ls:** add Arazzo JSON Schema tests (0254d12)
- **apidom-ls:** add Arazzo linting rules (374b13b)
- **apidom-ls:** add Arazzo mutual exclusivity rules (6d5431f)
- **apidom-ls:** add Arazzo to JSON Schema rules (89ca722)
- **apidom-ls:** add missing Arazzo rules (01f4342)
- **apidom-ls:** add Phase 5 Batch 1 best-practice Arazzo lint rules (a85970f)
- **apidom-ls:** add Phase 5 Batch 2 uniqueness Arazzo lint rules (4c54eac)
- **apidom-ls:** add Phase 5 Batch 3 cross-ref rules (aa24d59)
- **apidom-ls:** add tests and documentation for Arazzo linting rules (1142dff)

# 2.7.0 (2026-03-22)

### Features

- **apidom-ls:** upgrade @speclynx/apidom-\* dependencies to v4.2.0 (126383e)

# 2.6.0 (2026-03-21)

### Bug Fixes

- **apidom-ls:** add [@public](https://github.com/public) JSDoc tags to exported type aliases (87f7a21)
- **apidom-ls:** add missing [@public](https://github.com/public) JSDoc tags to exported symbols (1239c2f)
- **apidom-ls:** harden root() and apilintSiblingUniqueCompositeValue (03350bc)
- **apidom-ls:** return defensive copy from getElementsByTypeOrClass (aa50b31)

### Features

- **apidom-ls:** integrate Arazzo namespace support in linter rules (0c7e1b2)

# 2.5.0 (2026-03-16)

### Bug Fixes

- **apidom-ls:** address PR #138 review comments (4823a47)
- **apidom-ls:** gate all per-phase profiling behind debug check (df76791)

### Features

- **apidom-ls:** add lint rule for "items" in array schemas (daa8c89)

### Performance Improvements

- **apidom-ls:** cache full-tree traversals in linter functions (765afdb)
- **apidom-ls:** fix O(n^2) uniqueness check, add profiling (4edd520)
- **apidom-ls:** optimize validation and linting performance (09a16f7)

## 2.4.3 (2026-03-12)

### Bug Fixes

- **release:** override minimatch 10.2.3 to fix glob pattern regression in lerna publish (#135) (221e330), closes [lerna/lerna#4305](https://github.com/lerna/lerna/issues/4305) [isaacs/minimatch#284](https://github.com/isaacs/minimatch/issues/284)

## 2.4.2 (2026-03-11)

**Note:** Version bump only for package @speclynx/apidom-ls

## 2.4.1 (2026-03-11)

**Note:** Version bump only for package @speclynx/apidom-ls

# 2.4.0 (2026-03-11)

### Features

- integrate with SpecLynx ApiDOM v4 (#134) (091c737)

# 2.3.0 (2026-03-09)

### Features

- adapt to SpecLynx ApiDOM v3.2.0 (#133) (c2ce3b1)

## 2.2.3 (2026-02-24)

### Bug Fixes

- **ls:** parse document larger than 32768 lines (#132) (4e70fb8)

## 2.2.2 (2026-02-12)

**Note:** Version bump only for package @speclynx/apidom-ls

## 2.2.1 (2026-02-11)

### Bug Fixes

- **ls:** remove console.log from validation service (0dfd771)

# 2.2.0 (2026-02-10)

### Features

- **ls:** add support for Arazzo 1.0.x JSON Schema validation (#124) (4c73469)

# 2.1.0 (2026-02-09)

### Features

- **ls:** add support for Arazzo 1.0.1 (#123) (2538753)

## 2.0.2 (2026-02-08)

### Bug Fixes

- **release:** disable provenance (a300c1a)

## 2.0.1 (2026-02-08)

**Note:** Version bump only for package @speclynx/apidom-ls

# [1.11.0](https://github.com/speclynx/apidom/compare/v1.10.0...v1.11.0) (2025-12-17)

### Bug Fixes

- **apidom-ls:** refs speclynx/vscode-openapi-toolkit/issues/14 - update common Schema documentation links ([914c5e1](https://github.com/speclynx/apidom/commit/914c5e1068cb652021ca074610785f82df14b0a8))

### Features

- **apidom-ls:** fix openapi version validation ([4afd2b7](https://github.com/speclynx/apidom/commit/4afd2b7faf4621251d69549ae250de37e60dea29))
- implement formatting and conversion service for YAML and JSON formats ([87b7482](https://github.com/speclynx/apidom/commit/87b7482a800bbca2b1f1a8f1c325f2488d859bb4))

# [1.10.0](https://github.com/speclynx/apidom/compare/v1.9.0...v1.10.0) (2025-12-13)

**Note:** Version bump only for package @speclynx/apidom-ls

# [1.9.0](https://github.com/speclynx/apidom/compare/v1.8.0...v1.9.0) (2025-09-28)

### Features

- **ls:** add OpenAPI 3.1.2 support in openapi config ([#90](https://github.com/speclynx/apidom/issues/90)) ([f5a7c84](https://github.com/speclynx/apidom/commit/f5a7c84a225255fc764086246b0fd0bef9c55962))

# [1.8.0](https://github.com/speclynx/apidom/compare/v1.7.1...v1.8.0) (2025-09-27)

### Features

- **ls:** add support for OpenAPI 3.1.2 ([#89](https://github.com/speclynx/apidom/issues/89)) ([23bde06](https://github.com/speclynx/apidom/commit/23bde061203f67dbe835e8dc5ab8e104d53cf572))

## [1.7.1](https://github.com/speclynx/apidom/compare/v1.7.0...v1.7.1) (2025-09-06)

**Note:** Version bump only for package @speclynx/apidom-ls

# [1.7.0](https://github.com/speclynx/apidom/compare/v1.6.0...v1.7.0) (2025-09-05)

### Features

- **ls:** add support for OpenAPI 3.1.1 completion ([#78](https://github.com/speclynx/apidom/issues/78)) ([11d4800](https://github.com/speclynx/apidom/commit/11d4800d3c53730e55b3c6205f28e4721c43da43)), closes [#75](https://github.com/speclynx/apidom/issues/75)

# [1.6.0](https://github.com/speclynx/apidom/compare/v1.5.0...v1.6.0) (2025-09-05)

### Features

- **ls:** expose target specs ([#77](https://github.com/speclynx/apidom/issues/77)) ([38f1c0a](https://github.com/speclynx/apidom/commit/38f1c0acfabb561d956e69ac1bc75b80e75a9e7c))

# [1.5.0](https://github.com/speclynx/apidom/compare/v1.4.2...v1.5.0) (2025-08-31)

### Features

- **ls:** add initial support for OpenAPI 3.1.1 ([#74](https://github.com/speclynx/apidom/issues/74)) ([db1c26b](https://github.com/speclynx/apidom/commit/db1c26b9b49baa370d3d776aad21c2ee2bca1cfb))
- **ls:** add OpenAPI 3.x validation for Paramter.style fixed field ([#73](https://github.com/speclynx/apidom/issues/73)) ([4820588](https://github.com/speclynx/apidom/commit/4820588e274f8ddd7a907ae95606d7bed678c1da))

## [1.4.2](https://github.com/speclynx/apidom/compare/v1.4.1...v1.4.2) (2025-08-30)

**Note:** Version bump only for package @speclynx/apidom-ls

## [1.4.1](https://github.com/speclynx/apidom/compare/v1.4.0...v1.4.1) (2025-08-26)
