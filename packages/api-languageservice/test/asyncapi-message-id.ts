import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assert } from 'chai';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Diagnostic } from 'vscode-languageserver-types';

import getLanguageService from '../src/apidom-language-service.ts';
import { LanguageService } from '../src/apidom-language-types.ts';
import codes from '../src/config/codes.ts';
import { metadata } from './metadata.ts';
import { logPerformance, logLevel } from './test-utils.ts';

const readFixture = (name: string): string =>
  fs.readFileSync(
    fileURLToPath(new URL(`./fixtures/async/message/${name}`, import.meta.url)),
    'utf8',
  );

describe('asyncapi messageId uniqueness', function () {
  let languageService: LanguageService;

  before(function () {
    languageService = getLanguageService({
      metadata: metadata(),
      performanceLogs: logPerformance,
      logLevel,
    });
  });

  after(function () {
    languageService.terminate();
  });

  const validate = async (fixture: string, version: string): Promise<Diagnostic[]> =>
    languageService.doValidation(
      TextDocument.create(
        `foo://bar/${version}/${fixture}`,
        'yaml',
        0,
        readFixture(fixture).replace('asyncapi: 2.6.0', `asyncapi: ${version}`),
      ),
      { maxNumberOfProblems: 100, relatedInformation: false },
    );

  for (const version of ['2.4.0', '2.5.0', '2.6.0']) {
    it(`reports every message sharing a messageId in ${version}`, async function () {
      const result = await validate('message-id-duplicate.yaml', version);

      assert.deepEqual(
        result.map(({ code, message, range }) => ({ code, message, line: range.start.line })),
        [10, 13, 20, 26].map((line) => ({
          code: codes.ASYNCAPI2_MESSAGE_FIELD_MESSAGE_ID_UNIQUE,
          message: "'messageId' must be unique among all messages",
          line,
        })),
      );
    });

    it(`accepts distinct ids, repeated references and ids shared with message traits in ${version}`, async function () {
      assert.deepEqual(await validate('message-id-unique.yaml', version), []);
    });
  }

  it('reports messageId only as a not allowed field before 2.4.0', async function () {
    const result = await validate('message-id-duplicate.yaml', '2.3.0');

    assert.lengthOf(result, 4);
    assert.isTrue(result.every(({ code }) => code === codes.NOT_ALLOWED_FIELDS));
  });
});
