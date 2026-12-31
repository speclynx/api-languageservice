import { Element, ObjectElement } from '@speclynx/apidom-datamodel';
import { findAtOffset } from '@speclynx/apidom-traverse';
import { Range, TextEdit } from 'vscode-languageserver-types';
import { TextDocument } from 'vscode-languageserver-textdocument';

import { QuickFixData } from '../../apidom-language-types.ts';
import { getSourceMap, isArray, isMember, isObject, processPath } from '../../utils/utils.ts';

// a diagnostic on the root element marks the first characters of the document, not an element
const ROOT_MARKER_LENGTH = 5;

// what may precede a field on its line: indentation and the dashes of the lists it starts an item
// of, but no `? `, anchor or tag
const FIELD_PREFIX = /^\uFEFF?( *(?:- +)*)$/;

const hasRange = (element: Element, start: number, end: number): boolean => {
  const { offset, length } = getSourceMap(element);
  return offset === start && offset + length === end;
};

/**
 * The element a diagnostic marks: the root, the value of the marked key, or the element marked as
 * a whole (an item of a list has no key).
 */
function findMarkedElement(
  api: Element,
  start: number,
  end: number,
  isRuleOf: (element: Element) => boolean,
): Element | undefined {
  let element: Element | undefined = findAtOffset(api, {
    // an empty item of a list has no characters of its own
    offset: start === end ? start : start + 1,
    includeRightBound: true,
  })?.node;
  let marked: Element | undefined;
  while (element && !marked) {
    const { parent }: { parent?: Element } = element;
    // a member can have the range of the object it is the only field of
    if (!isMember(element) && hasRange(element, start, end)) {
      marked =
        parent && isMember(parent) && parent.key === element ? (parent.value as Element) : element;
    }
    element = parent;
  }

  if (start === 0 && end === ROOT_MARKER_LENGTH) {
    // a first key of the same length has the same range, the rule tells which one is meant
    if (!marked || isRuleOf(api)) return api;
    return isRuleOf(marked) ? marked : undefined;
  }
  return marked;
}

/** Whether an element is written inside `{...}` or `[...]`. */
function isInFlowCollection(element: Element, text: string): boolean {
  for (let { parent } = element; parent; { parent } = parent) {
    if (
      (isObject(parent) || isArray(parent)) &&
      /[{[]/.test(text.charAt(getSourceMap(parent).offset))
    ) {
      return true;
    }
  }
  return false;
}

/** The lines of a snippet without the blank ones around them, relative to the first one. */
function snippetLines(snippet: string): string[] {
  const lines = snippet
    .replace(/^(?:[ \t]*\r?\n)+/, '')
    .replace(/(?:\r?\n[ \t]*)+$/, '')
    .split(/\r?\n/);
  const { length } = lines[0].match(/^ */)![0];
  return lines.map((line) => line.slice(Math.min(length, line.match(/^ */)![0].length)));
}

/** A JSON snippet on one line, so that indentation does not matter, without a trailing comma. */
const flowSnippet = (snippet: string): string =>
  snippet
    .trim()
    .replace(/\s*\r?\n\s*/g, ' ')
    .replace(/\s*,$/, '');

/**
 * The object a diagnostic is about, or the one the `target` of the quick fix leads to from there.
 */
function resolveAddChildObject(
  api: Element,
  textDocument: TextDocument,
  markedRange: Range,
  quickFix: QuickFixData,
  isRuleOf: (element: Element) => boolean,
): ObjectElement | undefined {
  const marked = findMarkedElement(
    api,
    textDocument.offsetAt(markedRange.start),
    textDocument.offsetAt(markedRange.end),
    isRuleOf,
  );
  const object = marked && quickFix.target ? processPath(marked, quickFix.target, api) : marked;
  return object && isObject(object) ? object : undefined;
}

/**
 * The edit that adds a child to the JSON object a diagnostic is about, or to the one the
 * `target` of the quick fix leads to from there. The child becomes the first field, inserted
 * right after the opening brace, so the object keeps its layout and the document stays valid JSON.
 *
 * `undefined` when there is no such object, or when the fix has no JSON snippet.
 */
export function createJsonAddChildEdit(
  textDocument: TextDocument,
  api: Element,
  markedRange: Range,
  quickFix: QuickFixData,
  isRuleOf: (element: Element) => boolean,
): TextEdit | undefined {
  const { snippetJson } = quickFix;
  if (!snippetJson) return undefined;

  const object = resolveAddChildObject(api, textDocument, markedRange, quickFix, isRuleOf);
  if (!object) return undefined;

  const { offset, length } = getSourceMap(object);
  const text = textDocument.getText();
  if (length === 0 || text.charAt(offset) !== '{') return undefined;

  // keep the spaces written after the brace, so a one-line object stays on its line
  const spaces = text.slice(offset + 1).match(/^[ \t]*/)![0];
  const rest = text.slice(offset + 1 + spaces.length);
  const separator = object.length > 0 ? (/^\r?\n/.test(rest) ? ',' : ', ') : '';
  return TextEdit.insert(
    textDocument.positionAt(offset + 1 + spaces.length),
    `${flowSnippet(snippetJson)}${separator}`,
  );
}

/**
 * The edit that adds a child to the YAML mapping a diagnostic is about, or to the one the
 * `target` of the quick fix leads to from there. The child becomes the first field and is written
 * in the style of the mapping.
 *
 * `undefined` when there is no such mapping, or when it is written in a way the child cannot be
 * safely added to: no edit is better than one that breaks the document.
 *
 * `isRuleOf` tells whether the diagnostic is of a rule of the given element.
 */
export function createYamlAddChildEdit(
  textDocument: TextDocument,
  api: Element,
  markedRange: Range,
  quickFix: QuickFixData,
  isRuleOf: (element: Element) => boolean,
): TextEdit | undefined {
  const { snippetYaml, snippetJson } = quickFix;

  const object = resolveAddChildObject(api, textDocument, markedRange, quickFix, isRuleOf);
  if (!object) return undefined;

  const text = textDocument.getText();
  const insert = (offset: number, newText: string): TextEdit =>
    TextEdit.insert(textDocument.positionAt(offset), newText);
  const lineStart = (offset: number): number => text.lastIndexOf('\n', offset - 1) + 1;
  // the column of a field as indentation, `undefined` when the line starts with something else
  const indentationOf = (offset: number): string | undefined =>
    text.slice(lineStart(offset), offset).match(FIELD_PREFIX)?.[1].replace(/-/g, ' ');

  const { offset, length } = getSourceMap(object);

  if (length > 0 && text.charAt(offset) === '{') {
    if (!snippetJson) return undefined;
    return insert(offset + 1, `${flowSnippet(snippetJson)}${object.length > 0 ? ', ' : ''}`);
  }

  const key = object.parent && isMember(object.parent) ? (object.parent.key as Element) : undefined;

  if (isInFlowCollection(object, text)) {
    // only `key: ` without a value can take a child, `[key: value]` cannot
    if (length > 0 || !key || !snippetJson) return undefined;
    const keyEnd = getSourceMap(key).offset + getSourceMap(key).length;
    const colon = text.slice(keyEnd).match(/^\s*:(?=\s*[,}\]])/);
    if (!colon) return undefined;
    return insert(keyEnd + colon[0].length, ` {${flowSnippet(snippetJson)}}`);
  }

  if (!snippetYaml) return undefined;
  const lines = snippetLines(snippetYaml);

  if (length > 0) {
    if (object.length === 0) return undefined;
    const firstKeyOffset = Math.min(
      ...object.map((_value: Element, fieldKey: Element) => getSourceMap(fieldKey).offset),
    );
    const indentation = indentationOf(firstKeyOffset);
    if (indentation === undefined) return undefined;
    return insert(firstKeyOffset, [...lines, ''].join(`\n${indentation}`));
  }

  // nothing is written yet, neither on the line nor, as an anchor could be, on the next ones
  const nothingFollows = (end: number, column: number): boolean => {
    const [rest, ...following] = text.slice(end).split(/\r?\n/);
    const next = following.find((line) => !/^\s*(?:#|$)/.test(line));
    return (
      /^(?:[ \t]+[&!]\S*)*[ \t]*(?:[ \t]#.*)?$/.test(rest) &&
      (next === undefined || next.search(/\S/) <= column)
    );
  };

  if (!key) {
    // an empty item of a list: the child goes right after the dash
    const indentation = indentationOf(offset - 1);
    if (text.charAt(offset - 1) !== '-' || indentation === undefined) return undefined;
    if (!nothingFollows(offset, indentation.length) || /^[ \t]+[&!]/.test(text.slice(offset))) {
      return undefined;
    }
    return insert(offset, ` ${lines.join(`\n${indentation}  `)}`);
  }

  // a key without a value: the child goes on a line of its own below the key
  const { offset: keyOffset, length: keyLength } = getSourceMap(key);
  const indentation = indentationOf(keyOffset);
  const colon = text.slice(keyOffset + keyLength).match(/^[ \t]*:/);
  if (indentation === undefined || !colon) return undefined;
  const valueOffset = keyOffset + keyLength + colon[0].length;
  if (!nothingFollows(valueOffset, indentation.length)) return undefined;
  const lineEnd = valueOffset + text.slice(valueOffset).match(/^[^\r\n]*/)![0].length;
  return insert(lineEnd, lines.map((line) => `\n${indentation}  ${line}`).join(''));
}
