import stepsExpressionResolvedLint from './steps-expression--resolved.ts';
import sourceDescriptionsExpressionResolvedLint from './source-descriptions-expression--resolved.ts';
import messageExpressionNotOpenapiLint from './message-expression--not-openapi.ts';

const lints = [
  stepsExpressionResolvedLint,
  sourceDescriptionsExpressionResolvedLint,
  messageExpressionNotOpenapiLint,
];

export default lints;
