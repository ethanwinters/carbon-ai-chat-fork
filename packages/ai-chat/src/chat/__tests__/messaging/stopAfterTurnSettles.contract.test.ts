// @vitest-environment jsdom
// happy-dom 21 does not retarget event.target out of shadow roots, which the stop button's click needs.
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
  BusEventType,
  MessageState,
  PageObjectId,
  type GenericItem,
} from '../../../aiChatEntry';
import {
  byRole,
  byTestId,
  click,
  contractChat,
  contractSetup,
  fakeBackend,
  pause,
  responseOf,
  textItem,
} from '../helpers/contract';

// @covers event.stopStreaming instance.messaging.upsertMessage state.status
describe('Stop when its turn settles first', () => {
  contractSetup();

  it('ends an upsert stream on Stop when the send settles during an async stopStreaming handler', async () => {
    const backend = fakeBackend();
    const { instance } = await contractChat({
      openChatByDefault: true,
      messaging: {
        skipWelcome: true,
        customSendMessage: backend.customSendMessage,
      },
    });
    instance.on({
      type: BusEventType.STOP_STREAMING,
      handler: async () => {
        backend.requests[0].resolve();
        await new Promise((resolve) => setTimeout(resolve, 20));
      },
    });
    let sending: Promise<void>;
    await act(async () => {
      sending = instance.send('hi');
    });
    await backend.next();
    await act(() =>
      instance.messaging.upsertMessage('up', MessageState.STREAMING, () =>
        responseOf('up', [
          {
            ...textItem('Partial', 'i1'),
            streaming_metadata: { id: 'i1', cancellable: true },
          } as GenericItem,
        ])
      )
    );
    const stop = await waitFor(() => {
      return byRole('button', 'Stop response');
    });
    await click(stop);
    await act(async () => {
      await sending;
      await pause(80);
    });
    expect(instance.getState().status).toBe('ready');
    expect(byTestId(PageObjectId.INPUT_SEND)).not.toBeNull();
  });
});
