import { Diagnostic, DiagnosticSeverity, Range } from 'vscode-languageserver-types';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Element } from '@speclynx/apidom-datamodel';

import { LinterMeta } from '../../apidom-language-types.ts';
import { getSourceMap, isMember, isObject } from '../../utils/utils.ts';

/**
 * One problem a rule found, the record its LSP diagnostic is projected from. The rule gives the
 * code, the source, the marker and the data, and the element is the one the rule ran on. It is
 * shaped for today's rules: rules from rulesets will widen `rule`, and outputs other than the LSP
 * diagnostic will add what they need, such as the element's written path, which it does not hold.
 */
export interface RuleResult {
  rule: LinterMeta;
  element: Element;
  /** Undefined when a host's rule has no message, as `Diagnostic.create` then receives it. */
  message: string | undefined;
  severity: DiagnosticSeverity | undefined;
  /** The document the element is written in. */
  document: TextDocument;
}

/**
 * The LSP diagnostic of a result. Its range starts as ApiDOM's range of the element, or the first
 * characters of the document for the root. A `value` marker moves it to the value of the rule's
 * target, where the element has one. A `key` marker moves it to the key of the rule's marker
 * target, where the element has one, and otherwise to the key the element is written under, so
 * the key of the rule's target is kept only for an element that is not a member's value.
 */
export function toDiagnostic(result: RuleResult): Diagnostic {
  const { rule: meta, element, document: textDocument } = result;
  let lintSm = getSourceMap(element);
  // check if root
  if (!element.parent || element.parent.element === 'parseResult') {
    // TODO use create
    lintSm = {
      offset: 0,
      endOffset: textDocument.getText().length < 6 ? textDocument.getText().length : 5,
      length: textDocument.getText().length < 6 ? textDocument.getText().length : 5,
      column: 0,
      endColumn: 0,
      endLine: 0,
      line: 0,
    };
  }
  if (meta.target) {
    if (isObject(element) && element.hasKey(meta.target)) {
      if (meta.marker === 'key') {
        lintSm = getSourceMap(element.getMember(meta.target)!.key as Element);
      } else if (meta.marker === 'value') {
        lintSm = getSourceMap(element.get(meta.target) as Element);
      }
    }
  }
  let markerElement: Element = element;
  if (meta.markerTarget && meta.markerTarget.length > 0) {
    if (isObject(element) && element.hasKey(meta.markerTarget)) {
      markerElement = element.get(meta.markerTarget)!;
    }
  }
  if (meta.marker === 'key') {
    const { parent } = markerElement;
    if (parent && isMember(parent) && parent.key !== markerElement) {
      lintSm = getSourceMap(parent.key as Element);
    }
  }
  const location = { offset: lintSm.offset, length: lintSm.length };
  const range = Range.create(
    textDocument.positionAt(location.offset),
    textDocument.positionAt(location.offset + location.length),
  );
  const diagnostic = Diagnostic.create(range, result.message!, result.severity, meta.code);
  diagnostic.source = meta.source;
  if (meta.data) {
    diagnostic.data = meta.data;
  }
  return diagnostic;
}
