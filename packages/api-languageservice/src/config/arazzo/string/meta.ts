import lint from './lint/index.ts';
import { FormatMeta } from '../../../apidom-language-types.ts';

// Rules on Runtime Expressions, wherever a string may hold them: evaluated per string, so that the
// diagnostic is on the expression and not on the `outputs` or `payload` that contains it.
const meta: FormatMeta = {
  lint,
};

export default meta;
