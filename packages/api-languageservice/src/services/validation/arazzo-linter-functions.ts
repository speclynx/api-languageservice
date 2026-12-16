import { escapeRegExp } from 'ramda-adjunct';
import {
  Element,
  MemberElement,
  ObjectElement,
  ParseResultElement,
  includesClasses,
} from '@speclynx/apidom-datamodel';
import { forEach } from '@speclynx/apidom-traverse';
import { toValue } from '@speclynx/apidom-core';
import { evaluate, URIFragmentIdentifier } from '@speclynx/apidom-json-pointer';
import { test as testJSONPath } from '@swaggerexpert/jsonpath';
import {
  parse as parseRuntimeExpression,
  test as testRuntimeExpression,
} from '@swaggerexpert/arazzo-runtime-expression';

import {
  getReferencedElementValue,
  isArray,
  isMember,
  isObject,
  isString,
} from '../../utils/utils.ts';
import { FunctionItem } from '../../apidom-language-types.ts';

/**
 * Linter functions that resolve the references of an Arazzo document: within the document, and
 * into its source descriptions when these were parsed along with it. They never guess: what cannot
 * be told from the document and the sources at hand passes.
 */

const SOURCE_DESCRIPTIONS = '$sourceDescriptions.';

const field = (element: Element | undefined, key: string): Element | undefined =>
  element && isObject(element) ? element.get(key) : undefined;

const stringField = (element: Element | undefined, key: string): string | undefined => {
  const value = field(element, key);
  return value && isString(value) ? (toValue(value) as string) : undefined;
};

const items = (element: Element | undefined): Element[] =>
  element && isArray(element) ? [...element] : [];

const closest = (element: Element, type: string): Element | undefined => {
  let node: Element | undefined = element;
  while (node && node.element !== type) {
    node = node.parent;
  }
  return node;
};

const sourceDescriptionsOf = (element: Element): Element[] =>
  items(field(closest(element, 'arazzoSpecification1'), 'sourceDescriptions'));

/**
 * The fields whose string values may hold Runtime Expressions, per the type of the element the
 * field belongs to. A value nested in one of them (an object in `payload`) belongs to it as well.
 */
const EXPRESSION_FIELDS: Record<string, string[]> = {
  workflow: ['outputs', 'dependsOn'],
  step: [
    'operationId',
    'operationPath',
    'channelPath',
    'workflowId',
    'dependsOn',
    'correlationId',
    'outputs',
  ],
  successAction: ['workflowId'],
  failureAction: ['workflowId'],
  criterion: ['context', 'condition'],
  parameter: ['value'],
  reusable: ['value'],
  requestBody: ['payload'],
  payloadReplacement: ['value'],
  selector: ['context'],
};

/** The fields of any type of value, where a string may as well be literal text. */
const FREE_FORM_FIELDS = ['payload', 'value'];

/** The field of `EXPRESSION_FIELDS` a string is a value of, or is nested in as a value. */
const expressionField = (element: Element): string | undefined => {
  const { parent } = element;
  // the name of a property is literal
  if (parent && isMember(parent) && (parent as MemberElement).key === element) return undefined;

  let node: Element | undefined = element;
  let key: string | undefined;
  while (node) {
    if (isMember(node)) {
      key = toValue((node as MemberElement).key as Element) as string;
    } else if (EXPRESSION_FIELDS[node.element]) {
      return key !== undefined && EXPRESSION_FIELDS[node.element].includes(key) ? key : undefined;
    }
    node = node.parent;
  }
  return undefined;
};

/** The type of a criterion's condition, with the version when an Expression Type Object sets it. */
const criterionType = (criterion: Element): { type?: string; version?: string } => {
  const type = field(criterion, 'type');
  if (!type) return { type: 'simple' };
  if (isString(type)) return { type: toValue(type) as string };
  return { type: stringField(type, 'type'), version: stringField(type, 'version') };
};

/**
 * What follows `prefix` (e.g. `$steps.`) in each Runtime Expression of a string: the whole string,
 * the ones embedded in it as `{$...}`, or the operands of a simple condition. In a field of any type
 * of value, what is not a complete expression is literal text (`$steps.count` in a payload).
 */
const expressionReferences = (element: Element, prefix: string): string[] => {
  const value = toValue(element) as string;
  if (!value.includes(prefix)) return [];
  const expressionFieldName = expressionField(element);
  if (expressionFieldName === undefined) return [];

  const prefixPattern = escapeRegExp(prefix);
  const criterion = element.parent?.parent;
  if (
    criterion?.element === 'criterion' &&
    field(criterion, 'condition') === element &&
    criterionType(criterion).type === 'simple'
  ) {
    const withoutLiterals = value.replace(/'(?:[^']|'')*'|"[^"]*"/g, "''");
    const operand = new RegExp(`${prefixPattern}([^\\s=!<>&|()]*)`, 'g');
    return [...withoutLiterals.matchAll(operand)].map((match) => match[1]);
  }
  const embedded = new RegExp(`\\{(${prefixPattern}[^{}]*)\\}`, 'g');
  const expressions = value.startsWith(prefix)
    ? [value]
    : [...value.matchAll(embedded)].map((match) => match[1]);
  return expressions
    .filter(
      (expression) =>
        !FREE_FORM_FIELDS.includes(expressionFieldName) || testRuntimeExpression(expression),
    )
    .map((expression) => expression.slice(prefix.length));
};

/**
 * The name a reference starts with, out of the declared ones. Names are compared with the reference
 * rather than cut out of it, as the specification only recommends what characters they consist of.
 */
const findReferencedName = (reference: string, names: string[]): string | undefined =>
  names
    .filter(
      (name) =>
        name.length > 0 &&
        reference.startsWith(name) &&
        !/^[A-Za-z0-9_-]/.test(reference.slice(name.length)),
    )
    .sort((a, b) => b.length - a.length)[0];

const namesOf = (elements: Element[], key: string): string[] =>
  elements
    .map((element) => stringField(element, key))
    .filter((name): name is string => name !== undefined);

const sourceDescriptionOf = (element: Element, reference: string): Element | undefined => {
  const sources = sourceDescriptionsOf(element);
  const name = findReferencedName(reference, namesOf(sources, 'name'));
  return name === undefined
    ? undefined
    : sources.find((source) => stringField(source, 'name') === name);
};

const isArazzoSource = (source: Element): boolean => stringField(source, 'type') === 'arazzo';

/** Whether an unqualified `operationId` is ambiguous. Sources without a `type` are not counted. */
const hasMultipleOperationSources = (element: Element): boolean =>
  sourceDescriptionsOf(element).filter(
    (source) => stringField(source, 'type') !== undefined && !isArazzoSource(source),
  ).length > 1;

/** An `operationId` without the braces of an embedded expression. */
const unwrapExpression = (operationId: string): string =>
  operationId.replace(/^\{(\$sourceDescriptions\.[^{}]*)\}$/, '$1');

/** The source description a step's operation or channel belongs to, when the step tells. */
const stepSourceDescription = (step: Element): Element | undefined => {
  const operationId = stringField(step, 'operationId');
  const target =
    operationId ?? stringField(step, 'operationPath') ?? stringField(step, 'channelPath');
  if (target === undefined || stringField(step, 'workflowId') !== undefined) return undefined;

  const [, reference] = /^\{?\$sourceDescriptions\.(.*)$/s.exec(target) ?? [];
  if (reference !== undefined) return sourceDescriptionOf(step, reference);
  if (operationId === undefined) return undefined;
  const sources = sourceDescriptionsOf(step).filter((source) => !isArazzoSource(source));
  return sources.length === 1 ? sources[0] : undefined;
};

interface SourceOperations {
  /** The `action` of each operation by its id, undefined where the source declares none. */
  actions: Map<string, string | undefined>;
  /** Whether the source may hold operations that were not read, behind references. */
  incomplete: boolean;
}

const sourceOperationsCache = new WeakMap<Element, SourceOperations>();

const OPERATION_DOCUMENTS = ['swagger', 'openApi3_0', 'openApi3_1', 'asyncApi2'];

/** The elements that are, or hold, operations. */
const OPERATION_HOLDERS = ['pathItem', 'channelItem', 'callback', 'operation', 'operationTrait'];

/** Whether a reference leads to an element of the document that is read as what it is. */
const isReadReference = (document: Element, $ref: string): boolean => {
  if (!$ref.startsWith('#')) return false;
  try {
    const target = evaluate<Element>(document, URIFragmentIdentifier.fromURIReference($ref));
    return (
      OPERATION_HOLDERS.includes(target.element) ||
      OPERATION_HOLDERS.includes(getReferencedElementValue(target))
    );
  } catch {
    return false;
  }
};

const readOperations = (document: Element): SourceOperations | undefined => {
  const actions: SourceOperations['actions'] = new Map();

  // AsyncAPI 3 has no ApiDOM namespace: it is parsed as a generic object
  if (document.element === 'object') {
    if (!stringField(document, 'asyncapi')?.startsWith('3.')) return undefined;
    const operations = field(document, 'operations');
    if (operations && isObject(operations)) {
      (operations as ObjectElement).forEach((operation, key) => {
        actions.set(toValue(key as Element) as string, stringField(operation, 'action'));
      });
    }
    return { actions, incomplete: operations !== undefined && !isObject(operations) };
  }
  if (!OPERATION_DOCUMENTS.includes(document.element)) return undefined;

  let incomplete = false;
  forEach(document, ({ node }) => {
    const isHolder =
      OPERATION_HOLDERS.includes(node.element) ||
      OPERATION_HOLDERS.includes(getReferencedElementValue(node));
    if (!isHolder) return;
    const operationId = stringField(node, 'operationId');
    if (operationId !== undefined) actions.set(operationId, undefined);
    const $ref = stringField(node, '$ref');
    if ($ref !== undefined && !isReadReference(document, $ref)) incomplete = true;
  });
  return { actions, incomplete };
};

/** The operations of a source description; undefined when it was not parsed, or not cleanly. */
const sourceOperations = (source: Element): SourceOperations | undefined => {
  const parseResult = source.meta.get('parseResult') as ParseResultElement | undefined;
  if (!parseResult || parseResult.element !== 'parseResult') return undefined;
  const cached = sourceOperationsCache.get(parseResult);
  if (cached) return cached;

  const children = [...parseResult] as Element[];
  if (
    children.some((child) => child.element === 'annotation' && includesClasses(child, ['error']))
  ) {
    return undefined;
  }
  const document = children.find((child) => includesClasses(child, ['result']));
  const operations = document && readOperations(document);
  if (operations) sourceOperationsCache.set(parseResult, operations);
  return operations;
};

/** An operation id without the source description that qualifies it. */
const unqualifiedOperationId = (operationId: string, source: Element): string =>
  unwrapExpression(operationId).startsWith(SOURCE_DESCRIPTIONS)
    ? unwrapExpression(operationId).slice(
        `${SOURCE_DESCRIPTIONS}${stringField(source, 'name')}.`.length,
      )
    : operationId;

/** The component type that the Reusable Objects of a list have to reference. */
const COMPONENT_TYPES: Record<string, string> = {
  parameters: 'parameters',
  successActions: 'successActions',
  onSuccess: 'successActions',
  failureActions: 'failureActions',
  onFailure: 'failureActions',
};

// The time the JSONPath parser takes multiplies with each function nested in another (about 3 times
// when unclosed): 6 take milliseconds, 11 a second, and 20 would take hours.
const MAX_NESTED_JSONPATH_FUNCTIONS = 6;

/** How deep functions are nested in a JSONPath expression. */
const nestedJSONPathFunctions = (expression: string): number => {
  const withoutLiterals = expression.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/gs, '');
  const parentheses: boolean[] = [];
  let depth = 0;
  let deepest = 0;
  for (const [token] of withoutLiterals.matchAll(/[a-z][a-z0-9_]*\(|[()]/g)) {
    if (token === ')') {
      if (parentheses.pop()) depth -= 1;
    } else {
      const isFunction = token !== '(';
      parentheses.push(isFunction);
      if (isFunction) depth += 1;
      deepest = Math.max(deepest, depth);
    }
  }
  return deepest;
};

export const arazzoLinterFunctions: FunctionItem[] = [
  {
    functionName: 'apilintArazzoStepReferencesResolved',
    function: (element: Element): boolean => {
      // Validate that each `$steps.<stepId>.outputs.<name>` of a string names a step of the workflow
      // it is in. One that ends early is still being written.
      // In `components` there is no workflow to resolve it against.
      if (!element || !isString(element)) return true;
      const references = expressionReferences(element, '$steps.').filter((ref) => ref.length > 0);
      if (references.length === 0) return true;
      const workflow = closest(element, 'workflow');
      if (!workflow) return true;
      const stepIds = namesOf(items(field(workflow, 'steps')), 'stepId');
      return references.every((reference) => {
        const stepId = findReferencedName(reference, stepIds);
        if (stepId === undefined) return false;
        const rest = reference.slice(stepId.length);
        return rest.startsWith('.outputs.') || '.outputs.'.startsWith(rest);
      });
    },
  },
  {
    functionName: 'apilintArazzoSourceDescriptionReferencesResolved',
    function: (element: Element): boolean => {
      // Validate that each `$sourceDescriptions.<name>` of a string names a declared source
      if (!element || !isString(element)) return true;
      return expressionReferences(element, SOURCE_DESCRIPTIONS)
        .filter((reference) => reference.length > 0)
        .every((reference) => sourceDescriptionOf(element, reference) !== undefined);
    },
  },
  {
    functionName: 'apilintArazzoMessageExpressionAllowed',
    function: (element: Element): boolean => {
      // Validate that `$message` is not used in a step that targets an OpenAPI operation
      if (!element || !isString(element)) return true;
      if (expressionReferences(element, '$message.').length === 0) return true;
      const step = closest(element, 'step');
      const source = step && stepSourceDescription(step);
      return !source || stringField(source, 'type') !== 'openapi';
    },
  },
  {
    functionName: 'apilintArazzoComponentReferenceResolved',
    function: (element: Element): boolean => {
      // Validate that a Reusable Object's `reference` resolves to an entry of `components`, of the
      // kind that the list it is in takes
      if (!element || !isString(element)) return true;
      const value = toValue(element) as string;
      if (value.length === 0) return true;
      const { result, tree } = parseRuntimeExpression(value);
      if (!result.success || !tree || tree.type !== 'ComponentsExpression') return false;
      const list = closest(element, 'reusable')?.parent?.parent;
      const listName = list && isMember(list) ? (toValue(list.key as Element) as string) : '';
      const componentType = COMPONENT_TYPES[listName];
      if (componentType !== undefined && componentType !== tree.componentType) return false;
      const components = field(closest(element, 'arazzoSpecification1'), 'components');
      return field(field(components, tree.componentType), tree.componentName) !== undefined;
    },
  },
  {
    functionName: 'apilintArazzoSourceDescriptionPath',
    function: (element: Element): boolean => {
      // Validate that an operationPath or a channelPath identifies its source description with a
      // Runtime Expression, embedded (`{$sourceDescriptions.<name>.url}#/...`) or not
      if (!element || !isString(element)) return true;
      const value = toValue(element) as string;
      return (
        value.length === 0 ||
        /^(\{\$sourceDescriptions\.[^{}]+\}|\$sourceDescriptions\.)/.test(value)
      );
    },
  },
  {
    functionName: 'apilintArazzoOperationIdQualified',
    function: (element: Element): boolean => {
      // Validate that an operationId names its source description when there are several to pick from
      if (!element || !isString(element)) return true;
      const value = toValue(element) as string;
      if (value.length === 0 || unwrapExpression(value).startsWith(SOURCE_DESCRIPTIONS))
        return true;
      return !hasMultipleOperationSources(element);
    },
  },
  {
    functionName: 'apilintArazzoStepSourceType',
    function: (element: Element, types: string[]): boolean => {
      // Whether the step targets a source description of one of the given declared types
      const source = element && stepSourceDescription(element);
      const type = source && stringField(source, 'type');
      return type !== undefined && types.includes(type);
    },
  },
  {
    functionName: 'apilintArazzoConditionJSONPathValid',
    function: (element: Element): boolean => {
      // Validate that a criterion's condition is an RFC 9535 JSONPath expression, when its type says
      // so. An Expression Type Object may ask for the earlier draft, which has no formal grammar.
      const criterion = element?.parent?.parent;
      if (!criterion || !isString(element)) return true;
      const { type, version } = criterionType(criterion);
      if (type !== 'jsonpath' || (version !== undefined && version !== 'rfc9535')) return true;
      const value = toValue(element) as string;
      // a Runtime Expression embedded in the condition is replaced before it is evaluated
      if (value.includes('{$')) return true;
      return nestedJSONPathFunctions(value) > MAX_NESTED_JSONPATH_FUNCTIONS || testJSONPath(value);
    },
  },
  {
    functionName: 'apilintArazzoOperationIdResolved',
    function: (element: Element): boolean => {
      // Validate that an operationId names an operation of its source description, when that was
      // parsed along with the document (`parseContext.arazzo.sourceDescriptionsResolution`)
      if (!element || !isString(element)) return true;
      const value = toValue(element) as string;
      const step = closest(element, 'step');
      const source = step && stepSourceDescription(step);
      if (value.length === 0 || !source || isArazzoSource(source)) return true;
      const operations = sourceOperations(source);
      if (!operations || operations.incomplete) return true;
      return operations.actions.has(unqualifiedOperationId(value, source));
    },
  },
  {
    functionName: 'apilintArazzoActionMatchesOperation',
    function: (element: Element): boolean => {
      // Validate that a step's `action` is the one of the AsyncAPI operation it names. AsyncAPI 2
      // has publish and subscribe operations instead, so only AsyncAPI 3 can be compared.
      if (!element || !isString(element)) return true;
      const step = closest(element, 'step');
      const source = step && stepSourceDescription(step);
      const operationId = stringField(step, 'operationId');
      if (!source || operationId === undefined) return true;
      const action = sourceOperations(source)?.actions.get(
        unqualifiedOperationId(operationId, source),
      );
      return action === undefined || action === toValue(element);
    },
  },
];
