/*
 *  Copyright IBM Corp. 2026
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import { act } from '@testing-library/react';
import {
  BusEventType,
  MessageResponseTypes,
  type BusEventUserDefinedResponse,
  type ChatInstance,
  type GenericItem,
  type MessageResponse,
} from '../../../aiChatEntry';
import {
  contractChat,
  contractSetup,
  pause,
  responseOf,
  textItem,
  textResponse,
} from '../helpers/contract';

/** Records the `value` of the item in each `userDefinedResponse` event. */
function recordValues(instance: ChatInstance): string[] {
  const values: string[] = [];
  instance.on({
    type: BusEventType.USER_DEFINED_RESPONSE,
    handler: (event: BusEventUserDefinedResponse) => {
      values.push(String(event.data.message.user_defined?.value));
    },
  });
  return values;
}

function withReasoning(id: string, value: string): MessageResponse {
  return {
    ...responseOf(id, [textItem('Answer')]),
    message_options: {
      reasoning: {
        content: [
          {
            response_type: MessageResponseTypes.USER_DEFINED,
            user_defined: { value },
          } as GenericItem,
        ],
      },
    },
  } as MessageResponse;
}

// @covers event.userDefinedResponse
describe('userDefinedResponse for reasoning items at the edges of a chat', () => {
  contractSetup();

  // @covers instance.messaging.restartConversation
  it('fires a reasoning item of the restart welcome once', async () => {
    const { instance } = await contractChat({
      openChatByDefault: true,
      messaging: {
        customSendMessage: async (_request, _options, chat) => {
          await chat.messaging.addMessage(withReasoning('', 'thought'));
        },
      },
    });
    await pause();
    const values = recordValues(instance);
    await act(() => instance.messaging.restartConversation());
    await pause();
    // Changes a prop of the welcome's row, as any later message does.
    await act(() => instance.messaging.addMessage(textResponse('Later', 'l1')));
    await pause();
    expect(values).toEqual(['thought']);
  });

  it('fires no reasoning event while the chat is being removed', async () => {
    const { instance, unmount } = await contractChat({
      openChatByDefault: true,
      homescreen: { isOn: true, greeting: 'Hi' },
      messaging: { skipWelcome: true },
    });
    const values = recordValues(instance);
    await act(() =>
      instance.messaging.insertHistory([
        {
          message: withReasoning('h1', 'late'),
          time: '2026-01-01T00:00:00.000Z',
        },
      ])
    );
    await act(() => instance.changeView({ mainWindow: false }));
    const before = values.length;
    await act(async () => unmount());
    await pause();
    expect(values.slice(before)).toEqual([]);
  });
});
