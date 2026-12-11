// Custom rules and functions for the fixtures beside this file, added to the built-in ones by the
// built-in diagnostics check (scripts/diagnostics-snapshot.mjs), as a host adds them through
// metadata.rules and metadata.linterFunctions. Each rule's description says which branch of rule
// processing it exercises. The functions import nothing, so they run on either build's elements.

export const linterFunctions = {
  openapi: {
    valueStartsWithAny: (element, prefixes) =>
      prefixes.some((prefix) => String(element.toValue()).startsWith(prefix)),
    valueEquals: (element, expected) => element.toValue() === expected,
    alwaysThrows: () => {
      throw new Error('a registered function that throws');
    },
  },
};

const openapi31 = [{ namespace: 'openapi', version: '3.1.x' }];
const openapi303 = [{ namespace: 'openapi', version: '3.0.3' }];

export const rules = {
  openapi: {
    lint: [
      {
        name: 'operation-id-camel-case',
        description:
          'Semantic given as a string, with targetSpecs that match by prefix, operationId as target and its value as marker',
        code: 9900101,
        source: 'apilint',
        message: 'operationId must be camelCase',
        severity: 2,
        linterFunction: 'apilintValueCasing',
        linterParams: ['camel'],
        given: 'operation',
        targetSpecs: openapi31,
        target: 'operationId',
        marker: 'value',
      },
      {
        name: 'description-capitalized',
        description:
          'Semantic given as an array: each of parameter and header reports; a parameter without description has its target missing',
        code: 9900102,
        source: 'apilint',
        message: 'descriptions must start with a capital letter',
        severity: 3,
        linterFunction: 'apilintValueRegex',
        linterParams: ['^[A-Z]'],
        given: ['parameter', 'header'],
        target: 'description',
        marker: 'value',
      },
      {
        name: 'query-parameter-name-camel-case',
        description:
          'A condition on in, name as target, and a key marker moved by markerTarget to the key in',
        code: 9900103,
        source: 'apilint',
        message: 'query parameter names must be camelCase',
        severity: 2,
        linterFunction: 'apilintValueCasing',
        linterParams: ['camel'],
        given: 'parameter',
        target: 'name',
        markerTarget: 'in',
        marker: 'key',
        conditions: [
          {
            targets: [{ path: 'in' }],
            function: 'apilintValueOrArray',
            params: [['query']],
          },
        ],
      },
      {
        name: 'title-camel-case',
        description: 'JSONPath given as a string, matching a scalar, with its key as marker',
        code: 9900104,
        source: 'apilint',
        message: 'the title must be camelCase',
        severity: 3,
        linterFunction: 'apilintValueCasing',
        linterParams: ['camel'],
        given: '$.info.title',
        givenFormat: 'JSONPATH',
        marker: 'key',
      },
      {
        name: 'property-and-parameter-keys-camel-case',
        description:
          'JSONPath given as an array of two expressions, each matching, with the key as marker',
        code: 9900105,
        source: 'apilint',
        message: 'keys must be camelCase',
        severity: 2,
        linterFunction: 'apilintKeyCasing',
        linterParams: ['camel'],
        given: ['$.components.schemas.*.properties.*', '$.components.parameters.*'],
        givenFormat: 'JSONPATH',
        marker: 'key',
      },
      {
        name: 'title-lower-case-start',
        description:
          'A target on a scalar: the function runs on the scalar itself, and the diagnostic covers it',
        code: 9900106,
        source: 'apilint',
        message: 'the title must start with a lower-case letter',
        severity: 2,
        linterFunction: 'apilintValueRegex',
        linterParams: ['^[a-z]'],
        given: '$.info.title',
        givenFormat: 'JSONPATH',
        target: 'text',
      },
      {
        name: 'title-invalid-pattern',
        description:
          'A standard function that throws, on an invalid regular expression: the error is logged and nothing is reported',
        code: 9900107,
        source: 'apilint',
        message: 'never reported',
        severity: 2,
        linterFunction: 'apilintValueRegex',
        linterParams: ['['],
        given: 'info',
        target: 'title',
      },
      {
        name: 'operation-id-verb-prefix',
        description: 'A registered function, given its parameters',
        code: 9900108,
        source: 'apilint',
        message: 'operationId must start with a known verb',
        severity: 2,
        linterFunction: 'valueStartsWithAny',
        linterParams: [['list', 'get', 'create', 'update', 'delete']],
        given: 'operation',
        target: 'operationId',
        marker: 'value',
      },
      {
        name: 'header-parameter-no-x-prefix',
        description: 'A registered function as a condition, given its parameters',
        code: 9900109,
        source: 'apilint',
        message: 'header parameter names must not start with X-',
        severity: 2,
        linterFunction: 'apilintValueRegex',
        linterParams: ['^(?!X-)'],
        given: 'parameter',
        target: 'name',
        marker: 'value',
        conditions: [{ targets: [{ path: 'in' }], function: 'valueEquals', params: ['header'] }],
      },
      {
        name: 'info-registered-function-throws',
        description:
          'A registered function that throws: the error is logged and nothing is reported',
        code: 9900110,
        source: 'apilint',
        message: 'never reported',
        severity: 2,
        linterFunction: 'alwaysThrows',
        given: 'info',
      },
      {
        name: 'operation-id-kebab-case-in-3-0-3',
        description:
          'Semantic given with targetSpecs for OpenAPI 3.0.3 only: it would report every operation, and reports none',
        code: 9900111,
        source: 'apilint',
        message: 'never reported',
        severity: 2,
        linterFunction: 'apilintValueCasing',
        linterParams: ['kebab'],
        given: 'operation',
        targetSpecs: openapi303,
        target: 'operationId',
      },
      {
        name: 'title-camel-case-in-3-0-3',
        description:
          'JSONPath given with targetSpecs for OpenAPI 3.0.3 only: it would report the title, and does not',
        code: 9900112,
        source: 'apilint',
        message: 'never reported',
        severity: 2,
        linterFunction: 'apilintValueCasing',
        linterParams: ['camel'],
        given: '$.info.title',
        givenFormat: 'JSONPATH',
        targetSpecs: openapi303,
      },
    ],
  },
};
