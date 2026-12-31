import { assert } from 'chai';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Diagnostic } from 'vscode-languageserver-types';

import getLanguageService from '../src/apidom-language-service.ts';
import {
  LanguageService,
  LinterMeta,
  MetadataMap,
  QuickFixData,
  ValidationContext,
} from '../src/apidom-language-types.ts';
import codes from '../src/config/codes.ts';
import { metadata } from './metadata.ts';
import { logLevel, logPerformance } from './test-utils.ts';

const arazzo = (components: string): string => `arazzo: 1.0.1
info:
  title: t
  version: 1.0.0
sourceDescriptions:
  - name: api
    type: openapi
    url: ./openapi.yaml
workflows:
  - workflowId: w
    steps:
      - stepId: s
        operationId: getThings
components:
${components}`;

describe('api-languageservice-quick-fix-add-child', function () {
  let languageService: LanguageService;
  const validationContext: ValidationContext = {
    jsonSchemaValidation: false,
    semanticValidation: true,
    semanticLinting: true,
    referenceValidation: false,
  };

  beforeEach(function () {
    languageService = getLanguageService({
      metadata: metadata(),
      validationContext,
      performanceLogs: logPerformance,
      logLevel,
    });
  });

  afterEach(function () {
    languageService.terminate();
  });

  const validate = (text: string): Promise<Diagnostic[]> =>
    languageService.doValidation(TextDocument.create('foo://bar/fixed.yaml', 'yaml', 0, text));

  const applyFix = async (text: string, code: number): Promise<string> => {
    const doc = TextDocument.create('foo://bar/doc.yaml', 'yaml', 0, text);
    const diagnostic = (await languageService.doValidation(doc)).find((d) => d.code === code);
    assert.isDefined(diagnostic, `expected diagnostic ${code}`);
    const [action] = await languageService.doCodeActions(doc, [diagnostic!]);
    return TextDocument.applyEdits(doc, action.edit!.changes![doc.uri]);
  };

  const name = codes.ARAZZO_PARAMETER_FIELD_NAME_REQUIRED;
  const cases: [string, number, string, string][] = [
    [
      'a nested mapping',
      name,
      arazzo('  parameters:\n    a:\n      value: 1\n    z: {name: n, value: 1}\n'),
      arazzo('  parameters:\n    a:\n      name: \n      value: 1\n    z: {name: n, value: 1}\n'),
    ],
    [
      'a mapping indented by four',
      name,
      arazzo('    parameters:\n        a:\n            value: 1\n'),
      arazzo('    parameters:\n        a:\n            name: \n            value: 1\n'),
    ],
    [
      'a mapping after a comment and a blank line',
      name,
      arazzo('  parameters:\n    a:\n      # comment\n\n      value: 1\n'),
      arazzo('  parameters:\n    a:\n      # comment\n\n      name: \n      value: 1\n'),
    ],
    [
      'a mapping with an anchor',
      name,
      arazzo('  parameters:\n    a: &x\n      value: 1\n'),
      arazzo('  parameters:\n    a: &x\n      name: \n      value: 1\n'),
    ],
    [
      'a flow mapping',
      name,
      arazzo('  parameters:\n    a: {value: 1}\n    z: {name: n, value: 1}\n'),
      arazzo('  parameters:\n    a: {"name": "", value: 1}\n    z: {name: n, value: 1}\n'),
    ],
    [
      'an empty flow mapping',
      name,
      arazzo('  parameters:\n    a: {}\n'),
      arazzo('  parameters:\n    a: {"name": ""}\n'),
    ],
    [
      'a key without a value',
      name,
      arazzo('  parameters:\n    a: # comment\n    z: {name: n, value: 1}\n'),
      arazzo('  parameters:\n    a: # comment\n      name: \n    z: {name: n, value: 1}\n'),
    ],
    [
      'a key without a value at the end of the document',
      name,
      arazzo('  parameters:\n    a:'),
      arazzo('  parameters:\n    a:\n      name: '),
    ],
    [
      'an item of a list',
      codes.ARAZZO_STEP_FIELD_STEP_ID_REQUIRED,
      arazzo('  parameters: {}\n').replace(
        '- stepId: s\n        operationId',
        '- description: d\n        operationId',
      ),
      arazzo('  parameters: {}\n').replace(
        '- stepId: s\n        operationId',
        '- stepId: \n        description: d\n        operationId',
      ),
    ],
    [
      'an empty item of a list',
      codes.OVERLAY_ACTION_FIELD_TARGET_REQUIRED,
      'overlay: 1.1.0\ninfo:\n  title: t\n  version: 1.0.0\nactions:\n  -\n  - target: $.info\n    remove: true\n',
      'overlay: 1.1.0\ninfo:\n  title: t\n  version: 1.0.0\nactions:\n  - target: \n  - target: $.info\n    remove: true\n',
    ],
    [
      'a key without a value in a flow mapping',
      name,
      arazzo('  parameters: {a: , z: {name: n, value: 1}}\n'),
      arazzo('  parameters: {a: {"name": ""} , z: {name: n, value: 1}}\n'),
    ],
    [
      'a key without a value on its own line of a flow mapping',
      name,
      arazzo('  parameters: {\n    a:\n  }\n'),
      arazzo('  parameters: {\n    a: {"name": ""}\n  }\n'),
    ],
    [
      'the root, after a byte order mark',
      codes.OPENAPI3_0_OPEN_API_FIELD_INFO_REQUIRED,
      '\uFEFFopenapi: 3.0.3\npaths: {}\n',
      '\uFEFFinfo: \nopenapi: 3.0.3\npaths: {}\n',
    ],
    [
      'the root, when its first key is as long as the marker of the root',
      codes.OPENAPI3_0_OPEN_API_FIELD_INFO_REQUIRED,
      'paths: {}\nopenapi: 3.0.3\n',
      'info: \npaths: {}\nopenapi: 3.0.3\n',
    ],
    [
      'the root, after a comment',
      codes.OPENAPI3_0_OPEN_API_FIELD_INFO_REQUIRED,
      '# comment\nopenapi: 3.0.3\npaths: {}\n',
      '# comment\ninfo: \nopenapi: 3.0.3\npaths: {}\n',
    ],
    [
      'the root, with a child of more than one line',
      codes.ARAZZO_SPEC_FIELD_SOURCE_DESCRIPTIONS_REQUIRED,
      arazzo('  parameters: {}\n').replace(/sourceDescriptions:[^]*(?=workflows:)/, ''),
      `sourceDescriptions: \n  - name: \n    url: \n${arazzo('  parameters: {}\n').replace(/sourceDescriptions:[^]*(?=workflows:)/, '')}`,
    ],
  ];

  it('adds a child beside the marked field, when the fix targets its parent', async function () {
    const doc = TextDocument.create(
      'foo://bar/doc.yaml',
      'yaml',
      0,
      'openapi: 3.1.0\ninfo:\n  title: t\n  version: 1.0.0\ncomponents:\n  schemas:\n    A:\n      type: object\n      example: {a: 1}\n',
    );
    const diagnostic = (await languageService.doValidation(doc)).find(
      (d) => d.code === codes.SCHEMA_EXAMPLE_DEPRECATED,
    );
    const actions = await languageService.doCodeActions(doc, [diagnostic!]);
    const action = actions.find((a) => a.title === "add 'examples' field");
    assert.strictEqual(
      TextDocument.applyEdits(doc, action!.edit!.changes![doc.uri]),
      'openapi: 3.1.0\ninfo:\n  title: t\n  version: 1.0.0\ncomponents:\n  schemas:\n    A:\n      examples: \n      type: object\n      example: {a: 1}\n',
    );
  });

  cases.forEach(([title, code, before, after]) => {
    it(`adds a child to ${title}`, async function () {
      const fixed = await applyFix(before, code);
      assert.strictEqual(fixed, after);

      const diagnostics = await validate(fixed);
      assert.notInclude(diagnostics.map((d) => d.message).join('\n'), 'syntax error');
      assert.notInclude(
        diagnostics.map((d) => d.code),
        code,
      );
    });
  });

  describe('given a JSON document', function () {
    const applyJsonFix = async (text: string, code: number): Promise<string> => {
      const doc = TextDocument.create('foo://bar/doc.json', 'json', 0, text);
      const diagnostic = (await languageService.doValidation(doc)).find((d) => d.code === code);
      assert.isDefined(diagnostic, `expected diagnostic ${code}`);
      const actions = await languageService.doCodeActions(doc, [diagnostic!]);
      assert.isTrue(actions.length > 0);
      return TextDocument.applyEdits(doc, actions[0].edit!.changes![doc.uri]);
    };

    const version = codes.OPENAPI2_INFO_FIELD_VERSION_REQUIRED;
    const openapi = (info: string): string =>
      `{\n  "openapi": "3.0.3",\n  "info": ${info},\n  "paths": {}\n}`;
    const jsonCases: [string, number, string, string][] = [
      [
        'an object on one line',
        version,
        openapi('{ "title": "t" }'),
        openapi('{ "version": "", "title": "t" }'),
      ],
      ['an empty object', version, openapi('{}'), openapi('{"version": ""}')],
      [
        'a minified document',
        version,
        '{"openapi":"3.0.3","info":{"title":"t"},"paths":{}}',
        '{"openapi":"3.0.3","info":{"version": "", "title":"t"},"paths":{}}',
      ],
      [
        'an object with one field per line',
        version,
        '{\n  "openapi": "3.0.3",\n  "info": {\n    "title": "t"\n  },\n  "paths": {}\n}',
        '{\n  "openapi": "3.0.3",\n  "info": {"version": "",\n    "title": "t"\n  },\n  "paths": {}\n}',
      ],
      [
        'the root object',
        codes.OPENAPI3_0_OPEN_API_FIELD_INFO_REQUIRED,
        '{"openapi":"3.0.3"}',
        '{"info": { }, "openapi":"3.0.3"}',
      ],
    ];

    jsonCases.forEach(([title, code, before, after]) => {
      it(`adds a child to ${title}`, async function () {
        const fixed = await applyJsonFix(before, code);
        assert.strictEqual(fixed, after);
        assert.doesNotThrow(() => JSON.parse(fixed));
      });
    });
  });

  // a first field or an empty value with a prefix cannot be safely added to
  const unsafe: [string, string][] = [
    ['an anchor before the first field', '  parameters:\n    a:\n      &k value: 1\n'],
    ['a tag before the first field', '  parameters:\n    a:\n      !!str value: 1\n'],
    ['an explicit key', '  parameters:\n    a:\n      ? value\n      : 1\n'],
    ['an anchor on the line after the key', '  parameters:\n    a:\n      &x\n'],
  ];
  unsafe.forEach(([title, components]) => {
    it(`offers no fix for a mapping with ${title}`, async function () {
      const doc = TextDocument.create('foo://bar/doc.yaml', 'yaml', 0, arazzo(components));
      const diagnostic = (await languageService.doValidation(doc)).find((d) => d.code === name);
      assert.isDefined(diagnostic);
      assert.deepEqual(await languageService.doCodeActions(doc, [diagnostic!]), []);
    });
  });

  describe('given a custom rule', function () {
    const code = 99999999;
    const rootFirst = 'openapi: 3.0.3\ninfo:\n  title: t\n  version: 1.0.0\n';
    const customCases: [string, string, Partial<QuickFixData>, string, string | undefined][] = [
      [
        'a first key as long as the marker of the root',
        'paths',
        {},
        'paths:\n  /a: {}\nopenapi: 3.0.3\n',
        'paths:\n  x-y: 1\n  /a: {}\nopenapi: 3.0.3\n',
      ],
      [
        'a target without a value',
        'paths',
        { target: 'parent.info' },
        'openapi: 3.0.3\ninfo:\npaths:\n  /a: {}\n',
        'openapi: 3.0.3\ninfo:\n  x-y: 1\npaths:\n  /a: {}\n',
      ],
      [
        'a target of the root',
        'openApi3_0',
        { target: 'info' },
        `${rootFirst}paths: {}\n`,
        'openapi: 3.0.3\ninfo:\n  x-y: 1\n  title: t\n  version: 1.0.0\npaths: {}\n',
      ],
      [
        'a target in an item of a list with one field',
        'tag',
        { target: 'externalDocs' },
        `${rootFirst}paths: {}\ntags:\n  - externalDocs:\n      url: u\n`,
        `${rootFirst}paths: {}\ntags:\n  - externalDocs:\n      x-y: 1\n      url: u\n`,
      ],
      [
        'a target that does not exist',
        'paths',
        { target: 'parent.components' },
        `${rootFirst}paths:\n  /a: {}\n`,
        undefined,
      ],
      [
        'a flow mapping, without a JSON snippet',
        'paths',
        { snippetJson: undefined },
        `${rootFirst}paths: {/a: {}}\n`,
        undefined,
      ],
      [
        'a flow mapping, with a JSON snippet without a trailing comma',
        'paths',
        { snippetJson: '"x-y": 1' },
        `${rootFirst}paths: {/a: {}}\n`,
        `${rootFirst}paths: {"x-y": 1, /a: {}}\n`,
      ],
      [
        'a snippet with blank lines and indentation around it',
        'paths',
        { snippetYaml: '\n    x-y:\n      z: 1\n    ' },
        `${rootFirst}paths:\n  /a: {}\n`,
        `${rootFirst}paths:\n  x-y:\n    z: 1\n  /a: {}\n`,
      ],
      [
        'a single pair in a flow list',
        'tag',
        {},
        `${rootFirst}paths: {}\ntags: [description: d]\n`,
        undefined,
      ],
    ];

    customCases.forEach(([title, element, quickFix, before, after]) => {
      it(`${after === undefined ? 'offers no fix for' : 'adds a child to'} ${title}`, async function () {
        const defaults = metadata();
        const rules = defaults.metadataMaps.openapi as MetadataMap;
        const rule: LinterMeta = {
          code,
          source: 'apilint',
          message: 'custom',
          severity: 1,
          linterFunction: 'missingField',
          linterParams: ['x-never'],
          negate: true,
          marker: 'key',
          data: {
            quickFix: [
              {
                message: 'add x-y',
                action: 'addChild',
                snippetYaml: 'x-y: 1\n  ',
                snippetJson: '"x-y": 1,\n',
                ...quickFix,
              },
            ],
          },
        };
        const lint = [...((rules[element]?.lint as LinterMeta[]) ?? []), rule];
        const elementRules = { ...rules[element], lint };
        const custom = {
          ...defaults,
          metadataMaps: {
            ...defaults.metadataMaps,
            openapi: { ...rules, [element]: elementRules },
          },
        };
        languageService.configure({ metadata: custom, validationContext });

        const doc = TextDocument.create('foo://bar/doc.yaml', 'yaml', 0, before);
        const diagnostic = (await languageService.doValidation(doc)).find((d) => d.code === code);
        assert.isDefined(diagnostic);
        const actions = await languageService.doCodeActions(doc, [diagnostic!]);
        if (after === undefined) {
          assert.deepEqual(actions, []);
        } else {
          assert.strictEqual(
            TextDocument.applyEdits(doc, actions[0].edit!.changes![doc.uri]),
            after,
          );
        }
      });
    });
  });
});
