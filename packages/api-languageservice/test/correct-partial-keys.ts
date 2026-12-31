import { assert } from 'chai';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Diagnostic, DiagnosticSeverity } from 'vscode-languageserver-types';

import getLanguageService from '../src/apidom-language-service.ts';
import { Format, LanguageService } from '../src/apidom-language-types.ts';
import { config } from '../src/config/config.ts';
import { parse } from '../src/parser-factory.ts';
import { correctPartialKeys } from '../src/utils/utils.ts';

let documents = 0;
// parsed documents are cached by location
const createDocument = (text: string): TextDocument => {
  documents += 1;
  return TextDocument.create(`foo://bar/partial-${documents}.yaml`, 'yaml', 0, text);
};

/** The lines that are corrected, by line number. */
const getCorrections = async (text: string): Promise<Record<number, string>> => {
  const document = createDocument(text);
  const corrected = correctPartialKeys(await parse(document, undefined), document, false);
  if (corrected === undefined) return {};

  assert.lengthOf(corrected, text.length, 'offsets are kept');
  const lines = text.split('\n');
  return Object.fromEntries(
    corrected
      .split('\n')
      .map((line, index) => [index, line] as const)
      .filter(([index, line]) => line !== lines[index]),
  );
};

const openapi = (...lines: string[]): string => ['openapi: 3.1.0', ...lines, ''].join('\n');

describe('partial keys and YAML syntax errors', function () {
  context('correctPartialKeys', function () {
    it('should correct the first key of an object', async function () {
      const text = openapi('info:', '  tit', '  version: b', 'paths: {}');

      assert.deepEqual(await getCorrections(text), { 2: '  ti:' });
      assert.deepEqual(await getCorrections(text.replaceAll('\n', '\r\n')), { 2: '  ti:\r' });
    });

    it('should correct a key followed by blank and comment lines', async function () {
      assert.deepEqual(
        await getCorrections(openapi('info:', '  tit', '', '  # note', '  version: b')),
        { 2: '  ti:' },
      );
    });

    it('should correct consecutive keys', async function () {
      assert.deepEqual(
        await getCorrections(openapi('info:', '  tit', '  ver', '  description: x')),
        { 2: '  ti:', 3: '  ve:' },
      );
    });

    it('should correct a key followed by a list', async function () {
      assert.deepEqual(
        await getCorrections(
          openapi(
            'paths:',
            '  /a:',
            '    get:',
            '      tag',
            '        - x',
            '      operationId: y',
          ),
        ),
        { 4: '      ta:' },
      );
    });

    it('should correct the first key of a list item', async function () {
      assert.deepEqual(await getCorrections(openapi('tags:', '  - nam', '    description: tt')), {
        2: '  - na:',
      });
    });

    it('should leave out a key without a space after its colon', async function () {
      assert.deepEqual(await getCorrections(openapi('info:', '  title:a', '  version: b')), {
        2: '  #itle:a',
      });
      assert.deepEqual(
        await getCorrections(openapi('info:', '  title:Sample API', '  version: b')),
        {
          2: '  #itle:Sample API',
        },
      );
    });

    it('should not alter multi-line text after a partial key', async function () {
      for (const description of [
        ["  description: 'some long text", "    continues here'"],
        ['  description: |', '    first', '    second'],
        ['  description: some', '    more', '    text'],
      ]) {
        assert.deepEqual(
          await getCorrections(
            openapi('info:', '  tit', '  version: b', ...description, '  summary: x', 'paths: {}'),
          ),
          { 2: '  ti:' },
        );
      }
    });

    it('should not alter multi-line text above an error', async function () {
      for (const lines of [
        ['info:', '  description: first', '    second', '    third: x'],
        ['info:', '  description: |', '    first', '    second', '  version: b: c'],
        ['info:', '  description: "first', '    second', '    third" junk'],
      ]) {
        assert.deepEqual(await getCorrections(openapi(...lines)), {});
      }
    });

    it('should correct a key below a long tag or value in linear time', async function () {
      assert.deepEqual(
        await getCorrections(openapi('info: &a !b', '  tit', '  version: b', 'paths: {}')),
        { 2: '  ti:' },
      );
      assert.deepEqual(
        await getCorrections(openapi(`info: ${'!'.repeat(60)} a`, '  tit', '  version: b')),
        {},
      );
    });

    it('should not alter flow collections', async function () {
      for (const lines of [
        ['info:', '  license: {', '    name: x', '    url: http://a.b', '  }', 'paths: {}'],
        ['tags: [', '  {name: a}', ']', 'x-b: c: d', 'paths: {}'],
        ['paths: {}', 'x-a: {', '  b: 1', '}', '---', 'foo: 1'],
      ]) {
        assert.deepEqual(await getCorrections(openapi(...lines)), {});
      }
    });
  });

  context('language service', function () {
    let languageService: LanguageService;

    before(function () {
      languageService = getLanguageService({ metadata: config() });
    });

    after(function () {
      languageService.terminate();
    });

    const validate = (text: string): Promise<Diagnostic[]> =>
      languageService.doValidation(createDocument(text));

    const getMessages = async (text: string): Promise<string[]> =>
      (await validate(text)).map(({ message }) => String(message));

    const complete = async (text: string): Promise<string[]> => {
      const document = createDocument(text.replaceAll('|', ''));
      const result = await languageService.doCompletion(
        document,
        document.positionAt(text.indexOf('|')),
      );
      return (result?.items ?? []).map(({ label }) => label);
    };

    it('should not report the parent of a partial key as having a wrong type', async function () {
      for (const lines of [
        ['info:', '  tit', '  version: b', 'paths: {}'],
        ['info:', '  tit', '  ver', '  description: x', 'paths: {}'],
        ['info:', '  title:a', '  version: b', 'paths: {}'],
        ['tags:', '  - nam', '    description: tt', 'paths: {}'],
        ['paths:', '  /a:', '    get:', '      tag', '        - x', '      operationId: y'],
      ]) {
        const messages = await getMessages(openapi(...lines));

        assert.include(messages, '(Error YAML syntax error)');
        assert.isEmpty(messages.filter((message) => /must be/.test(message)));
      }
    });

    it('should complete a key between other keys', async function () {
      assert.include(
        await complete(
          openapi('info:', '  title: a', '  version: b', '  sum|', '  description: c', 'paths: {}'),
        ),
        'summary',
      );
    });

    it('should complete a key when the document has another partial key', async function () {
      assert.include(
        await complete(
          openapi('info:', '  tit', '  version: b', 'paths:', '  /a:', '    get:', '      summ|'),
        ),
        'summary',
      );
    });

    it('should not dereference a document with a syntax error', async function () {
      const document = createDocument(openapi('info:', '  title: a', '   version: b', 'paths: {}'));

      assert.strictEqual(await languageService.doDeref(document, { format: Format.YAML }), '');
    });

    it('should report parser warnings as warnings and validate the document', async function () {
      const [warning, ...others] = await validate(
        openapi('info:', '  title: 1', '  version: b', 'paths: {}', '---', 'foo: 1'),
      );

      assert.match(String(warning.message), /^Only first document/);
      assert.strictEqual(warning.severity, DiagnosticSeverity.Warning);
      assert.isTrue(others.some(({ message }) => /title/.test(String(message))));
    });

    it('should not report the rest of a single document as discarded', async function () {
      const messages = await getMessages(
        'openapi 3.1.0\ninfo:\n  title: a\n  version: b\npaths: {}\n',
      );

      assert.deepEqual(messages, ['(Error YAML syntax error)']);
    });
  });
});
