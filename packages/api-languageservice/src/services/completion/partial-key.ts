import {
  Element,
  isArrayElement,
  isBooleanElement,
  isMemberElement,
  isNullElement,
  isNumberElement,
  isStringElement,
} from '@speclynx/apidom-datamodel';
import { find } from '@speclynx/apidom-traverse';
import { TextDocument } from 'vscode-languageserver-textdocument';

import { getSourceMap } from '../../utils/utils.ts';

interface CaretLine {
  /** Offset of the first character of the line. */
  start: number;
  /** Offset of the first character of the content. */
  contentStart: number;
  /** Offset after the last character of the content, without a comment. */
  contentEnd: number;
}

/**
 * The line of the caret when the caret is in its content or at the end of it. The spaces that
 * follow the content count as its end, unless a comment comes after them.
 */
const getCaretLine = (textDocument: TextDocument, offset: number): CaretLine | undefined => {
  const { line } = textDocument.positionAt(offset);
  const start = textDocument.offsetAt({ line, character: 0 });
  const [text] = textDocument
    .getText()
    .slice(start)
    .split(/[\r\n]/, 1);
  const comment = text.search(/(?<=^|\s)#/);
  const content = comment === -1 ? text : text.slice(0, comment);
  const contentEnd = start + content.trimEnd().length;
  const contentStart = start + content.search(/\S/);

  const caretEnd = comment === -1 ? start + content.length : contentEnd;

  return content.trim() === '' || offset <= contentStart || offset > caretEnd
    ? undefined
    : { start, contentStart, contentEnd };
};

const isScalar = (node: unknown): boolean =>
  isStringElement(node) || isNumberElement(node) || isBooleanElement(node) || isNullElement(node);

/**
 * `title:Sample`: a value is being typed, although the parser reads all of it as a key. A key may
 * contain a `:`, as in `/pets:batch: {}`, when another one separates it from its value.
 */
export const isUnspacedEntry = (line: string): boolean => {
  const content = line.replace(/(?<=^|\s)#.*/, '');

  return /^[^\s:]+:\S/.test(content) && !/:(?:\s|$)/.test(content);
};

/**
 * The key the caret is in or after, when it has no `:` in the text yet and the parser recovered it.
 */
export const findPartialKey = (
  api: Element,
  textDocument: TextDocument,
  offset: number,
): Element | undefined => {
  const line = getCaretLine(textDocument, offset);
  if (!line) return undefined;

  const path = find(api, ({ node }) => {
    if (!isMemberElement(node) || !node.key) return false;
    const { offset: keyStart, endOffset } = getSourceMap(node.key as Element);
    return endOffset === line.contentEnd && keyStart >= line.contentStart && keyStart < offset;
  });
  if (!path || !isMemberElement(path.node)) return undefined;

  const key = path.node.key as Element;
  const text = textDocument.getText().slice(getSourceMap(key).offset, line.contentEnd);

  return isUnspacedEntry(text) ? undefined : key;
};

/**
 * The text with a `:` after the scalar the caret is in or after, when that scalar may be a key: it is on
 * lines of its own, and the only content below a key or a `-`. YAML reads several partial
 * keys in a row as one such scalar; the other ones become comments, which keeps all offsets.
 */
export const repairPartialKeyScalar = (
  api: Element,
  textDocument: TextDocument,
  offset: number,
): string | undefined => {
  const line = getCaretLine(textDocument, offset);
  if (!line) return undefined;

  const text = textDocument.getText();
  // with a tag or an anchor it is a value
  if (/^[!&]/.test(text.slice(line.contentStart, line.contentEnd))) return undefined;
  if (isUnspacedEntry(text.slice(line.contentStart, line.contentEnd))) return undefined;

  const path = find(api, ({ node }) => {
    if (!isScalar(node)) return false;
    const { offset: start, endOffset } = getSourceMap(node);
    return start <= line.contentStart && endOffset! >= line.contentEnd;
  });
  if (!path) return undefined;

  const scalar = path.node as Element;
  const { offset: scalarStart, endOffset: scalarEnd } = getSourceMap(scalar);
  const { parent } = scalar;
  const isValue = isMemberElement(parent) && parent.value === scalar;
  const container = isValue ? parent.parent : parent;
  if (!isValue && !isArrayElement(parent)) return undefined;
  // in a flow collection, a scalar on a line of its own is an item or a value
  if (container && '[{'.includes(text.charAt(getSourceMap(container).offset))) return undefined;

  const indentation = line.contentStart - line.start;
  const scalarLineStart = textDocument.offsetAt({
    line: textDocument.positionAt(scalarStart).line,
    character: 0,
  });
  if (text.slice(scalarLineStart, scalarStart).trim() !== '') return undefined;
  if (scalarStart - scalarLineStart !== indentation) return undefined;

  const before = text.slice(scalarStart, line.contentStart);
  const after = text.slice(line.contentEnd, scalarEnd!);
  // several words on a line are text, not partial keys
  const others = `${before}\n${after}`.split(/[\r\n]+/).filter((other) => other.trim() !== '');
  if (others.some((other) => /\S\s+\S/.test(other))) return undefined;
  const comment = (lines: string): string => lines.replace(/^([ \t]*)[^\s]/gm, '$1#');

  return [
    text.slice(0, scalarStart),
    comment(before),
    text.slice(line.contentStart, line.contentEnd),
    ':',
    comment(after),
    text.slice(scalarEnd!),
  ].join('');
};
