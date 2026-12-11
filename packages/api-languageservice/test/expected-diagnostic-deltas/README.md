# Expected diagnostic deltas

The built-in diagnostics check (`npm run check:diagnostics`, the `check-built-in-diagnostics` CI job) validates every fixture under `test/fixtures/` with the merge base's build and with the change's, and fails on any difference. Built-in diagnostics change only on purpose: a refactor, a rename or a move of the rules engine shows no difference at all.

A change meant to alter them, such as a defect fix, a function that reports more, or a rule that moves to another function, adds one JSON file here in the same pull request, named after what it does (for example `2027-01-path-template-ranges.json`). The check counts only the entries the change adds, and passes when the differences it sees are exactly the ones they list. Entries are append-only: once merged, an entry is history, and the check fails when a change edits, renames or removes one.

An entry has a reason and, per fixture, what changes. `removed` and `added` list the diagnostics that disappear and those that appear, each as the language service returns it:

```json
{
  "reason": "Path templates report the template's range, not the path item's (defect fix)",
  "fixtures": {
    "openapi/path-templates.yaml": {
      "removed": [
        {
          "range": {
            "start": { "line": 4, "character": 2 },
            "end": { "line": 4, "character": 12 }
          },
          "message": "…",
          "severity": 1,
          "code": 3060100,
          "source": "apilint"
        }
      ],
      "added": [
        {
          "range": { "start": { "line": 4, "character": 5 }, "end": { "line": 4, "character": 9 } },
          "message": "…",
          "severity": 1,
          "code": 3060100,
          "source": "apilint"
        }
      ]
    }
  }
}
```

Three more keys cover the rest of what the check compares. `"reordered": true` says that the diagnostics both sides share come in another order. `"error"` gives the validation error the fixture now ends with, or `null` when a change fixes one. `"logged"` gives everything the service now logs while validating the fixture, `[]` for nothing; a rule whose function throws leaves its trace there, because the error is caught and logged.

The reason names what the change carries out: an issue or defect id, an architecture decision, or a migration-guide entry. A fixture appears in one new entry only.

A fixture the change edits or deletes is compared twice: in its new version, under its path, and in the merge base's version, under `merge base's version of <path>`, so that editing a fixture cannot hide what the change does to it. Editing or deleting a directory's `custom-metadata.js`, whose rules and functions its fixtures are validated with, counts as editing each of them. An entry lists either as needed.

There is no need to write an entry by hand. The check writes the differences it observed to `temp/built-in-diagnostics/observed-delta.json` in this format, with a reason to fill in, and the CI job keeps that folder as an artifact when it fails. Review it, write the reason, and add it here.
