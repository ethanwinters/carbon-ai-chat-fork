/*
 *  Copyright IBM Corp. 2026
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import { waitFor } from '@testing-library/react';
import { PageObjectId } from '../../../aiChatEntry';
import { byTestId, contractChat, contractSetup } from '../helpers/contract';

/** The chat's outer region, which carries its namespace. */
function region(): Element | null | undefined {
  return byTestId(PageObjectId.CHAT_WIDGET)?.closest('[role="region"]');
}

// @covers config.namespace
describe('data-namespace on the chat', () => {
  contractSetup();

  it('is absent when the host sets no namespace', async () => {
    await contractChat({ openChatByDefault: true });
    await waitFor(() => expect(region()).toBeTruthy());
    expect(region().hasAttribute('data-namespace')).toBe(false);
  });

  it('holds the namespace the host sets', async () => {
    await contractChat({ openChatByDefault: true, namespace: 'contract-ns' });
    await waitFor(() =>
      expect(region()?.getAttribute('data-namespace')).toBe('contract-ns')
    );
  });
});
