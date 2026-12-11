import { Element, isArrayElement, isMemberElement } from '@speclynx/apidom-datamodel';
import { type Path } from '@speclynx/apidom-traverse';
import { toValue } from '@speclynx/apidom-core';

/**
 * A member key as a path segment, as Spectral keys the value under it. A scalar key gives `String()`
 * of its value: `1`, `1.0` and `true` give `'1'`, `'1'` and `'true'`, and `null` gives `'null'`,
 * where ApiDOM's `toValue` of the object holding it uses `''`. The segment follows ApiDOM's parse,
 * which keeps `~` and `Null` as strings where Spectral reads null, and has already rounded an
 * integer key beyond 2^53. A collection as key, which YAML allows and Spectral drops, gives its
 * JSON text, so that it cannot be taken for a scalar key.
 */
const keySegment = (key: Element): string => {
  const value = toValue(key);
  return value !== null && typeof value === 'object' ? JSON.stringify(value) : String(value);
};

/**
 * The written path of the element a traversal path leads to: the member keys and array indexes
 * from the root, as `Path.getPathKeys()` gives them. A member's key and the member itself have
 * the path of the object holding them. Unlike `getPathKeys()`, which throws below a key that is
 * not a string, such a key is turned into a segment as `keySegment` says.
 *
 * The path is where the element is written only on the tree as parsed, traversed from the
 * document's root element (the parse result's `result`): traversed from the parse result itself,
 * every path would start with the root's index, and on a dereferenced copy an element reached
 * through a `$ref` gets the path of that use.
 */
export function writtenPath(path: Path<Element>): Array<string | number> {
  const segments: Array<string | number> = [];
  let current: Path<Element> | null = path;
  while (current !== null && current.key !== undefined) {
    const { key, parent } = current;
    const parentPath: Path<Element> | null = current.parentPath;
    if (isMemberElement(parent) && key === 'value') {
      segments.unshift(keySegment(parent.key as Element));
    } else if (isArrayElement(parentPath?.node) && typeof key === 'number') {
      segments.unshift(key);
    }
    current = parentPath;
  }
  return segments;
}
