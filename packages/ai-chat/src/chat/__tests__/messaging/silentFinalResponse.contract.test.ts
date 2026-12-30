/*
 *  Copyright IBM Corp. 2026
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import { waitFor } from '@testing-library/react';
import {
  addChunk,
  contractChat,
  contractSetup,
  mainPanelText,
  partialText,
  responseOf,
  textItem,
} from '../helpers/contract';

// @covers instance.messaging.addMessageChunk
describe('a streamed reply that ends silent', () => {
  contractSetup();

  it('takes a streamed reply off screen when its final_response is marked history.silent', async () => {
    const { instance } = await contractChat({
      openChatByDefault: true,
      messaging: { skipWelcome: true },
    });
    await addChunk(instance, partialText('silent-reply', 'text', 'Streamed'));
    await waitFor(() => expect(mainPanelText()).toContain('Streamed'));
    await addChunk(instance, {
      final_response: {
        ...responseOf('silent-reply', [textItem('Streamed', 'text')]),
        history: { silent: true },
      },
    });
    await waitFor(() => expect(mainPanelText()).not.toContain('Streamed'));
  });
});
