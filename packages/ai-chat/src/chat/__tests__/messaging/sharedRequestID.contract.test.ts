/*
 *  Copyright IBM Corp. 2026
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import { act, waitFor } from '@testing-library/react';
import {
  contractChat,
  contractSetup,
  fakeBackend,
  mainPanelText,
} from '../helpers/contract';

// @covers instance.send
describe('requests that share an ID', () => {
  contractSetup();

  it('draws a bubble for each sent message when two share an ID', async () => {
    const backend = fakeBackend({ autoResolve: true });
    const { instance } = await contractChat({
      openChatByDefault: true,
      messaging: {
        skipWelcome: true,
        customSendMessage: backend.customSendMessage,
      },
    });
    const send = (text: string) =>
      act(() => instance.send({ id: 'shared', input: { text } }));
    await send('first text');
    await send('second text');
    await waitFor(() => expect(mainPanelText()).toContain('second text'));
    expect(mainPanelText()).toContain('first text');
  });
});
