import {
  Element,
  MemberElement,
  ParseResultElement,
  includesClasses,
} from '@speclynx/apidom-datamodel';
import { type Path, traverse } from '@speclynx/apidom-traverse';
import { toValue } from '@speclynx/apidom-core';
import { evaluate, URIFragmentIdentifier } from '@speclynx/apidom-json-pointer';
import { test as testJSONPath } from '@swaggerexpert/jsonpath';
import {
  extract as extractRuntimeExpressions,
  parse as parseRuntimeExpression,
} from '@swaggerexpert/arazzo-runtime-expression';

import {
  getReferencedElementValue,
  isArray,
  isMember,
  isObject,
  isString,
  matchesTargetSpecs,
} from '../../utils/utils.ts';
import { FunctionItem, NamespaceVersion } from '../../apidom-language-types.ts';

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

interface SourceOperations {
  /** The ids of the operations of the source. */
  operationIds: Set<string>;
  /** Whether the source may hold operations that were not read, behind references. */
  incomplete: boolean;
}

const sourceOperationsCache = new WeakMap<Element, SourceOperations>();

/** The elements that are, or hold, operations. */
const OPERATION_HOLDERS = ['pathItem', 'channelItem', 'callback', 'operation', 'operationTrait'];

/** The element of the document a local reference leads to. */
const localTarget = (document: Element, $ref: string): Element | undefined => {
  if (!$ref.startsWith('#')) return undefined;
  try {
    return evaluate<Element>(document, URIFragmentIdentifier.fromURIReference($ref));
  } catch {
    return undefined;
  }
};

/** Whether a reference leads to an element of the document that is read as what it is. */
const isReadReference = (document: Element, $ref: string): boolean => {
  const target = localTarget(document, $ref);
  return (
    target !== undefined &&
    (OPERATION_HOLDERS.includes(target.element) ||
      OPERATION_HOLDERS.includes(getReferencedElementValue(target)))
  );
};

/** The document of a source description parsed along with the Arazzo document, without errors. */
const sourceDocument = (source: Element): Element | undefined => {
  const parseResult = source.meta.get('parseResult') as ParseResultElement | undefined;
  if (!parseResult || parseResult.element !== 'parseResult') return undefined;
  const children = [...parseResult] as Element[];
  if (
    children.some((child) => child.element === 'annotation' && includesClasses(child, ['error']))
  ) {
    return undefined;
  }
  return children.find((child) => includesClasses(child, ['result']));
};

/**
 * The operations of a source document, read where its ApiDOM namespace recognizes them: OpenAPI 2,
 * 3.0 and 3.1, and AsyncAPI 2, whose operations may take their ids from traits. Undefined for a
 * document of another kind.
 */
const readOperations = (document: Element): SourceOperations | undefined => {
  let recognized = false;
  let incomplete = false;
  const operationIds = new Set<string>();
  const recognize = () => {
    recognized = true;
  };
  const addOperationId = (operation: Element | undefined) => {
    const operationId = stringField(operation, 'operationId');
    if (operationId !== undefined) operationIds.add(operationId);
  };
  // the operationId of an operation, or of a trait it applies (AsyncAPI 2), which may override it:
  // either may be the id, and a trait that no operation applies gives none
  const addOperationIds = ({ node }: Path<Element>) => {
    addOperationId(node);
    items(field(node, 'traits')).forEach((trait) => {
      const $ref = stringField(trait, '$ref');
      const applied = $ref === undefined ? trait : localTarget(document, $ref);
      if (applied === undefined) incomplete = true;
      addOperationId(applied);
    });
  };
  const checkReference = ({ node }: Path<Element>) => {
    const $ref = stringField(node, '$ref');
    if ($ref !== undefined && !isReadReference(document, $ref)) incomplete = true;
  };
  traverse(document, {
    SwaggerElement: recognize,
    OpenApi3_0Element: recognize,
    OpenApi3_1Element: recognize,
    AsyncApi2Element: recognize,
    OperationElement: addOperationIds,
    PathItemElement: checkReference,
    ChannelItemElement: checkReference,
    ReferenceElement(path: Path<Element>) {
      if (OPERATION_HOLDERS.includes(getReferencedElementValue(path.node))) checkReference(path);
    },
  });
  return recognized ? { operationIds, incomplete } : undefined;
};

/** The operations of a source description; undefined when it was not parsed, or not cleanly. */
const sourceOperations = (source: Element): SourceOperations | undefined => {
  const document = sourceDocument(source);
  if (!document) return undefined;
  const cached = sourceOperationsCache.get(document);
  if (cached) return cached;
  const operations = readOperations(document);
  if (operations) sourceOperationsCache.set(document, operations);
  return operations;
};

/** The fields that give the specification of a document, with the namespace it belongs to. */
const SPECIFICATION_FIELDS: [field: string, namespace: string][] = [
  ['openapi', 'openapi'],
  ['swagger', 'openapi'],
  ['asyncapi', 'asyncapi'],
  ['arazzo', 'arazzo'],
];

/** The specification and version of a source document, as its first field says. */
const sourceSpec = (document: Element): NamespaceVersion | undefined => {
  for (const [specificationField, namespace] of SPECIFICATION_FIELDS) {
    const version = stringField(document, specificationField);
    if (version !== undefined) return { namespace, version };
  }
  return undefined;
};

/**
 * The `operations` of an AsyncAPI 3 source description. AsyncAPI 3 has no ApiDOM namespace, so it
 * is parsed as a generic object, and the id of an operation is its key in that map.
 */
const asyncAPI3Operations = (source: Element): Element | undefined =>
  field(sourceDocument(source), 'operations');

/** An operation id without the source description that qualifies it. */
const unqualifiedOperationId = (operationId: string, source: Element): string => {
  const expression = leadingExpression(operationId);
  return expression?.startsWith(SOURCE_DESCRIPTIONS)
    ? expression.slice(`${SOURCE_DESCRIPTIONS}${stringField(source, 'name')}.`.length)
    : operationId;
};

/** The operation an `operationId` names, without its qualifier, with the source it belongs to. */
const stepOperation = (element: Element): { operationId: string; source: Element } | undefined => {
  if (!element || !isString(element)) return undefined;
  const value = toValue(element) as string;
  const step = closest(element, 'step');
  const source = step && stepSourceDescription(step);
  if (value.length === 0 || !source || isArazzoSource(source)) return undefined;
  // an expression other than `$sourceDescriptions` is only resolved in a run
  const expression = leadingExpression(value);
  if (expression !== undefined && !expression.startsWith(SOURCE_DESCRIPTIONS)) return undefined;
  return { operationId: unqualifiedOperationId(value, source), source };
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
  {
    functionName: 'apilintArazzoOperationIdResolved',
    function: (element: Element): boolean => {
      // Validate that an operationId names an operation of its source description, when that was
      // parsed along with the document (`parseContext.arazzo.sourceDescriptionsResolution`)
      const target = stepOperation(element);
      const operations = target && sourceOperations(target.source);
      if (!target || !operations || operations.incomplete) return true;
      return operations.operationIds.has(target.operationId);
    },
  },
  {
    functionName: 'apilintArazzoStepSourceSpec',
    function: (element: Element, specs: NamespaceVersion[]): boolean => {
      // Whether the step targets a source description parsed as a document of one of the given
      // specifications, given as `targetSpecs` are
      const source = element && stepSourceDescription(element);
      const document = source && sourceDocument(source);
      const spec = document && sourceSpec(document);
      return spec !== undefined && matchesTargetSpecs(specs, spec.namespace, spec.version);
    },
  },
  {
    functionName: 'apilintArazzoOperationIdResolvedAsyncAPI3',
    function: (element: Element): boolean => {
      // Validate that an operationId names an operation of its AsyncAPI 3 source description. An
      // `operations` that is not a map, such as a reference, is not read.
      const target = stepOperation(element);
      if (!target) return true;
      const operations = asyncAPI3Operations(target.source);
      if (operations !== undefined && !isObject(operations)) return true;
      return field(operations, target.operationId) !== undefined;
    },
  },
  {
    functionName: 'apilintArazzoActionMatchesOperation',
    function: (element: Element): boolean => {
      // Validate that a step's `action` is the one of the AsyncAPI 3 operation it names. AsyncAPI 2
      // has publish and subscribe operations instead, so only AsyncAPI 3 can be compared.
      if (!element || !isString(element)) return true;
      const step = closest(element, 'step');
      const source = step && stepSourceDescription(step);
      const operationId = stringField(step, 'operationId');
      if (!source || operationId === undefined) return true;
      const operation = field(
        asyncAPI3Operations(source),
        unqualifiedOperationId(operationId, source),
      );
      const action = stringField(operation, 'action');
      return action === undefined || action === toValue(element);
    },
  },
];
