import { assert } from 'chai';
import { Element, isArrayElement, isObjectElement } from '@speclynx/apidom-datamodel';
import { type Path, forEach } from '@speclynx/apidom-traverse';

import { parse } from '../src/parser-factory.ts';

// A JSON or YAML document with no API element is kept as a frozen tree with parents, as an API
// document's tree is, so that a walk over it can tell where each element sits.
describe('api-languageservice-parse-generic', function () {
  const documents = {
    yaml: 'a:\n  b: [1, 2]\n',
    json: '{"a": {"b": [1, 2]}}',
  };

  for (const [format, text] of Object.entries(documents)) {
    it(`freezes a generic ${format} document with its parents`, async function () {
      const parseResult = await parse(text, undefined);

      assert.isUndefined(parseResult.api);
      const root = parseResult.result;
      if (!isObjectElement(root)) assert.fail('the document is an object');
      assert.isTrue(Object.isFrozen(root));
      // as for an API document, the root has no parent and the parse result stays unfrozen
      assert.isUndefined(root.parent);
      assert.isFalse(Object.isFrozen(parseResult));
      const visited: Element[] = [];
      forEach(root, (path: Path<Element>) => {
        visited.push(path.node);
      });
      for (const element of visited.filter((visitedElement) => visitedElement !== root)) {
        assert.isTrue(Object.isFrozen(element), element.element);
        assert.isDefined(element.parent, element.element);
      }
      // a value's parent is its member, and the member's parent is the object
      const objectA = root.get('a');
      if (!isObjectElement(objectA)) assert.fail('a is an object');
      assert.strictEqual(objectA.parent?.parent, root);
      const items = objectA.get('b');
      assert.isTrue(isArrayElement(items));
      assert.strictEqual(items?.parent?.parent, objectA);
    });
  }

  it('parses an empty document, which has no root to freeze', async function () {
    const parseResult = await parse('', undefined);

    assert.isUndefined(parseResult.result);
  });

  it('leaves a generic document unfrozen when asked to', async function () {
    const parseResult = await parse(documents.yaml, undefined, true, false);

    assert.isFalse(Object.isFrozen(parseResult.result));
  });
});
