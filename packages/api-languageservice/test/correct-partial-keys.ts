import { assert } from 'chai';
import { TextDocument } from 'vscode-languageserver-textdocument';

import { parse } from '../src/parser-factory.ts';
import { correctPartialKeys } from '../src/utils/utils.ts';

describe('correctPartialKeys', function () {
  const correct = async (lines: string[], eol = '\n'): Promise<string[] | undefined> => {
    const doc = TextDocument.create('foo://bar/partial.yaml', 'yaml', 0, lines.join(eol));
    const result = await parse(doc, undefined);
    return correctPartialKeys(result, doc, false)?.split(eol);
  };

  // the last character of the partial key is replaced, which keeps the offsets of the document
  it('should correct a partial key above the reported error', async function () {
    const lines = ["asyncapi: '2.2.0'", 'info:', '  tit', "  version: '1.0.0'", ''];
    const expected = ["asyncapi: '2.2.0'", 'info:', '  ti:', "  version: '1.0.0'", ''];

    assert.deepEqual(await correct(lines), expected);
    assert.deepEqual(await correct(lines, '\r\n'), expected);
  });

  it('should correct a partial key followed by blank and comment lines', async function () {
    assert.deepEqual(
      await correct([
        "asyncapi: '2.2.0'",
        'info:',
        '  tit',
        '',
        '  # note',
        "  version: '1.0.0'",
        '',
      ]),
      ["asyncapi: '2.2.0'", 'info:', '  ti:', '', '  # note', "  version: '1.0.0'", ''],
    );
  });

  it('should not alter a key the parser recovers on its own', async function () {
    assert.isUndefined(
      await correct(["asyncapi: '2.2.0'", 'inf', '  title: a', 'channels: {}', '']),
    );
  });

  it('should not alter text above an error that is indented less', async function () {
    const lines = [
      "asyncapi: '2.2.0'",
      'info:',
      '  description: |',
      '    some text',
      '  foo',
      'channels: {}',
      '',
    ];
    const corrected = await correct(lines);

    assert.strictEqual(corrected?.[3], '    some text');
  });
});
