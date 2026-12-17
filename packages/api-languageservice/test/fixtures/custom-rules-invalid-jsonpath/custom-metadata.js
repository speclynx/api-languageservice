// Custom rules for the fixture beside this file, added to the built-in ones by the built-in
// diagnostics check (scripts/diagnostics-snapshot.mjs). An invalid JSONPath expression is logged
// and skipped, and the JSONPath rules after it still run, so title-camel-case reports the title.
// Until December 2026 the error stopped every JSONPath rule after it.

export const rules = {
  openapi: {
    lint: [
      {
        name: 'invalid-expression',
        description: 'An invalid JSONPath expression: evaluating it throws',
        code: 9900201,
        source: 'apilint',
        message: 'never reported',
        severity: 2,
        linterFunction: 'apilintValueCasing',
        linterParams: ['camel'],
        given: '$.info[',
        givenFormat: 'JSONPATH',
      },
      {
        name: 'title-camel-case',
        description: 'A valid JSONPath rule after the invalid one',
        code: 9900202,
        source: 'apilint',
        message: 'the title must be camelCase',
        severity: 3,
        linterFunction: 'apilintValueCasing',
        linterParams: ['camel'],
        given: '$.info.title',
        givenFormat: 'JSONPATH',
        marker: 'key',
      },
    ],
  },
};
