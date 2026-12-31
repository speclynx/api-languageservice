import { assert } from 'chai';
import { CompletionItem, DiagnosticSeverity } from 'vscode-languageserver-types';
import { TextDocument } from 'vscode-languageserver-textdocument';

import getLanguageService from '../src/apidom-language-service.ts';
import { Format, LanguageService } from '../src/apidom-language-types.ts';
import { metadata } from './metadata.ts';

describe('api-languageservice-partial-keys', function () {
  let languageService: LanguageService;
  let count = 0;

  before(function () {
    languageService = getLanguageService({ metadata: metadata(), validatorProviders: [] });
  });

  after(function () {
    languageService.terminate();
  });

  // each document has its own URI, because parsed documents are cached by URI
  const createDocument = (text: string, language = 'yaml'): TextDocument => {
    count += 1;
    return TextDocument.create(`foo://bar/partial-keys-${count}.${language}`, language, 0, text);
  };

  /** Completes at the `^` of the lines, below the version line of an OpenAPI document. */
  const complete = async (
    lines: string[],
    eol = '\n',
  ): Promise<{ labels: string[]; accept: (label: string) => string[] }> => {
    const marked = ['openapi: 3.0.3', ...lines].join(eol);
    const offset = marked.indexOf('^');
    const document = createDocument(marked.replace('^', ''));
    const list = await languageService.doCompletion(document, document.positionAt(offset));
    const items: CompletionItem[] = list?.items ?? [];

    return {
      labels: items.map(({ label }) => label),
      accept: (label) => {
        const textEdit = items.find((item) => item.label === label)?.textEdit;
        assert.isDefined(textEdit, `no edit for ${label}`);
        // @ts-expect-error the service returns plain text edits only
        return TextDocument.applyEdits(document, [textEdit]).split(eol).slice(1);
      },
    };
  };

  context('completion of a partial key', function () {
    const cases: [string, string[], string, string[]][] = [
      ['a single letter', ['info:', '  t^'], 'title', ['info:', '  title: $1']],
      [
        'between other keys',
        ['info:', '  version: "1"', '  tit^', '  description: a'],
        'title',
        ['info:', '  version: "1"', '  title: $1', '  description: a'],
      ],
      [
        'above a list',
        ['paths:', '  /a:', '    get:', '      summ^', '      tags:', '        - a'],
        'summary',
        ['paths:', '  /a:', '    get:', '      summary: $1', '      tags:', '        - a'],
      ],
      [
        'before a comment',
        ['info:', '  tit^ # todo', 'paths: {}'],
        'title',
        ['info:', '  title: $1 # todo', 'paths: {}'],
      ],
      [
        'after another partial key',
        ['info:', '  titl', '  desc^', 'paths: {}'],
        'description',
        ['info:', '  titl', '  description: $1', 'paths: {}'],
      ],
      [
        'before another partial key',
        ['info:', '  tit^', '  desc', 'paths: {}'],
        'title',
        ['info:', '  title: $1', '  desc', 'paths: {}'],
      ],
      [
        'in a sequence item, keeping the dash',
        ['servers:', '  - ur^', '    description: a'],
        'url',
        ['servers:', '  - url: $1', '    description: a'],
      ],
      [
        'in a sequence item with an anchor, keeping both',
        ['tags:', '  - &t na^', '    description: a'],
        'name',
        ['tags:', '  - &t name: $1', '    description: a'],
      ],
      [
        'on the line after a dash',
        ['tags:', '  -', '    na^'],
        'name',
        ['tags:', '  -', '    name: $1'],
      ],
    ];

    for (const [name, lines, label, expected] of cases) {
      for (const [eolName, eol] of [
        ['LF', '\n'],
        ['CRLF', '\r\n'],
      ]) {
        it(`should complete it ${name} (${eolName})`, async function () {
          const { accept } = await complete(lines, eol);

          assert.deepEqual(accept(label), expected);
        });
      }
    }

    it('should complete it with the caret inside, keeping the comment', async function () {
      const { accept } = await complete(['info:', '  ti^t # todo', '  version: "1"']);

      assert.strictEqual(accept('title')[1], '  title: $1 # todo');
    });

    it('should complete the only key with the caret inside', async function () {
      const { accept } = await complete(['info:', '  ti^t', 'paths: {}']);

      assert.strictEqual(accept('title')[1], '  title: $1');
    });

    it('should replace the spaces up to the caret', async function () {
      const { accept } = await complete(['info:', '  tit  ^', '  version: "1"']);

      assert.strictEqual(accept('title')[1], '  title: $1');
    });

    for (const key of ['/pets:batch', '"/pets:batch"', '"/pets: batch"', '/pets']) {
      it(`should complete the value of the key ${key}`, async function () {
        const { labels } = await complete(['paths:', `  ${key}: ^`, '  /c: {}']);

        assert.include(labels, 'get');
      });
    }

    it('should complete one that YAML reads as a number', async function () {
      const { labels } = await complete([
        'paths:',
        '  /a:',
        '    get:',
        '      responses:',
        '        2^',
      ]);

      assert.include(labels, '2XX');
    });

    it('should keep the dash before a complete key', async function () {
      const { accept } = await complete(['servers:', '  - ur^l: a']);

      assert.strictEqual(accept('url')[1], '  - url: $1');
    });
  });

  context('completion where no key can be', function () {
    const cases: [string, string[]][] = [
      ['a comment', ['info:', '  title: a', '  ver # c^']],
      ['a value without a space before it', ['info:', '  title: a', '  x.y:foo^']],
      [
        'a media type entry without a space',
        [
          'paths:',
          '  /a:',
          '    get:',
          '      requestBody:',
          '        content:',
          '          application/json:a^',
          '          text/plain: {}',
        ],
      ],
      ['a text on its own lines', ['info:', '  description:', '    Some text', '    more^']],
      [
        'a text continued on the next line',
        ['info:', '  description: Some', '    more^', '  title: a'],
      ],
      ['a tag', ['info:', '  title:', '    !!str ^']],
      ['the space before a comment', ['info:', '  tit ^ # todo', '  version: "1"']],
      ['an unclosed sequence', ['info:', '  [^']],
      ['an unclosed mapping', ['info:', '  title: {a: 1^', '  version: "1"']],
      ['a value with a second colon', ['info:', '  title: a: b^', '  version: "1"']],
      ['a line indented with a tab', ['info:', '\tt^']],
      [
        'an item of a flow sequence',
        ['components:', '  schemas:', '    A:', '      required: [', '        fo^', '      ]'],
      ],
    ];

    for (const [name, lines] of cases) {
      it(`should offer nothing in ${name}`, async function () {
        const { labels } = await complete(lines);

        assert.deepEqual(labels, []);
      });
    }
  });

  context('other services', function () {
    const invalidJson =
      '{"openapi": "3.0.3", "info": {"title": "a", "version": "1",}, "paths": {}}';
    const invalidYaml = 'openapi: 3.0.3\ninfo:\n  tit\n  version: "1"\npaths: {}';

    it('should dereference JSON with a syntax error', async function () {
      const result = await languageService.doDeref(createDocument(invalidJson, 'json'), {
        format: Format.JSON,
      });

      assert.deepEqual(JSON.parse(result), {
        openapi: '3.0.3',
        info: { title: 'a', version: '1' },
        paths: {},
      });
    });

    it('should not dereference YAML with a syntax error', async function () {
      assert.strictEqual(await languageService.doDeref(createDocument(invalidYaml)), '');
    });

    const unclosedJson: [string, string][] = [
      ['}', '{"openapi": "3.0.3", "info": {"title": "a", "version": "1"}, "paths": {}'],
      [
        ']',
        '{"openapi": "3.0.3", "info": {"title": "a", "version": "1"}, "paths": {}, "tags": [{"name": "a"}}',
      ],
    ];

    for (const [bracket, text] of unclosedJson) {
      it(`should report a missing ${bracket} in JSON as an error`, async function () {
        const diagnostics = await languageService.doValidation(createDocument(text, 'json'));

        assert.deepEqual(
          diagnostics.map(({ message, severity }) => ({ message, severity })),
          [{ message: `(Missing ${bracket})`, severity: DiagnosticSeverity.Error }],
        );
      });
    }

    it('should report a duplicate key once', async function () {
      const document = createDocument(
        'openapi: 3.0.3\ninfo:\n  title: a\n  title: b\n  version: "1"\npaths: {}',
      );
      const diagnostics = await languageService.doValidation(document);

      assert.deepEqual(
        diagnostics.map(({ message, severity }) => ({ message, severity })),
        [
          {
            message: 'an object cannot contain duplicate keys',
            severity: DiagnosticSeverity.Error,
          },
        ],
      );
    });

    it('should report a duplicate key only the parser sees next to another one', async function () {
      const document = createDocument(
        'openapi: 3.0.3\ninfo:\n  title: a\n  title: b\n  version: "1"\npaths:\n  /a:\n    get:\n      responses:\n        200:\n          description: a\n        "200":\n          description: b',
      );
      const messages = (await languageService.doValidation(document)).map(({ message }) => message);

      assert.include(messages, 'an object cannot contain duplicate keys');
      assert.include(messages, 'Duplicate key "200".');
      assert.notInclude(messages, 'Duplicate key "title".');
    });

    it('should find no definition when the reference has no target', async function () {
      const document = createDocument(
        'openapi: 3.0.3\npaths:\n  /a:\n    get:\n      parameters:\n        - $ref: "#/components/parameters/a"',
      );
      const position = document.positionAt(document.getText().indexOf('#/components') + 3);
      const result = await languageService.doProvideDefinition(document, {
        textDocument: { uri: document.uri },
        position,
      });

      assert.isNull(result);
    });
  });
});
