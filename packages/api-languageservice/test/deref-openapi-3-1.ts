import { assert } from 'chai';
import { TextDocument } from 'vscode-languageserver-textdocument';

import getLanguageService from '../src/apidom-language-service.ts';
import { Format, LanguageService, LanguageServiceContext } from '../src/apidom-language-types.ts';
import { metadata } from './metadata.ts';
import { logPerformance, logLevel } from './test-utils.ts';

// Without servers or a baseURI, the dereference command resolves against a file-system base.
// Up to ApiDOM 7.1.1, OpenAPI 3.1 Schema references under such a base were never resolved: the
// dereference threw on a local Schema reference. ApiDOM 7.2.0 resolves them, and keeps the
// referenced schema next to the keywords beside a $ref, where 7.1.1 merged those keywords into it.
describe('api-languageservice-deref-openapi-3-1', function () {
  const context: LanguageServiceContext = {
    metadata: metadata(),
    performanceLogs: logPerformance,
    logLevel,
  };

  it('dereferences a local Schema reference in a document without servers', async function () {
    const languageService: LanguageService = getLanguageService(context);
    const document = TextDocument.create(
      'foo://bar/openapi-3-1-local-schema-ref.yaml',
      'yaml',
      0,
      "openapi: 3.1.0\ninfo:\n  title: Pets\n  version: 1.0.0\npaths: {}\ncomponents:\n  schemas:\n    A:\n      $ref: '#/components/schemas/B'\n    B:\n      type: string\n",
    );

    const dereferenced = JSON.parse(
      await languageService.doDeref(document, { format: Format.JSON }),
    );

    assert.deepEqual(dereferenced.components.schemas.A, { type: 'string' });

    languageService.terminate();
  });

  it('combines a Schema reference with the keywords beside it', async function () {
    const languageService: LanguageService = getLanguageService(context);
    const document = TextDocument.create(
      'foo://bar/openapi-3-1-schema-ref-siblings.yaml',
      'yaml',
      0,
      "openapi: 3.1.0\ninfo:\n  title: Pets\n  version: 1.0.0\nservers:\n  - url: https://api.example.com\npaths: {}\ncomponents:\n  schemas:\n    Required:\n      $ref: '#/components/schemas/Pet'\n      required: [id]\n    Described:\n      $ref: '#/components/schemas/Pet'\n      description: a described pet\n    Pet:\n      type: object\n      properties:\n        id:\n          type: string\n",
    );
    const pet = { type: 'object', properties: { id: { type: 'string' } } };

    const { schemas } = JSON.parse(
      await languageService.doDeref(document, { format: Format.JSON }),
    ).components;

    // both apply to an instance, so the referenced schema joins allOf
    assert.deepEqual(schemas.Required, { required: ['id'], allOf: [pet] });
    // annotations are merged into the referenced schema
    assert.deepEqual(schemas.Described, { ...pet, description: 'a described pet' });

    languageService.terminate();
  });
});
