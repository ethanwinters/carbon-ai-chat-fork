/*
 *  Copyright IBM Corp. 2026, 2027
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import { act, waitFor } from '@testing-library/react';

import {
  BusEventHistoryBegin,
  BusEventHistoryEnd,
  BusEventReceive,
  BusEventSend,
  BusEventType,
  ChatInstance,
  HistoryItem,
  Message,
  MessageResponse,
} from '../../../aiChatEntry';
import {
  contractChat,
  contractSetup,
  describeShared,
  fakeBackend,
  ids,
  outputTexts,
  recordEvents,
  responseOf,
  textResponse,
  userDefinedItem,
} from '../helpers/contract';

const T0 = '2024-01-01T00:00:00.000Z';
const T1 = '2024-01-01T00:00:01.000Z';

/** Freezes the value and everything it holds, the way an immutable store does. */
function deepFrozen<T>(value: T): T {
  Object.values(value).forEach((child) => {
    if (child && typeof child === 'object') {
      deepFrozen(child);
    }
  });
  return Object.freeze(value);
}

const question = (): Message => ({ id: 'q1', input: { text: 'hello' } });
const answer = (extra: Partial<MessageResponse> = {}): Message =>
  textResponse('hi', 'a1', { request_id: 'q1', ...extra });

const asHistory = (messages: readonly Message[]): HistoryItem[] =>
  messages.map((message, index) => ({ message, time: [T0, T1][index] }));

const texts = (message: Message) => outputTexts(message as MessageResponse);

/** Mounts an open chat whose loader returns `items`. */
async function mountWithHistory(
  items: HistoryItem[],
  onBeforeRender?: (instance: ChatInstance) => void
) {
  const backend = fakeBackend({ autoResolve: true });
  const { instance } = await contractChat({
    openChatByDefault: true,
    onBeforeRender,
    messaging: {
      customSendMessage: backend.customSendMessage,
      customLoadHistory: async () => items,
    },
  });
  await waitFor(() => expect(instance.getState().status).not.toBe('loading'));
  return { backend, messages: instance.getState().messages };
}

/** Has a short conversation, and returns what the chat gave the host during it. */
async function haveConversation() {
  const backend = fakeBackend({ autoResolve: true });
  const { instance, unmount } = await contractChat({
    openChatByDefault: true,
    messaging: {
      skipWelcome: true,
      customSendMessage: backend.customSendMessage,
    },
  });
  const events = recordEvents(instance, [
    BusEventType.SEND,
    BusEventType.RECEIVE,
  ]);
  await act(() => instance.send('hello'));
  await act(() => instance.messaging.addMessage(textResponse('hi', 'a1')));
  await waitFor(() => expect(events.types()).toEqual(['send', 'receive']));
  const fromState = instance.getState().messages;
  const fromEvents = [
    events.of<BusEventSend>(BusEventType.SEND)[0].data,
    events.of<BusEventReceive>(BusEventType.RECEIVE)[0].data,
  ];
  unmount();
  return { fromState, fromEvents };
}

// @covers config.messaging.customLoadHistory event.history:begin state.messages
// @covers state.status
describe('customLoadHistory with messages the host froze', () => {
  contractSetup();

  it.each([
    {
      frozen: 'the message only',
      messages: (): Message[] =>
        [question(), answer()].map((item) => Object.freeze(item)),
    },
    {
      frozen: 'the message and everything in it',
      messages: (): Message[] => deepFrozen([question(), answer()]),
    },
    {
      frozen: 'only the history field',
      messages: (): Message[] => [
        {
          id: 'q1',
          input: { text: 'hello' },
          history: Object.freeze({ label: 'hello' }),
        },
        answer({ history: Object.freeze({ silent: false }) }),
      ],
    },
    {
      // A spread of a message from an event keeps this field, still frozen.
      frozen: 'only the ui_state_internal field',
      messages: (): Message[] => [
        {
          id: 'q1',
          input: { text: 'hello' },
          ui_state_internal: Object.freeze({}),
        },
        answer({ ui_state_internal: Object.freeze({}) }),
      ],
    },
  ])(
    "shows them and leaves the host's objects as they were when it froze $frozen",
    async ({ messages: make }) => {
      const given = make();
      const { backend, messages } = await mountWithHistory(asHistory(given));
      expect(messages.map(({ id }) => id)).toEqual(['q1', 'a1']);
      expect(messages.map(({ history }) => history?.timestamp)).toEqual([
        Date.parse(T0),
        Date.parse(T1),
      ]);
      expect(texts(messages[1])).toEqual(['hi']);
      // Loaded history replaces the welcome.
      expect(backend.requests).toHaveLength(0);
      expect(given).toEqual(make());
    }
  );

  it('shows messages taken from getState()', async () => {
    const { fromState } = await haveConversation();
    expect(fromState).toHaveLength(2);
    const { messages } = await mountWithHistory(asHistory(fromState));
    expect(messages.map(({ id }) => id)).toEqual(fromState.map(({ id }) => id));
    expect(texts(messages[1])).toEqual(['hi']);
  });

  it('shows messages taken from the send and receive events', async () => {
    const { fromEvents } = await haveConversation();
    const { messages } = await mountWithHistory(asHistory(fromEvents));
    expect(messages.map(({ id }) => id)).toEqual(
      fromEvents.map(({ id }) => id)
    );
    expect(texts(messages[1])).toEqual(['hi']);
  });

  it("applies a history:begin handler's edit to the chat and not to the host's message", async () => {
    const given = deepFrozen([answer()]);
    const { messages } = await mountWithHistory(
      asHistory(given),
      (instance) => {
        instance.on({
          type: BusEventType.HISTORY_BEGIN,
          handler: (event: BusEventHistoryBegin) => {
            const message = event.messages[0] as {
              output: { generic: { text: string }[] };
            };
            message.output.generic[0].text = 'edited';
          },
        });
      }
    );
    expect(texts(messages[0])).toEqual(['edited']);
    expect(texts(given[0])).toEqual(['hi']);
  });

  it('freezes its copy before history:end, so a handler there can change nothing', async () => {
    const ended: Message[] = [];
    await mountWithHistory(asHistory([Object.freeze(answer())]), (instance) => {
      instance.on({
        type: BusEventType.HISTORY_END,
        handler: (event: BusEventHistoryEnd) => {
          ended.push(...event.messages);
        },
      });
    });
    expect(ended).toHaveLength(1);
    const [message] = ended as MessageResponse[];
    expect(Object.isFrozen(message)).toBe(true);
    expect(Object.isFrozen(message.output.generic[0])).toBe(true);
  });

  it.each([
    { frozen: 'nothing in it', make: answer },
    {
      // The chat never writes to the output, so it needs no copy.
      frozen: 'only its output',
      make: () => {
        const message = answer() as MessageResponse;
        deepFrozen(message.output);
        return message;
      },
    },
  ])("loads the host's own object when $frozen is frozen", async ({ make }) => {
    const given: Message = make();
    const begun: Message[] = [];
    await mountWithHistory(asHistory([given]), (instance) => {
      instance.on({
        type: BusEventType.HISTORY_BEGIN,
        handler: (event: BusEventHistoryBegin) => {
          begun.push(...event.messages);
        },
      });
    });
    expect(begun).toHaveLength(1);
    // Hosts can rely on the object they passed being the one they get back.
    expect(begun[0]).toBe(given);
    expect(given.history?.timestamp).toBe(Date.parse(T0));
  });
});

// @covers instance.messaging.insertHistory state.messages
describeShared('insertHistory with messages the host froze', (makeDriver) => {
  it('adds a message whose history field alone is frozen', async () => {
    const chat = await makeDriver();
    const history = Object.freeze({ silent: false });
    const given = answer({ history });
    await act(() => chat.messaging.insertHistory(asHistory([given])));
    expect(ids(chat)).toEqual(['a1']);
    expect(given).toEqual(answer({ history }));
  });

  it("leaves a function in a frozen message's user_defined unfrozen", async () => {
    const chat = await makeDriver();
    // The chat can't copy a function, so it shares the host's.
    const onSelect = (): string => 'selected';
    const given = Object.freeze(
      responseOf('a1', [userDefinedItem('item', { onSelect })])
    );
    await act(() => chat.messaging.insertHistory(asHistory([given])));
    expect(ids(chat)).toEqual(['a1']);
    expect(Object.isFrozen(onSelect)).toBe(false);
  });
});
