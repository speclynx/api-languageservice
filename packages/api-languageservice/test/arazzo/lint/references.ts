import { assert } from 'chai';
import { Diagnostic, DiagnosticSeverity } from 'vscode-languageserver-types';
import { TextDocument } from 'vscode-languageserver-textdocument';

import getLanguageService from '../../../src/apidom-language-service.ts';
import codes from '../../../src/config/codes.ts';
import { metadata } from '../../metadata.ts';
import { logPerformance, logLevel } from '../../test-utils.ts';

const documentUri = 'file:///references.arazzo.yaml';

const referenceCodes = [
  codes.ARAZZO_RUNTIME_EXPRESSION_STEP_RESOLVED,
  codes.ARAZZO_RUNTIME_EXPRESSION_SOURCE_DESCRIPTION_RESOLVED,
  codes.ARAZZO_RUNTIME_EXPRESSION_MESSAGE_NOT_OPENAPI,
  codes.ARAZZO_REUSABLE_FIELD_REFERENCE_RESOLVED,
  codes.ARAZZO_STEP_FIELD_REQUEST_BODY_NOT_WITH_WORKFLOW_ID,
  codes.ARAZZO_STEP_FIELD_ACTION_ONLY_ASYNCAPI,
  codes.ARAZZO_STEP_FIELD_ACTION_REQUIRED_FOR_ASYNCAPI,
  codes.ARAZZO_STEP_FIELD_OPERATION_PATH_SOURCE_DESCRIPTION,
  codes.ARAZZO_STEP_FIELD_CHANNEL_PATH_SOURCE_DESCRIPTION,
  codes.ARAZZO_STEP_FIELD_OPERATION_ID_QUALIFIED,
  codes.ARAZZO_CRITERION_FIELD_CONDITION_JSONPATH_VALID,
] as number[];

type Source = [name: string, type: string | undefined, url?: string];

const petStore: Source = ['petStore', 'openapi', './openapi.yaml'];
const events: Source = ['events', 'asyncapi', './asyncapi-3.yaml'];

/** An Arazzo document with the given sources and the YAML of the steps after a first one. */
const document = (
  step: string,
  { version = '1.1.0', sources = [petStore], rest = '' }: Partial<Options> = {},
): string => `arazzo: ${version}
info:
  title: References
  version: 1.0.0
sourceDescriptions:
${sources
  .map(
    ([name, type, url = './missing.yaml']) =>
      `  - name: ${name}\n    url: ${url}\n${type ? `    type: ${type}\n` : ''}`,
  )
  .join('')}workflows:
  - workflowId: main
    steps:
      - stepId: first
        workflowId: other
      - stepId: second
${step.replace(/^(?=.)/gm, '        ')}
  - workflowId: other
    steps:
      - stepId: elsewhere
        workflowId: main
${rest}`;

interface Options {
  version: string;
  sources: Source[];
  rest: string;
}

interface Case extends Partial<Options> {
  name: string;
  step: string;
  /** Text each expected diagnostic is on, with its code. */
  expected?: [code: number, text: string][];
}

const components = `components:
  parameters:
    page.size:
      name: size
      in: query
      value: $steps.unknown.outputs.size
`;

const cases: Case[] = [
  // $steps
  {
    name: 'a $steps expression naming no step, at each place an expression may be',
    step: `operationId: listPets
parameters:
  - name: a
    in: query
    value: $steps.p1.outputs.x
requestBody:
  payload:
    nested: [$steps.p2.outputs.x, 'text {$steps.first.outputs.x} {$steps.p3.outputs.x}']
  replacements:
    - target: /a
      value: $steps.p4.outputs.x
successCriteria:
  - context: $steps.p5.outputs.x
    condition: ok
    type: regex
  - condition: $steps.p6.outputs.x == 1
outputs:
  o: $steps.p7.outputs.x`,
    expected: [
      '$steps.p1.outputs.x',
      '$steps.p2.outputs.x',
      "'text {$steps.first.outputs.x} {$steps.p3.outputs.x}'",
      '$steps.p4.outputs.x',
      '$steps.p5.outputs.x',
      '$steps.p6.outputs.x == 1',
      '$steps.p7.outputs.x',
    ].map((text) => [codes.ARAZZO_RUNTIME_EXPRESSION_STEP_RESOLVED, text]),
  },
  {
    name: 'a $steps expression naming a step of another workflow',
    step: 'operationId: listPets\noutputs:\n  o: $steps.elsewhere.outputs.x',
    expected: [[codes.ARAZZO_RUNTIME_EXPRESSION_STEP_RESOLVED, '$steps.elsewhere.outputs.x']],
  },
  {
    name: 'a braced $steps expression naming no step',
    step: "operationId: listPets\noutputs:\n  o: '{$steps.nope.outputs.x}'",
    expected: [[codes.ARAZZO_RUNTIME_EXPRESSION_STEP_RESOLVED, "'{$steps.nope.outputs.x}'"]],
  },
  {
    name: 'a step id that only starts like an existing one',
    step: 'operationId: listPets\noutputs:\n  o: $steps.first-one.outputs.x',
    expected: [[codes.ARAZZO_RUNTIME_EXPRESSION_STEP_RESOLVED, '$steps.first-one.outputs.x']],
  },
  {
    name: 'text that mentions $steps without being an expression',
    step: `description: $steps.nope.outputs.x
operationId: listPets
x-note: $steps.nope.outputs.x
requestBody:
  payload: see $steps.nope.outputs.x
successCriteria:
  - condition: $response.body#/a == '$steps.nope.outputs.x'
outputs:
  o: $steps.first.outputs.x#/y`,
  },
  {
    name: 'a $steps expression in components, which belongs to no workflow',
    step: `operationId: listPets
parameters:
  - reference: $components.parameters.page.size`,
    rest: components,
  },
  {
    name: 'an expression on a step that continues with something else than its outputs',
    step: `operationId: listPets
successCriteria:
  - condition: $steps.first.typo.outputs.x == 1
  - condition: $steps.first.outputs.x == 1 && $steps.first.out`,
    expected: [[codes.ARAZZO_RUNTIME_EXPRESSION_STEP_RESOLVED, '$steps.first.typo.outputs.x == 1']],
  },
  {
    name: 'the context of a Selector Object naming no step',
    step: `operationId: listPets
requestBody:
  replacements:
    - target: /a
      value:
        context: $steps.p1.outputs
        selector: $.a
        type: jsonpath
outputs:
  o:
    context: $steps.p2.outputs.x
    selector: $.a
    type: jsonpath`,
    expected: [
      [codes.ARAZZO_RUNTIME_EXPRESSION_STEP_RESOLVED, '$steps.p1.outputs'],
      [codes.ARAZZO_RUNTIME_EXPRESSION_STEP_RESOLVED, '$steps.p2.outputs.x'],
    ],
  },
  {
    name: 'a payload with literal text and property names that look like expressions',
    step: `operationId: listPets
requestBody:
  payload:
    $steps.nope.outputs.x: 1
    'a {$steps.nope.outputs.x}': 2
    pipeline: [$steps.count, $message.count, $sourceDescriptions.foo]
    text: $steps.foo is a placeholder, as is {$steps.foo}`,
  },
  // $sourceDescriptions
  {
    name: 'references to undeclared source descriptions',
    step: `workflowId: $sourceDescriptions.nope.flow
dependsOn:
  - $sourceDescriptions.gone.flow.steps.s
onSuccess:
  - name: go
    type: goto
    workflowId: $sourceDescriptions.lost.flow`,
    expected: [
      '$sourceDescriptions.nope.flow',
      '$sourceDescriptions.gone.flow.steps.s',
      '$sourceDescriptions.lost.flow',
    ].map((text) => [codes.ARAZZO_RUNTIME_EXPRESSION_SOURCE_DESCRIPTION_RESOLVED, text]),
  },
  {
    name: 'an operationPath into an undeclared source description',
    step: `operationPath: '{$sourceDescriptions.petstore.url}#/paths/~1pets/get'`,
    expected: [
      [
        codes.ARAZZO_RUNTIME_EXPRESSION_SOURCE_DESCRIPTION_RESOLVED,
        `'{$sourceDescriptions.petstore.url}#/paths/~1pets/get'`,
      ],
    ],
  },
  {
    name: 'a source description whose name has a dot',
    step: 'operationId: $sourceDescriptions.pet.store.listPets',
    sources: [['pet.store', 'openapi', './openapi.yaml']],
  },
  // $message
  {
    name: '$message in a step that targets an OpenAPI operation',
    step: `operationId: listPets
successCriteria:
  - condition: $message.payload#/a == 1
outputs:
  o: $message.payload#/a`,
    expected: [
      [codes.ARAZZO_RUNTIME_EXPRESSION_MESSAGE_NOT_OPENAPI, '$message.payload#/a == 1'],
      [codes.ARAZZO_RUNTIME_EXPRESSION_MESSAGE_NOT_OPENAPI, '$message.payload#/a'],
    ],
  },
  {
    name: '$message where the type of the source description is not declared',
    step: 'operationId: listPets\noutputs:\n  o: $message.payload#/a',
    sources: [['petStore', undefined, './openapi.yaml']],
  },
  // Reusable Object
  {
    name: 'a reference to a missing component',
    step: `operationId: listPets
parameters:
  - reference: $components.parameters.nope
  - reference: $inputs.nope`,
    rest: components,
    expected: [
      [codes.ARAZZO_REUSABLE_FIELD_REFERENCE_RESOLVED, '$components.parameters.nope'],
      [codes.ARAZZO_REUSABLE_FIELD_REFERENCE_RESOLVED, '$inputs.nope'],
    ],
  },
  {
    name: 'a reference in a document without components',
    step: 'operationId: listPets\nparameters:\n  - reference: $components.parameters.page',
    version: '1.0.1',
    expected: [[codes.ARAZZO_REUSABLE_FIELD_REFERENCE_RESOLVED, '$components.parameters.page']],
  },
  {
    name: 'a reference to a component of another kind than the list takes',
    step: `operationId: listPets
parameters:
  - reference: $components.successActions.done
onSuccess:
  - reference: $components.successActions.done
  - reference: $components.parameters.page
onFailure:
  - reference: $components.failureActions.stop`,
    rest: `components:
  parameters:
    page: { name: page, in: query, value: 1 }
  successActions:
    done: { name: done, type: end }
  failureActions:
    stop: { name: stop, type: end }
`,
    expected: [
      [codes.ARAZZO_REUSABLE_FIELD_REFERENCE_RESOLVED, '$components.successActions.done'],
      [codes.ARAZZO_REUSABLE_FIELD_REFERENCE_RESOLVED, '$components.parameters.page'],
    ],
  },
  // what a step targets
  {
    name: 'a requestBody in a step that targets a workflow',
    step: 'workflowId: other\nrequestBody:\n  payload: a',
    version: '1.0.1',
    expected: [[codes.ARAZZO_STEP_FIELD_REQUEST_BODY_NOT_WITH_WORKFLOW_ID, 'requestBody']],
  },
  {
    name: 'an action in a step that targets an OpenAPI operation',
    step: 'operationId: $sourceDescriptions.petStore.listPets\naction: send',
    expected: [[codes.ARAZZO_STEP_FIELD_ACTION_ONLY_ASYNCAPI, 'action']],
  },
  {
    name: 'no action in a step that targets an AsyncAPI operation',
    step: 'operationId: placeOrder',
    sources: [events],
    expected: [[codes.ARAZZO_STEP_FIELD_ACTION_REQUIRED_FOR_ASYNCAPI, 'operationId']],
  },
  {
    name: 'no action in a step that targets an AsyncAPI channel',
    step: `channelPath: '{$sourceDescriptions.events.url}#/channels/orders'`,
    sources: [petStore, events],
    expected: [[codes.ARAZZO_STEP_FIELD_ACTION_REQUIRED_FOR_ASYNCAPI, 'channelPath']],
  },
  {
    name: 'no action in a step that targets an OpenAPI operation, beside an AsyncAPI source',
    step: 'operationId: $sourceDescriptions.petStore.listPets',
    sources: [petStore, events],
  },
  {
    name: 'an operationPath and a channelPath without a source description',
    step: 'operationPath: /pets\nchannelPath: orders\naction: send',
    expected: [
      [codes.ARAZZO_STEP_FIELD_OPERATION_PATH_SOURCE_DESCRIPTION, '/pets'],
      [codes.ARAZZO_STEP_FIELD_CHANNEL_PATH_SOURCE_DESCRIPTION, 'orders'],
    ],
  },
  {
    name: 'an embedded expression that does not give where the source description document is',
    step: `operationPath: '{$sourceDescriptions.petStore.name}#/paths/~1pets/get'
channelPath: '{$sourceDescriptions.petStore.listPets}'`,
    expected: [
      [
        codes.ARAZZO_STEP_FIELD_OPERATION_PATH_SOURCE_DESCRIPTION,
        `'{$sourceDescriptions.petStore.name}#/paths/~1pets/get'`,
      ],
      [
        codes.ARAZZO_STEP_FIELD_CHANNEL_PATH_SOURCE_DESCRIPTION,
        `'{$sourceDescriptions.petStore.listPets}'`,
      ],
    ],
  },
  {
    name: 'an embedded extension of the source description, which may hold where it is',
    step: `operationPath: '{$sourceDescriptions.petStore.x-mirror}#/paths/~1pets/get'`,
  },
  {
    name: 'a naked operationPath expression, which has no JSON Pointer',
    step: 'operationPath: $sourceDescriptions.petStore.listPets',
    expected: [
      [
        codes.ARAZZO_STEP_FIELD_OPERATION_PATH_SOURCE_DESCRIPTION,
        '$sourceDescriptions.petStore.listPets',
      ],
    ],
  },
  {
    name: 'a naked operationPath expression followed by a JSON Pointer',
    step: 'operationPath: $sourceDescriptions.petStore#/paths/~1pets/get',
    expected: [
      [
        codes.ARAZZO_STEP_FIELD_OPERATION_PATH_SOURCE_DESCRIPTION,
        '$sourceDescriptions.petStore#/paths/~1pets/get',
      ],
    ],
  },
  {
    name: 'an unqualified operationId with several sources that have operations',
    step: 'operationId: listPets',
    sources: [petStore, events],
    expected: [[codes.ARAZZO_STEP_FIELD_OPERATION_ID_QUALIFIED, 'listPets']],
  },
  {
    name: 'an operationId qualified by an embedded expression',
    step: `operationId: '{$sourceDescriptions.petStore.listPets}'`,
    sources: [petStore, events],
  },
  {
    name: 'an unqualified operationId with one such source beside an Arazzo one',
    step: 'operationId: listPets',
    sources: [petStore, ['flows', 'arazzo']],
  },
  // JSONPath conditions
  {
    name: 'a condition that is not a JSONPath query',
    step: `operationId: listPets
successCriteria:
  - context: $response.body
    condition: $.token != null
    type: jsonpath
  - context: $response.body
    condition: $.other != null
    type:
      type: jsonpath
      version: rfc9535
  - context: $response.body
    condition: $.draft != null
    type:
      type: jsonpath
      version: draft-goessner-dispatch-jsonpath-00
  - context: $response.body
    condition: $[?count(@.pets) > 0]
    type: jsonpath
  - context: $response.body
    condition: $[?@.id == {$inputs.id}]
    type: jsonpath`,
    expected: [
      [codes.ARAZZO_CRITERION_FIELD_CONDITION_JSONPATH_VALID, '$.token != null'],
      [codes.ARAZZO_CRITERION_FIELD_CONDITION_JSONPATH_VALID, '$.other != null'],
    ],
  },
  {
    name: 'conditions with deeply nested functions, in linear time',
    step: `operationId: listPets
successCriteria:
  - context: $response.body
    condition: '$[?${'length('.repeat(20)}'
    type: jsonpath
  - context: $response.body
    condition: '$[?${'length('.repeat(20)}@${')'.repeat(20)} > 0]'
    type: jsonpath`,
    expected: [
      [codes.ARAZZO_CRITERION_FIELD_CONDITION_JSONPATH_VALID, `'$[?${'length('.repeat(20)}'`],
    ],
  },
];

describe('arazzo-lint-references', function () {
  // a service per document, as the documents share their URI and version
  const validate = async (doc: TextDocument): Promise<Diagnostic[]> => {
    const languageService = getLanguageService({
      metadata: metadata(),
      validationContext: {
        semanticValidation: true,
        semanticLinting: true,
        referenceValidation: false,
      },
      performanceLogs: logPerformance,
      logLevel,
    });
    try {
      return await languageService.doValidation(doc);
    } finally {
      languageService.terminate();
    }
  };

  const check = (testCase: Case) => {
    it(`${testCase.expected ? 'reports' : 'accepts'} ${testCase.name}`, async function () {
      const text = document(testCase.step, testCase);
      const doc = TextDocument.create(documentUri, 'yaml', 0, text);
      const diagnostics = await validate(doc);
      const actual = diagnostics
        .filter((diagnostic) => referenceCodes.includes(diagnostic.code as number))
        .map((diagnostic) => [diagnostic.code, doc.getText(diagnostic.range)]);

      assert.sameDeepMembers(actual, testCase.expected ?? []);
    });
  };

  cases.forEach((testCase) => check(testCase));

  it('reports a missing action as an error', async function () {
    const text = document('operationId: placeOrder', { sources: [events] });
    const doc = TextDocument.create(documentUri, 'yaml', 0, text);
    const diagnostics = await validate(doc);
    const diagnostic = diagnostics.find(
      ({ code }) => code === codes.ARAZZO_STEP_FIELD_ACTION_REQUIRED_FOR_ASYNCAPI,
    );

    assert.strictEqual(diagnostic?.severity, DiagnosticSeverity.Error);
  });
});
