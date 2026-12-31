import { Element, isMemberElement, isStringElement } from '@speclynx/apidom-datamodel';
import { find } from '@speclynx/apidom-traverse';
import { toValue } from '@speclynx/apidom-core';
import { TextDocument } from 'vscode-languageserver-textdocument';

import { getSourceMap } from '../../utils/utils.ts';

interface CaretLine {
  /** Offset of the first character of the line. */
  start: number;
  /** Offset of the first character of the content. */
  contentStart: number;
  /** Offset after the last character of the content. */
  contentEnd: number;
}

/** The line of the caret when the caret is after its content, trailing spaces included. */
const getLineBeforeCaret = (textDocument: TextDocument, offset: number): CaretLine | undefined => {
  const { line } = textDocument.positionAt(offset);
  const start = textDocument.offsetAt({ line, character: 0 });
  const [text] = textDocument
    .getText()
    .slice(start)
    .split(/[\r\n]/, 1);
  const contentEnd = start + text.trimEnd().length;
  const contentStart = start + text.search(/\S/);

  return text.trim() === '' || offset < contentEnd
    ? undefined
    : { start, contentStart, contentEnd };
};

// `title:Sample`: a value is being typed, although the parser reads all of it as a key
const isUnspacedEntry = (text: string): boolean => /^[\w$-]+:\S/.test(text);

/**
 * The key the caret is after, when it has no `:` in the text yet and the parser recovered it.
 */
export const findPartialKey = (
  api: Element,
  textDocument: TextDocument,
  offset: number,
): Element | undefined => {
  const line = getLineBeforeCaret(textDocument, offset);
  if (!line) return undefined;

  const path = find(api, ({ node }) => {
    if (!isMemberElement(node) || !node.key) return false;
    const { offset: keyStart, endOffset } = getSourceMap(node.key as Element);
    return endOffset === line.contentEnd && keyStart >= line.contentStart;
  });
  const key = path && isMemberElement(path.node) ? (path.node.key as Element) : undefined;

  return key && !isUnspacedEntry(String(toValue(key))) ? key : undefined;
};

/**
 * Offset after the scalar the caret is after, when a key may be meant: the scalar is plain, and
 * starts on this line, below the key it is the value of.
 */
export const findPartialKeyScalar = (
  api: Element,
  textDocument: TextDocument,
  offset: number,
): number | undefined => {
  const line = getLineBeforeCaret(textDocument, offset);
  if (!line) return undefined;

  const path = find(api, ({ node }) => {
    if (!isMemberElement(node) || !isStringElement(node.value)) return false;
    const { offset: valueStart, endOffset } = getSourceMap(node.value);
    return (
      valueStart === line.contentStart &&
      endOffset! >= line.contentEnd &&
      getSourceMap(node.key as Element).endOffset! < line.start
    );
  });
  const text = textDocument.getText().slice(line.contentStart, line.contentEnd);

  return path && !isUnspacedEntry(text) ? line.contentEnd : undefined;
};
