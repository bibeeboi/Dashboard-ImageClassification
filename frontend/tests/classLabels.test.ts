import assert from 'node:assert/strict';
import test from 'node:test';

import { formatClassLabel } from '../src/utils/classLabels.ts';

test('formats binary class labels and preserves unknown labels', () => {
  assert.equal(formatClassLabel('0'), 'Real');
  assert.equal(formatClassLabel('1'), 'AI Generated');
  assert.equal(formatClassLabel('unknown'), 'unknown');
});
