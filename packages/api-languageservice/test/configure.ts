import { assert } from 'chai';
import { TextDocument } from 'vscode-languageserver-textdocument';

import getLanguageService from '../src/apidom-language-service.ts';
import { config } from '../src/config/config.ts';
import { LanguageSettings, LinterMeta, Metadata } from '../src/apidom-language-types.ts';
import { deepCopyMetadata } from '../src/utils/utils.ts';
import { logLevel } from './test-utils.ts';

const ownerRule: LinterMeta = {
  code: 9900301,
  source: 'apilint',
  message: 'info must name its owner',
  severity: 2,
  linterFunction: 'hasRequiredField',
  linterParams: ['x-owner'],
  marker: 'key',
};

const metadataWithOwnerRule = (): Metadata => {
  const metadata = deepCopyMetadata(config());
  metadata.metadataMaps.openapi.info.lint!.push(ownerRule);
  return metadata;
};

// The settings a host passes to configure() without a document cache of its own.
const settingsWith = (metadata: Metadata): LanguageSettings => ({
  metadata,
  validate: true,
  logLevel,
  validationContext: { semanticValidation: true, semanticLinting: true },
});

describe('api-languageservice-configure', function () {
  const document = TextDocument.create(
    'foo://bar/configure.yaml',
    'yaml',
    0,
    'openapi: 3.1.0\ninfo:\n  title: Pets\npaths: {}\n',
  );

  it('keeps validating when the settings omit the document cache', async function () {
    const languageService = getLanguageService({ logLevel });
    const before = await languageService.doValidation(document);
    assert.isNotEmpty(before);

    languageService.configure(settingsWith(config()));

    assert.deepEqual(await languageService.doValidation(document), before);
    languageService.terminate();
  });

  it('parses with the metadata the settings give', async function () {
    const languageService = getLanguageService({ logLevel });
    const codes = async () =>
      (await languageService.doValidation(document)).map((diagnostic) => diagnostic.code);
    assert.notInclude(await codes(), ownerRule.code);

    languageService.configure(settingsWith(metadataWithOwnerRule()));
    assert.include(await codes(), ownerRule.code);

    languageService.configure(settingsWith(config()));
    assert.notInclude(await codes(), ownerRule.code);
    languageService.terminate();
  });

  it('keeps validating after configure() without settings', async function () {
    const languageService = getLanguageService({ logLevel });
    const before = await languageService.doValidation(document);

    languageService.configure();

    assert.deepEqual(await languageService.doValidation(document), before);
    languageService.terminate();
  });

  it('keeps the metadata when the settings omit it', async function () {
    // rules with given reach the services through their settings, not through the parsed tree
    const ownerGivenRule: LinterMeta = { ...ownerRule, code: 9900302, given: 'info' };
    const metadata = deepCopyMetadata(config());
    metadata.rules = { openapi: { lint: [ownerGivenRule] } };
    const languageService = getLanguageService({ logLevel });
    languageService.configure(settingsWith(metadata));

    languageService.configure({ ...settingsWith(config()), metadata: undefined });

    const codes = (await languageService.doValidation(document)).map(({ code }) => code);
    assert.include(codes, ownerGivenRule.code);
    languageService.terminate();
  });

  it('parses again when the same metadata object comes back changed', async function () {
    const languageService = getLanguageService({ logLevel });
    const metadata = deepCopyMetadata(config());
    languageService.configure(settingsWith(metadata));
    const codes = async () =>
      (await languageService.doValidation(document)).map((diagnostic) => diagnostic.code);
    assert.notInclude(await codes(), ownerRule.code);

    const { info } = metadata.metadataMaps.openapi;
    metadata.metadataMaps.openapi = {
      ...metadata.metadataMaps.openapi,
      info: { ...info, lint: [...info.lint!, ownerRule] },
    };
    languageService.configure(settingsWith(metadata));

    assert.include(await codes(), ownerRule.code);
    languageService.terminate();
  });

  it('parses with the default content language the settings give', async function () {
    // no detector recognizes the fragment, so it is parsed as the default content language
    const fragment = TextDocument.create(
      'foo://bar/fragment.yaml',
      'yaml',
      0,
      'info:\n  title: Pets\n',
    );
    const languageService = getLanguageService({ logLevel, metadata: metadataWithOwnerRule() });
    const codes = async () =>
      (await languageService.doValidation(fragment)).map((diagnostic) => diagnostic.code);
    assert.notInclude(await codes(), ownerRule.code);

    languageService.configure({
      ...settingsWith(metadataWithOwnerRule()),
      defaultContentLanguage: {
        namespace: 'openapi',
        version: '3.1.0',
        mediaType: 'application/vnd.oai.openapi;version=3.1.0',
      },
    });

    assert.include(await codes(), ownerRule.code);
    languageService.terminate();
  });
});
