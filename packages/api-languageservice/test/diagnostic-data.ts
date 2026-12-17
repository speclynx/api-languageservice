import { assert } from 'chai';
import { TextDocument } from 'vscode-languageserver-textdocument';

import getLanguageService from '../src/apidom-language-service.ts';
import { config } from '../src/config/config.ts';
import { LinterMeta, LinterMetaData } from '../src/apidom-language-types.ts';
import { deepCopyMetadata } from '../src/utils/utils.ts';
import { logLevel } from './test-utils.ts';

const describedParameter: LinterMeta = {
  code: 9900401,
  source: 'apilint',
  message: 'parameters must have a description',
  severity: 2,
  linterFunction: 'hasRequiredField',
  linterParams: ['description'],
  marker: 'key',
  data: {
    quickFix: [
      { message: 'add a description', action: 'addChild', snippetYaml: 'description: \n' },
    ],
  },
};
const exampledParameter: LinterMeta = {
  code: 9900402,
  source: 'apilint',
  message: 'parameters must have an example',
  severity: 2,
  linterFunction: 'hasRequiredField',
  linterParams: ['example'],
  marker: 'key',
};

describe('api-languageservice-diagnostic-data', function () {
  const document = TextDocument.create(
    'foo://bar/diagnostic-data.yaml',
    'yaml',
    0,
    'openapi: 3.1.0\ninfo:\n  title: Pets\n  version: 1.0.0\npaths:\n  /pets:\n    get:\n      parameters:\n        - name: limit\n          in: query\n        - name: offset\n          in: query\n',
  );

  it('gives each diagnostic of a rule its own copy of the data', async function () {
    const metadata = deepCopyMetadata(config());
    metadata.metadataMaps.openapi.parameter.lint!.push(describedParameter);
    const languageService = getLanguageService({ logLevel, metadata });

    const diagnostics = await languageService.doValidation(document);

    const described = diagnostics.filter(({ code }) => code === describedParameter.code);
    assert.lengthOf(described, 2);
    const [first, second] = described.map(({ data }) => data as LinterMetaData);
    assert.deepEqual(first, describedParameter.data);
    assert.deepEqual(second, describedParameter.data);
    assert.notStrictEqual(first, second);
    assert.notStrictEqual(first, describedParameter.data);
    assert.notStrictEqual(first.quickFix, second.quickFix);
    assert.notStrictEqual(first.quickFix![0], second.quickFix![0]);
    languageService.terminate();
  });

  it('gives no data to the diagnostics of a rule without it', async function () {
    const metadata = deepCopyMetadata(config());
    metadata.metadataMaps.openapi.parameter.lint!.push(exampledParameter);
    const languageService = getLanguageService({ logLevel, metadata });

    const diagnostics = await languageService.doValidation(document);

    const exampled = diagnostics.filter(({ code }) => code === exampledParameter.code);
    assert.lengthOf(exampled, 2);
    for (const diagnostic of exampled) assert.notProperty(diagnostic, 'data');
    languageService.terminate();
  });

  it('keeps what is not plain data, and copies a cycle as a cycle', async function () {
    const format = (text: string) => text.trim();
    const data: Record<string, unknown> = { quickFix: [], format };
    data.self = data;
    const metadata = deepCopyMetadata(config());
    metadata.metadataMaps.openapi.parameter.lint!.push({
      ...exampledParameter,
      data: data as LinterMetaData,
    });
    const languageService = getLanguageService({ logLevel, metadata });

    const diagnostics = await languageService.doValidation(document);

    const [first, second] = diagnostics
      .filter(({ code }) => code === exampledParameter.code)
      .map((diagnostic) => diagnostic.data as Record<string, unknown>);
    assert.strictEqual(first.format, format);
    assert.strictEqual(first.self, first);
    assert.notStrictEqual(first, second);
    assert.notStrictEqual(first.quickFix, data.quickFix);
    languageService.terminate();
  });
});
