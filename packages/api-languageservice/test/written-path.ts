import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assert } from 'chai';
import { Element, isStringElement } from '@speclynx/apidom-datamodel';
import { type Path, forEach } from '@speclynx/apidom-traverse';
import { toValue } from '@speclynx/apidom-core';

import { parse } from '../src/parser-factory.ts';
import { writtenPath } from '../src/utils/written-path.ts';

const fixturesDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

// Every path of a document's tree, with the element it leads to.
const pathsOf = async (text: string): Promise<Path<Element>[]> => {
  const { result } = await parse(text, undefined);
  const paths: Path<Element>[] = [];
  if (result) forEach(result, (elementPath: Path<Element>) => paths.push(elementPath));
  return paths;
};

describe('api-languageservice-written-path', function () {
  it('equals Path.getPathKeys() wherever that gives a path, on every fixture', async function () {
    this.timeout(120000);
    const fixtureFiles = fs
      .readdirSync(fixturesDirectory, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.(json|ya?ml)$/.test(file));
    let compared = 0;
    for (const file of fixtureFiles) {
      const text = fs.readFileSync(path.join(fixturesDirectory, file), 'utf8');
      for (const elementPath of await pathsOf(text)) {
        let expected: PropertyKey[];
        try {
          expected = elementPath.getPathKeys();
        } catch (error) {
          // below a key that is not a string, which the next test covers
          if (error instanceof TypeError && /MemberElement\.key/.test(error.message)) continue;
          throw error;
        }
        assert.deepEqual(writtenPath(elementPath), expected, file);
        compared += 1;
      }
    }
    assert.isAbove(compared, 100000);
  });

  it('stringifies keys that are not strings, where Path.getPathKeys() throws', async function () {
    const paths = await pathsOf('1:\n  a: b\ntrue:\n  - x\n');
    // the string value (a member's value or an array item, not a key) with this content
    const pathTo = (value: string) => {
      const found = paths.find(
        ({ node, key }) => isStringElement(node) && key !== 'key' && toValue(node) === value,
      );
      if (!found) assert.fail(`no element ${value}`);
      return found;
    };

    assert.deepEqual(writtenPath(pathTo('b')), ['1', 'a']);
    assert.deepEqual(writtenPath(pathTo('x')), ['true', 0]);
    const scalarKeys = await pathsOf('null:\n  a: b\n1.0:\n  e: f\n');
    const scalarKeyPathTo = (value: string) =>
      writtenPath(scalarKeys.find(({ node, key }) => key !== 'key' && toValue(node) === value)!);
    // as Spectral keys them
    assert.deepEqual(scalarKeyPathTo('b'), ['null', 'a']);
    assert.deepEqual(scalarKeyPathTo('f'), ['1', 'e']);
    // ApiDOM's own path throws below such a key; once it stops, writtenPath can defer to it
    assert.throws(() => pathTo('b').getPathKeys(), TypeError);
  });

  it('names a collection used as a key by its JSON text', async function () {
    const paths = await pathsOf('? [a]\n: x\na: y\n');
    const pathTo = (value: string) =>
      writtenPath(paths.find(({ node, key }) => key === 'value' && toValue(node) === value)!);

    assert.deepEqual(pathTo('x'), ['["a"]']);
    assert.deepEqual(pathTo('y'), ['a']);
  });

  it('gives a member and its key the path of the object holding them', async function () {
    const paths = await pathsOf('{"a": {"b": 1}}');
    const keyB = paths.find(({ node, key }) => key === 'key' && toValue(node) === 'b');
    if (!keyB) assert.fail('no key b');

    assert.deepEqual(writtenPath(keyB), ['a']);
    assert.deepEqual(writtenPath(keyB.parentPath!), ['a']);
  });
});
