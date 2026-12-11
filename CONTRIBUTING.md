# Contributing to the SpecLynx API Language Service

Thank you for considering contributing to the SpecLynx API Language Service!
This document outlines the process for contributing to the SpecLynx API Language Service repository.

## How to Contribute

Contributing to an open source project doesn't have to be through code alone. There are various ways in which you can contribute, and we're happy to accept all kinds of help. This guide will give you information on what kind of contributions you can make, and what steps you should follow.

### Opening issues

Filing issues with the project is a great step in helping the project — you're helping us
learn what's not working, what you might want to see in the project or what we can do better.
Even questions like 'how do I do X?' help us know where documentation may be lacking. When opening an issue, please make sure to follow the issue templates. Doing that helps us gather the required initial information to be able to further assist.

### Commenting

Adding meaningful comments to issues and pull requests, helps the community as a whole.
Providing suggestions, helping to solve issues, giving feedback — it all helps. Once again,
the main guideline we have here is `be kind`.

### Voting

We're not big fans of adding comments like "+1", or "any updates on this?"
but adding a 👍 reaction to the opening comment helps us track what attracts
more interest in our community, and what we should focus on next.

### Code reviews

Even if you don't have time to contribute your own code,
you may have time to review existing pull requests, helping us process those faster.

### Documentation

Improving the project documentation is a huge help. You don't need to be an expert in the project,
or understand all the bits and pieces. Have you dealt with an issue and think that
if there was better documentation it'd have been easier? Document that part!
If you tried going through the documentation and found it hard to navigate — fix that!

## Code Contributions

### Code Contribution Types

Code changes can come in several forms, and the way they're handled differ.

#### Documentation

For the most part, documentation PRs would be accepted after an initial review.
Be aware that a large documentation change may require longer review and potentially a discussion.

#### Bug fixes

Bug fixes are always welcome as PRs. If you found a bug and would like to fix it,
it's almost always better to open a ticket describing the issue alongside the PR solving it.
Sometimes, bug fixes can be controversial. If you think this may happen with your fix,
please start a discussion through a ticket before filing an actual fix.

#### Features

Adding features is a great way to improve an open source project.
That said, each project has its own roadmap, requirements, constraints and needs.
Before submitting a PR for _any_ feature, please file an issue first describing
the change you want to make, and wait for feedback. Trying to analyze a feature contribution
directly through a pull request is stressful for both sides, and a lot of concerns
can be avoided by having an initial discussion.

### Coding Guidelines

#### Branching model

- Feature branches should be prefixed with `feature/`.
- Bugfix branches should be prefixed with `fix/`.
- After the forward slash, include a short description of what you're fixing. For example: `fix/fix-everything-that-was-broken`.
- If there's an issue filed that you're addressing in your branch, include the issue number directly after the forward slash. For example: `fix/1234-fix-all-the-other-things`.

#### Committing

- Break your commits into logical atomic units. Well-segmented commits make it _much_ easier for others to step through your changes.
- Limit your subject (first) line to 69 characters (GitHub truncates more than 70).
- Use the imperative, present tense: "change" not "changed" nor "changes"
- Don't use [magic GitHub words](https://help.github.com/articles/closing-issues-using-keywords/) in your commits to close issues - do that in the pull request for your code instead.
- Use `Refs #<issue-number>` in your commit messages to link to the issue you're addressing. This will help maintainers track the changes related to that issue.
- Use [Developer Certificate of Origin](https://git-scm.com/docs/git-commit#Documentation/git-commit.txt--s)
- Read [Conventional Commits Specification](https://www.conventionalcommits.org/en/v1.0.0/) before creating your first commit

#### Making pull requests

1.  **Find or Create an Issue:** Before starting, check if an issue for your proposed change already exists. If not, please create a new one.
  *   For **new features or significant changes**, please detail what you aim to accomplish and your planned technical approach.
  *   For **bug fixes**, describe the bug and how you plan to fix it.

2.  **Fork & Branch:** Create a fork of the repository and make your changes in a descriptively named branch.

3.  **Code & Test:** Write your code and add tests to cover your changes. Make sure the existing test suite passes.
  *   See the [Development](#development) section below for setup instructions, testing commands, and development workflows.

4.  **Update Documentation:** If you've added a new feature or changed an existing one, be sure to update the relevant documentation.

5.  **Submit a Pull Request:** When you're ready, submit a pull request.
  *   Provide a clear summary of the changes you've made.
  *   Include references to issues that your PR solves, and use [magic GitHub words](https://help.github.com/articles/closing-issues-using-keywords/) to close those issues automatically when your PR is merged. Add the references in the PR body and not the title.

6.  **Review and Merge:** The PR will be reviewed by maintainers, who may request changes if necessary. Once approved, your PR will be merged.

To make the review process as efficient as possible, please try to keep your pull requests **small and focused**. We also typically **squash commits** when merging a PR to maintain a clean and readable git history.

#### Merging pull requests

- **Prefer** using GitHub's `Squash and merge` strategy.
- **Do** follow the [Conventional Commits](https://conventionalcommits.org) standard format for your squash commit.

## Development

The repository is a small [Lerna](https://lerna.js.org/) monorepo holding one package,
`@speclynx/api-languageservice`. It was published as `@speclynx/apidom-ls` up to 2.12.0; that
name received one final forwarding release and is deprecated. All the code is written in
[TypeScript](https://www.typescriptlang.org/).

[Node.js](https://nodejs.org/) `26.3.1` exactly — the version in `.nvmrc` — and `npm >=11.16.0`
are what the repository builds and tests on.

### Setting up

```sh
 $ git clone https://github.com/speclynx/api-languageservice.git
 $ cd api-languageservice
 $ npm i
 $ npm run build
```

### npm scripts

Some npm scripts run in parallel, with a default maximum parallelization of `2`, because `CI`
runs on GitHub-hosted runners with [2-core CPUs](https://docs.github.com/en/actions/using-github-hosted-runners/about-github-hosted-runners#supported-runners-and-hardware-resources).
On a machine with more cores, set `CPU_CORES` to speed the build up:

```sh
 $ export CPU_CORES=4
 $ npm run build
```

| Script | What it does |
| --- | --- |
| `npm run build` | Builds every artifact of the package |
| `npm run build:es` | ES modules only; the fastest useful build |
| `npm test` | Builds, then runs the test suite |
| `npm run test:only` | Re-runs the tests against an existing build |
| `npm run lint` / `npm run lint:fix` | ESLint over the repository |
| `npm run typescript:check-types` | Type-checks without emitting |
| `npm run typescript:declaration` | Generates the declaration files and rollups, and updates the API report |
| `npm run clean` | Removes every build artifact |
| `npm run check:contract` | Packs the package and resolves every advertised export |
| `npm run check:identifiers` | Searches the tree for the repository's retired names |
| `npm run check:diagnostics` | Compares the diagnostics of every test fixture with the merge base's (see below) |

The tests need the artifacts, so `npm run build` comes before `npm test` on a clean checkout.

### Built-in diagnostics

Built-in diagnostics change only on purpose. `npm run check:diagnostics`, also a CI job, checks
out the merge base with `origin/main` (or the ref given as its argument) in a worktree, installs
and builds it, validates every file under `packages/api-languageservice/test/fixtures/` with it and
with your change, and fails on any difference in their diagnostics, validation errors or logged
output. A fixture you edit or delete is also checked in the merge base's version. A refactor of the
rules engine shows no difference. A change
meant to alter diagnostics adds an expected-delta entry, a JSON file under
`packages/api-languageservice/test/expected-diagnostic-deltas/` that lists exactly what changes and
why; the README there describes the format, and the check writes what it observed in that format to
`packages/api-languageservice/temp/built-in-diagnostics/observed-delta.json` to start from (the CI
job keeps that folder as an artifact when it fails). The check
also prints what the fixtures exercise: how many of the codes the rules report fire, and which rule
features diagnostics are built from, and it fails when no fixture takes one of those features any
more. Rules with `given` and registered functions exist only in custom metadata: a fixture
directory holding a `custom-metadata.js` has its fixtures validated with the `rules` the module
exports, and the `linterFunctions` it may export, added to the built-in ones, each shaped as the
setting of that name (see `packages/api-languageservice/test/fixtures/custom-rules/`). Its functions
import nothing, so that they run on either build. Editing or deleting the module counts as editing
every fixture beside it.

### Build artifacts

The package builds four artifacts, alongside the sources rather than into a separate output
directory.

`src/**/*.mjs` are ES modules, ideal for modern Node.js and for bundling.
`src/**/*.cjs` are the CommonJS equivalents, for Node.js and similar environments that need them.
`dist/` holds the UMD browser bundle and the `THIRD-PARTY-NOTICES.txt` that lists the licences of
everything the bundle embeds. `types/` holds the TypeScript declarations, both per-file and as
the rollup the package's root `types` entry points at.

`etc/api-languageservice.api.md` is the API report, the package's public API as api-extractor
sees it. Unlike the artifacts above it is committed. When a change alters the public API on
purpose, `npm run typescript:declaration` updates the report, and the pull request commits it
with the change; CI fails when the committed report differs from the regenerated one.

### Using the monorepo as a local dev dependency

Run these inside the monorepo to link its packages into your global `node_modules`:

```sh
 $ npm i
 $ npm run build
 $ npm run link
```

Then, from inside the dependent project, link the packages you need — all of them in a single
`npm link` invocation, because of how `npm link` works internally:

```sh
 $ npm link @speclynx/api-languageservice
```

With one package that is a single name, but the rule matters as soon as there are two: link
them in one invocation rather than one at a time, or the earlier links are left broken.

To undo it, run `npm i` in the dependent project; that removes the links and reinstalls the
packages from the registry. Running `npm unlink <package-name>` there instead leaves
`node_modules` without any version of the package installed at all.

Unlinking from the global `node_modules` is not necessary, but `npm run unlink` inside the
monorepo does it.

## Code of Conduct

This project and everyone participating in it is governed by the [Code of Conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code. Please report unacceptable behavior to the project maintainers.

## Submitting Issues

We use GitHub Issues for all bug reports and feature requests. Before opening a new issue, please search the existing issues to see if your problem or idea has already been discussed.

When you're ready, please use our issue templates to create a report:

-   **[🐛 Bug Report](https://github.com/speclynx/api-languageservice/issues/new?assignees=&labels=bug&template=Bug_report.md&title=%5BBug%5D+)**
-   **[✨ Feature Request](https://github.com/speclynx/api-languageservice/issues/new?assignees=&labels=enhancement&template=Feature_request.md&title=%5BFeature%5D+)**

This helps us stay organized and ensures we have all the information we need to address your submission efficiently. We look forward to your feedback!

## Recognition

Contributors will be recognized in our documentation and through appropriate credit mechanisms. We believe in acknowledging all forms of contribution.
Thank you for helping build and improve the SpecLynx API Language Service!

---

*This document may be updated as the project evolves.*

[comment]: <> (Some of the content in this document is inspired by the https://github.com/swagger-api/.github/blob/master/CONTRIBUTING.md)
