// Custom rules for the fixture beside this file, added to the built-in ones by the built-in
// diagnostics check (scripts/diagnostics-snapshot.mjs). An invalid JSONPath expression makes the
// engine log one error and skip every JSONPath rule after it, so title-camel-case reports
// nothing today; a fix shows up here as its diagnostic, added.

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
