import { TextDocument } from 'vscode-languageserver-textdocument';

/**
 * Finds half-typed keys in YAML documents with syntax errors, e.g. `tit` in
 *
 * ```yaml
 * info:
 *   tit
 *   version: 1.0.0
 * ```
 *
 * The parser recovers from them by reading `tit` as the value of `info`, and reports the error on
 * the content that follows. Whether a line holds such a key is therefore decided from the lines
 * above it: it must be where a key of a block mapping belongs, and not in a multi-line scalar or a
 * flow collection.
 */

interface Line {
  /** Column of the first character, the dash included when the line is a sequence item. */
  start: number;
  /** Column of the content, after the dashes when the line is a sequence item. */
  column: number;
  isItem: boolean;
  /** A `word` is a partial key when it is where a key belongs, and a scalar otherwise. */
  kind: 'key' | 'word' | 'closing' | 'empty' | 'other';
  /** Text of the content, without a trailing comment. */
  content: string;
  /** Value on the line of a key, as written. */
  value: string;
}

interface Edit {
  offset: number;
  char: string;
}

const KEY = /^(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^"'].*?):(?:\s+(.*))?$/;
// a plain scalar without spaces, which is what a key looks like while it is typed
const WORD = /^[^\s\-?:,[\]{}#&*!|>'"%@`]\S*$/;
// a key and its value without the space between them, e.g. `title:Sample API`
const UNSPACED_KEY = /^[\w$][\w$./-]*:\S/;
const DOCUMENT_MARKER = /^(?:---|\.\.\.)(?:\s|$)/;

const stripComment = (text: string): string => text.replace(/(^|\s)#.*$/, '').trimEnd();

/** Whether a key has nothing but an anchor, a tag or a comment on its line. */
const hasNoValue = (line: Line): boolean =>
  stripComment(line.value)
    .split(/\s+/)
    .every((token) => token === '' || /^[&!]/.test(token));

/** Whether a quoted scalar or a flow collection starts in the text and does not end in it. */
const isUnclosed = (text: string): boolean => {
  if (text.startsWith('"')) return !/^"(?:[^"\\]|\\[^])*"/.test(text);
  if (text.startsWith("'")) return !/^'(?:[^']|'')*'/.test(text);
  if (!/^[[{]/.test(text)) return false;
  const structure = text.replace(/"(?:[^"\\]|\\[^])*"|'(?:[^']|'')*'/g, '');
  return (structure.match(/[[{]/g) ?? []).length > (structure.match(/[\]}]/g) ?? []).length;
};

const readLine = (text: string): Line | undefined => {
  if (/^\s*(?:#|$)/.test(text)) return undefined;

  const start = text.search(/\S/);
  const dashes = /^(?:-\s+)*(?:-$)?/.exec(text.slice(start))![0];
  const column = start + dashes.length;
  const raw = text.slice(column).trimEnd();
  const content = stripComment(raw);
  const key = KEY.exec(raw) && KEY.exec(content) ? KEY.exec(raw) : null;

  let kind: Line['kind'] = 'other';
  if (content === '') kind = 'empty';
  else if (/^[\]}]/.test(content)) kind = 'closing';
  else if (key) kind = 'key';
  else if (WORD.test(content) || UNSPACED_KEY.test(content)) kind = 'word';

  return { start, column, isItem: dashes !== '', kind, content, value: key?.[1] ?? '' };
};

class PartialKeyFinder {
  private readonly texts: string[];
  private readonly lines = new Map<number, Line | undefined>();

  constructor(text: string) {
    this.texts = text.split(/\r\n|\r|\n/);
  }

  public line(index: number): Line | undefined {
    if (!this.lines.has(index)) {
      const text = this.texts[index];
      this.lines.set(index, text === undefined ? undefined : readLine(text));
    }
    return this.lines.get(index);
  }

  /** Whether content follows the line that a scalar on that line could not have after it. */
  public hasMappingContext(index: number): boolean {
    const line = this.line(index);
    if (!line) return false;
    let next = index + 1;
    while (next < this.texts.length && !this.line(next)) next += 1;
    const following = this.line(next);
    if (following && !DOCUMENT_MARKER.test(this.texts[next]) && following.start >= line.column) {
      return true;
    }
    if (line.isItem) return false;
    let previous = index - 1;
    while (previous >= 0 && (this.line(previous)?.start ?? Infinity) > line.column) previous -= 1;
    return this.line(previous)?.column === line.column;
  }

  /**
   * Lines with a partial key at the given line and above it: the preceding siblings up to the
   * closest complete key, and the parents. None when the line turns out to be inside a scalar or a
   * flow collection.
   */
  public find(index: number): number[] {
    const origin = this.line(index);
    if (!origin || DOCUMENT_MARKER.test(this.texts[index])) return [];

    const found: number[] = [];
    if (origin.kind === 'word' && (!origin.isItem || this.hasMappingContext(index))) {
      found.push(index);
    }
    // the indentation of the collection being walked, and whether it is a sequence
    let indent = origin.start;
    let inSequence = origin.isItem;
    // whether the siblings above can still be part of the scalar the parser recovered
    let open = true;

    for (let i = index - 1; i >= 0; i -= 1) {
      if (DOCUMENT_MARKER.test(this.texts[i])) break;
      const line = this.line(i);
      if (!line || line.kind === 'closing' || line.start > indent) continue;

      if (line.isItem) {
        if (line.start === indent) continue;
        if (line.column > indent || line.kind === 'other') return [];
        const isSibling = line.column === indent;
        if (line.kind === 'key') {
          if (isSibling ? this.isUnclosedAt(i, found.at(-1) ?? index) : !hasNoValue(line)) {
            return [];
          }
        } else if (line.kind === 'word' && (open || !isSibling)) {
          found.push(i);
        }
        indent = line.start;
        inSequence = true;
        open = false;
      } else if (line.start === indent && !inSequence) {
        if (!open) continue;
        if (line.kind === 'key') {
          if (this.isUnclosedAt(i, found.at(-1) ?? index)) return [];
          open = false;
        } else if (line.kind === 'word') {
          found.push(i);
        } else {
          return [];
        }
      } else {
        if (line.kind === 'key' && hasNoValue(line)) {
          open = false;
        } else if (line.kind === 'word') {
          found.push(i);
          open = true;
        } else {
          return [];
        }
        indent = line.start;
        inSequence = false;
      }
    }
    return found;
  }

  private isUnclosedAt(index: number, end: number): boolean {
    return isUnclosed([this.line(index)!.value, ...this.texts.slice(index + 1, end)].join('\n'));
  }
}

/**
 * Edits that make the partial keys around the given error ranges parse. Each replaces one
 * character, so that the offsets of the document stay valid.
 */
const getEdits = (textDocument: TextDocument, ranges: { line: number; endLine: number }[]) => {
  const finder = new PartialKeyFinder(textDocument.getText());
  const indexes = new Set<number>();

  for (const { line, endLine } of ranges) {
    finder.find(line).forEach((index) => indexes.add(index));
    // the parser reports what it recovers after an error as one range, other partial keys included
    for (let i = line + 1; i <= endLine; i += 1) {
      if (finder.line(i)?.kind === 'word' && finder.hasMappingContext(i)) {
        finder.find(i).forEach((index) => indexes.add(index));
      }
    }
  }

  const edits: Edit[] = [];
  for (const index of indexes) {
    const { column, content } = finder.line(index)!;
    const offset = textDocument.offsetAt({ line: index, character: column });
    if (!content.includes(':')) {
      edits.push({ offset: offset + content.length - 1, char: ':' });
    } else if (column > 0) {
      // `title:a`, no room to add the space: leave the line out rather than change key or value
      edits.push({ offset, char: '#' });
    }
  }
  return edits;
};

/** The text with its partial keys corrected, or undefined when there are none. */
export const correctPartialKeysAt = (
  textDocument: TextDocument,
  ranges: { line: number; endLine: number }[],
): string | undefined => {
  const edits = getEdits(textDocument, ranges);
  if (edits.length === 0) return undefined;

  return edits.reduce(
    (text, { offset, char }) => `${text.slice(0, offset)}${char}${text.slice(offset + 1)}`,
    textDocument.getText(),
  );
};

/** Whether the offset is at the end of a key being typed among the keys of a mapping. */
export const isPartialKeyBetweenKeys = (textDocument: TextDocument, offset: number): boolean => {
  const { line: index, character } = textDocument.positionAt(offset);
  const finder = new PartialKeyFinder(textDocument.getText());
  const line = finder.line(index);

  return (
    line?.kind === 'word' &&
    !line.isItem &&
    !line.content.includes(':') &&
    character === line.column + line.content.length &&
    finder.hasMappingContext(index) &&
    finder.find(index).includes(index)
  );
};
