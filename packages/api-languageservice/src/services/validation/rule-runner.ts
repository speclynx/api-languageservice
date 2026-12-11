import { Element } from '@speclynx/apidom-datamodel';
import { type Path, forEach } from '@speclynx/apidom-traverse';

import { LinterMeta } from '../../apidom-language-types.ts';
import { debug, getReferencedElementValue } from '../../utils/utils.ts';

/**
 * Time a profiled run spends in the parts of rule processing.
 */
export interface RuleProcessingTimes {
  conditionsMs: number;
  lintFuncMs: number;
  sourceMapMs: number;
}

/**
 * Calls and time of each linter function in a profiled run, by function name.
 */
export type FunctionTimes = Map<string, { calls: number; totalMs: number }>;

export interface RuleRunnerOptions {
  /** Whether rules are selected and processed; the elements are visited either way. */
  processRules: boolean;
  /**
   * The rules that apply to a symbol: `*`, the type the element references, its element type or
   * one of its classes. Asked once per symbol in a run.
   */
  rulesForSymbol: (symbol: string) => LinterMeta[];
  /** Processes one rule on one element. */
  processRule: (
    rule: LinterMeta,
    element: Element,
    times?: RuleProcessingTimes,
    functionTimes?: FunctionTimes,
  ) => void;
  /**
   * Called first at each element, with the type it references (empty when it references none),
   * for what the caller does at each element beside the rules.
   */
  visitElement: (element: Element, referencedElement: string) => void;
  /** Whether the run is timed and its figures logged at the debug level. */
  profiling: boolean;
  /** How many results there are, for the profiling log. */
  resultCount: () => number;
}

/**
 * The rule runner: walks a tree once and processes, at each element, the rules selected by its
 * symbols, `*` first, then the type it references, its element type and its classes, each once.
 */
export function runRules(tree: Element, options: RuleRunnerOptions): void {
  const { profiling, processRules, rulesForSymbol, processRule, visitElement } = options;
  const rulesCache = new Map<string, LinterMeta[]>();
  const cachedRulesForSymbol = (symbol: string): LinterMeta[] => {
    let rules = rulesCache.get(symbol);
    if (!rules) {
      rules = rulesForSymbol(symbol);
      rulesCache.set(symbol, rules);
    }
    return rules;
  };
  let elemCount = 0;
  let rulesEvalCount = 0;
  let processRuleCount = 0;
  let processRuleTotalMs = 0;
  let getLintRulesTotalMs = 0;
  const perfStats: RuleProcessingTimes | undefined = profiling
    ? { conditionsMs: 0, lintFuncMs: 0, sourceMapMs: 0 }
    : undefined;
  const funcTimings: FunctionTimes | undefined = profiling ? new Map() : undefined;

  const lint = (path: Path<Element>) => {
    if (profiling) elemCount++;
    const element = path.node;
    const referencedElement = getReferencedElementValue(element);
    visitElement(element, referencedElement);
    if (element.classes) {
      // Build deduplicated symbol set for rule lookup
      const seen = new Set<string>();
      const symbols: string[] = ['*'];
      seen.add('*');

      if (referencedElement.length > 0 && !seen.has(referencedElement)) {
        symbols.push(referencedElement);
        seen.add(referencedElement);
      }
      if (!seen.has(element.element)) {
        symbols.push(element.element);
        seen.add(element.element);
      }
      for (const cls of element.classes as string[]) {
        if (!seen.has(cls)) {
          symbols.push(cls);
          seen.add(cls);
        }
      }

      if (processRules) {
        for (const s of symbols) {
          const tGetRules = profiling ? performance.now() : 0;
          const semanticLintingRules = cachedRulesForSymbol(s);
          if (profiling) {
            getLintRulesTotalMs += performance.now() - tGetRules;
            rulesEvalCount += semanticLintingRules.length;
          }
          for (const meta of semanticLintingRules) {
            if (profiling) processRuleCount++;
            const tRule = profiling ? performance.now() : 0;
            processRule(meta, element, perfStats, funcTimings);
            if (profiling) processRuleTotalMs += performance.now() - tRule;
          }
        }
      }
    }
  };
  const tForEach = profiling ? performance.now() : 0;
  forEach(tree, lint);
  if (profiling) {
    const forEachDuration = performance.now() - tForEach;
    debug(
      `[perf] doValidation: forEach traversal took ${forEachDuration.toFixed(2)}ms`,
      `| elements: ${elemCount}`,
      `| rulesEvaluated: ${rulesEvalCount}`,
      `| processRuleCalls: ${processRuleCount}`,
      `| processRuleTotal: ${processRuleTotalMs.toFixed(2)}ms`,
      `| getLintRulesTotal: ${getLintRulesTotalMs.toFixed(2)}ms`,
      `| conditionsTotal: ${perfStats!.conditionsMs.toFixed(2)}ms`,
      `| lintFuncTotal: ${perfStats!.lintFuncMs.toFixed(2)}ms`,
      `| sourceMapTotal: ${perfStats!.sourceMapMs.toFixed(2)}ms`,
      `| diagnostics: ${options.resultCount()}`,
      `| rulesCached: ${rulesCache.size}`,
    );
    // Log per-function timing breakdown sorted by total time
    const sortedFuncs = [...funcTimings!.entries()].sort((a, b) => b[1].totalMs - a[1].totalMs);
    for (const [name, stats] of sortedFuncs) {
      debug(
        `[perf]   func ${name}: ${stats.totalMs.toFixed(2)}ms (${stats.calls} calls, ${((stats.totalMs / stats.calls) * 1000).toFixed(1)}us/call)`,
      );
    }
  }
}
