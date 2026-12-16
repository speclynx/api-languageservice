import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo11 } from '../../target-specs.ts';

const channelPathSourceDescriptionLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_STEP_FIELD_CHANNEL_PATH_SOURCE_DESCRIPTION,
  source: 'apilint',
  message:
    "channelPath must identify a source description with a '$sourceDescriptions' Runtime Expression",
  severity: DiagnosticSeverity.Error,
  linterFunction: 'apilintArazzoSourceDescriptionPath',
  linterParams: [],
  marker: 'value',
  target: 'channelPath',
  data: {},
  targetSpecs: [...Arazzo11],
};

export default channelPathSourceDescriptionLint;
