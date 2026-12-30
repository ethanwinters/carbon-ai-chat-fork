/*
 *  Copyright IBM Corp. 2026
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import { act } from '@testing-library/react';
import { MessageState } from '../../../aiChatEntry';
import {
  contractChat,
  contractSetup,
  pause,
  textResponse,
} from '../helpers/contract';

describe('an instance the host keeps after its chat is removed', () => {
  contractSetup();

  // @covers instance.messaging.upsertMessage
  it('resolves upsertMessage for a new ID after the chat is removed', async () => {
    const { instance, unmount } = await contractChat({
      openChatByDefault: true,
      messaging: { skipWelcome: true },
    });
    await act(async () => unmount());
    await pause();
    await expect(
      instance.messaging.upsertMessage('late', MessageState.COMPLETE, () =>
        textResponse('Too late', 'late')
      )
    ).resolves.toBeUndefined();
  });

  // @covers instance.destroySession config.persistedState
  it('calls onStateChange once with the cleared state for destroySession', async () => {
    const onStateChange = vi.fn();
    const { instance, unmount } = await contractChat({
      openChatByDefault: true,
      messaging: { skipWelcome: true },
      persistedState: { onStateChange },
    });
    await act(async () => unmount());
    await pause();
    onStateChange.mockClear();
    await act(() => instance.destroySession());
    expect(onStateChange).toHaveBeenCalledTimes(1);
    expect(onStateChange.mock.calls[0][0]).toMatchObject({
      hasSentNonWelcomeMessage: false,
    });
  });
});
