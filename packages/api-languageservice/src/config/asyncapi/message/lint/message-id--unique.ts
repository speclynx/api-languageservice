import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { AsyncAPI240, AsyncAPI250, AsyncAPI260 } from '../../target-specs.ts';

// `messageId` was introduced in AsyncAPI 2.4.0; earlier versions report it as a not allowed field.
// Message traits are not counted: a trait is merged into the messages that apply it, so its
// `messageId` is not the id of another message.
const messageIdUniqueLint: LinterMeta = {
  code: ApilintCodes.ASYNCAPI2_MESSAGE_FIELD_MESSAGE_ID_UNIQUE,
  source: 'apilint',
  message: "'messageId' must be unique among all messages",
  severity: DiagnosticSeverity.Error,
  linterFunction: 'apilintPropertyUniqueValue',
  linterParams: [['message'], 'messageId'],
  marker: 'key',
  markerTarget: 'messageId',
  target: 'messageId',
  data: {},
  targetSpecs: [...AsyncAPI240, ...AsyncAPI250, ...AsyncAPI260],
};

export default messageIdUniqueLint;
