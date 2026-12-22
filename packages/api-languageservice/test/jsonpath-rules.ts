import { assert } from 'chai';
import { TextDocument } from 'vscode-languageserver-textdocument';

import getLanguageService from '../src/apidom-language-service.ts';
import { config } from '../src/config/config.ts';
import { LinterGivenFormat, LinterMeta } from '../src/apidom-language-types.ts';
import { deepCopyMetadata } from '../src/utils/utils.ts';
import { logLevel } from './test-utils.ts';

const titleCamelCase = (code: number, given: string | string[]): LinterMeta => ({
  code,
  source: 'apilint',
  message: 'the title must be camelCase',
  severity: 3,
  linterFunction: 'apilintValueCasing',
  linterParams: ['camel'],
  given,
  givenFormat: LinterGivenFormat.JSONPATH,
});

// An invalid JSONPath expression is logged and skipped; the expressions and rules after it run.
describe('api-languageservice-jsonpath-rules', function () {
  const document = TextDocument.create(
    'foo://bar/jsonpath-rules.yaml',
    'yaml',
    0,
    'openapi: 3.1.0\ninfo:\n  title: Not Camel Case\n  version: 1.0.0\npaths: {}\n',
  );
  const codesWith = async (lint: LinterMeta[]) => {
    const metadata = deepCopyMetadata(config());
    metadata.rules = { openapi: { lint } };
    const languageService = getLanguageService({ logLevel, metadata });
    const codes = (await languageService.doValidation(document)).map(({ code }) => code);
    languageService.terminate();
    return codes;
  };

  it('runs the rules after a rule with an invalid expression', async function () {
    const codes = await codesWith([
      titleCamelCase(9900501, '$.info['),
      titleCamelCase(9900502, '$.info.title'),
    ]);

    assert.notInclude(codes, 9900501);
    assert.include(codes, 9900502);
  });

  it("runs a rule's other expressions after an invalid one", async function () {
    const codes = await codesWith([titleCamelCase(9900503, ['$.info[', '$.info.title'])]);

    assert.include(codes, 9900503);
  });
});
