import { Element, MemberElement, includesClasses } from '@speclynx/apidom-datamodel';
import { toValue } from '@speclynx/apidom-core';
import { test as testJSONPath } from '@swaggerexpert/jsonpath';
import {
  extract as extractRuntimeExpressions,
  parse as parseRuntimeExpression,
} from '@swaggerexpert/arazzo-runtime-expression';

import { isArray, isMember, isObject, isString } from '../../utils/utils.ts';
import { FunctionItem } from '../../apidom-language-types.ts';

/**
 * Linter functions that resolve the references of an Arazzo document within the document. They
 * never guess: what cannot be told from the document passes.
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

/** A quoted literal in a simple condition, and an operand that may be a Runtime Expression. */
const CONDITION_LITERAL = /'(?:[^']|'')*'|"[^"]*"/g;
const CONDITION_OPERAND = /\$[^\s=!<>&|()]*/g;

/**
 * The Runtime Expressions of a string: the whole string, the ones embedded in it as `{$...}`, or
 * the operands of a simple condition. In a field of any type of value, what is not a complete
 * expression is literal text (`$steps.count` in a payload).
 */
const expressionsOf = (element: Element, value: string): string[] => {
  // ApiDOM marks a string that is an expression as a whole: always where the specification types
  // the field as one, and in a field of any type of value when the whole string is one. A marked
  // string may still embed its expression in braces, which the extraction below finds.
  if (includesClasses(element, ['runtime-expression']) && value.startsWith('$')) return [value];
  const expressionFieldName = expressionField(element);
  if (expressionFieldName === undefined) return [];

  const criterion = element.parent?.parent;
  if (
    criterion?.element === 'criterion' &&
    field(criterion, 'condition') === element &&
    criterionType(criterion).type === 'simple'
  ) {
    return value.replace(CONDITION_LITERAL, "''").match(CONDITION_OPERAND) ?? [];
  }
  if (value.startsWith('$') && !FREE_FORM_FIELDS.includes(expressionFieldName)) return [value];
  // only valid expressions are extracted, so that braces in literal text stay text
  return extractRuntimeExpressions(value, { strict: false });
};

/** What follows `prefix` (e.g. `$steps.`) in each Runtime Expression of a string. */
const expressionReferences = (element: Element, prefix: string): string[] => {
  const value = toValue(element) as string;
  if (!value.includes(prefix)) return [];
  return expressionsOf(element, value)
    .filter((expression) => expression.startsWith(prefix))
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

/** The Runtime Expression a string starts with: the whole string, or one embedded as `{$...}`. */
const leadingExpression = (value: string): string | undefined => {
  if (value.startsWith('$')) return value;
  const [first] = extractRuntimeExpressions(value, { strict: false });
  return first !== undefined && value.startsWith(`{${first}}`) ? first : undefined;
};

/** The source description a step's operation or channel belongs to, when the step tells. */
const stepSourceDescription = (step: Element): Element | undefined => {
  const operationId = stringField(step, 'operationId');
  const target =
    operationId ?? stringField(step, 'operationPath') ?? stringField(step, 'channelPath');
  if (target === undefined || stringField(step, 'workflowId') !== undefined) return undefined;

  const expression = leadingExpression(target);
  if (expression?.startsWith(SOURCE_DESCRIPTIONS)) {
    return sourceDescriptionOf(step, expression.slice(SOURCE_DESCRIPTIONS.length));
  }
  if (operationId === undefined) return undefined;
  const sources = sourceDescriptionsOf(step).filter((source) => !isArazzoSource(source));
  return sources.length === 1 ? sources[0] : undefined;
};

/** The component type that the Reusable Objects of a list have to reference. */
const COMPONENT_TYPES: Record<string, string> = {
  parameters: 'parameters',
  successActions: 'successActions',
  onSuccess: 'successActions',
  failureActions: 'failureActions',
  onFailure: 'failureActions',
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
      // Validate that an operationPath or a channelPath identifies its source description document
      // with a Runtime Expression embedded at its start (`{$sourceDescriptions.<name>.url}#/...`).
      // A naked expression has no JSON Pointer to locate the operation or channel with, and what
      // follows an embedded one only a run can check.
      if (!element || !isString(element)) return true;
      const value = toValue(element) as string;
      if (value.length === 0) return true;
      if (value.startsWith('$')) return false;
      const expression = leadingExpression(value);
      if (!expression?.startsWith(SOURCE_DESCRIPTIONS)) return false;
      // the embedded expression has to give where the document is: its url, or an extension that
      // may hold one. A name that is not declared is reported by another rule.
      const reference = expression.slice(SOURCE_DESCRIPTIONS.length);
      const name = findReferencedName(reference, namesOf(sourceDescriptionsOf(element), 'name'));
      if (name === undefined) return true;
      const sourceField = reference.slice(name.length + 1);
      return sourceField === 'url' || sourceField.startsWith('x-');
    },
  },
  {
    functionName: 'apilintArazzoOperationIdQualified',
    function: (element: Element): boolean => {
      // Validate that an operationId names its source description when there are several to pick from
      if (!element || !isString(element)) return true;
      const value = toValue(element) as string;
      if (value.length === 0 || leadingExpression(value)?.startsWith(SOURCE_DESCRIPTIONS))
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
      return testJSONPath(value);
    },
  },
];
