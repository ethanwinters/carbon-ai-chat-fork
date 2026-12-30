// @vitest-environment jsdom
// happy-dom 21 does not retarget event.target out of shadow roots, which the chat's React handlers need.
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
  MessageResponseTypes,
  MessageState,
  type ChatInstance,
  type OptionItem,
} from '../../../aiChatEntry';
import {
  byRole,
  click,
  contractChat,
  contractSetup,
  fakeBackend,
  mainPanelText,
  responseOf,
  textItem,
} from '../helpers/contract';

function choices(title: string): OptionItem {
  return {
    response_type: MessageResponseTypes.OPTION,
    title,
    options: [
      { label: 'Yes', value: { input: { text: 'yes' } }, silent: true },
      { label: 'No', value: { input: { text: 'no' } }, silent: true },
    ],
  };
}

async function mountChoices(): Promise<ChatInstance> {
  const backend = fakeBackend({ autoResolve: true });
  const { instance } = await contractChat({
    openChatByDefault: true,
    messaging: {
      skipWelcome: true,
      customSendMessage: backend.customSendMessage,
    },
  });
  return instance;
}

// @covers response-type.option
describe('a choice when its message is written again', () => {
  contractSetup();

  // @covers instance.messaging.upsertMessage
  it('keeps the option the user picked when the message is marked ERROR', async () => {
    const instance = await mountChoices();
    await act(() =>
      instance.messaging.upsertMessage(
        'failed-choice',
        MessageState.COMPLETE,
        () => responseOf('failed-choice', [choices('Continue?')])
      )
    );
    await click(await waitFor(() => byRole('button', 'Yes')));
    await waitFor(() => expect(byRole('button', 'Yes').tabIndex).toBe(-1));
    await act(() =>
      instance.messaging.upsertMessage(
        'failed-choice',
        MessageState.ERROR,
        (previous) => previous
      )
    );
    expect(byRole('button', 'Yes').tabIndex).toBe(-1);
    expect(byRole('button', 'No').tabIndex).toBe(0);
  });

  // @covers instance.messaging.insertHistory
  it('starts a list over when insertHistory brings a new copy of its message', async () => {
    const instance = await mountChoices();
    await act(() =>
      instance.messaging.addMessage(
        responseOf('kept-choice', [choices('Continue?')])
      )
    );
    await click(await waitFor(() => byRole('button', 'Yes')));
    await waitFor(() => expect(byRole('button', 'Yes').tabIndex).toBe(-1));
    await act(() =>
      instance.messaging.insertHistory([
        {
          message: responseOf('kept-choice', [choices('Continue again?')]),
          time: '2026-01-01T00:00:00.000Z',
        },
      ])
    );
    await waitFor(() => expect(mainPanelText()).toContain('Continue again?'));
    expect(byRole('button', 'Yes').tabIndex).toBe(0);
  });

  // @covers instance.messaging.insertHistory
  it('keeps the option the user picked when insertHistory adds other messages', async () => {
    const instance = await mountChoices();
    await act(() =>
      instance.messaging.addMessage(
        responseOf('kept-choice', [choices('Continue?')])
      )
    );
    await click(await waitFor(() => byRole('button', 'Yes')));
    await waitFor(() => expect(byRole('button', 'Yes').tabIndex).toBe(-1));
    await act(() =>
      instance.messaging.insertHistory([
        {
          message: responseOf('older', [textItem('Older reply')]),
          time: '2026-01-01T00:00:00.000Z',
        },
      ])
    );
    await waitFor(() => expect(mainPanelText()).toContain('Older reply'));
    expect(byRole('button', 'Yes').tabIndex).toBe(-1);
  });
});
