/*
 *  Copyright IBM Corp. 2026, 2027
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import { act } from '@testing-library/react';
import { userEvent } from 'vitest/browser';

import {
  ButtonItemType,
  type ChatInstance,
  MessageResponseTypes,
  PageObjectId,
} from '../../../aiChatEntry';
import {
  allByRole,
  byRole,
  byTestId,
  focusHostButton,
  responseOf,
} from '../helpers/contract';
import { deep } from '../helpers/browserPanels';
import {
  FOCUS_WAIT,
  HOSTS,
  focusSetup,
  hasFocus,
  isVisible,
  openChat,
} from '../helpers/browserFocus';

/**
 * Clearing the conversation while a "show panel" button's panel covers the
 * chat, on both hosts, with real layout: the input under it works again.
 */

const TITLE = 'Order details';
const LABEL = 'Show order details';

focusSetup();

const input = () => byTestId(PageObjectId.INPUT);
const panel = () =>
  deep('cds-aichat-panel[data-panel-name="response"]') as HTMLElement;

async function openPanel(instance: ChatInstance) {
  await act(() =>
    instance.messaging.addMessage(
      responseOf('panel-response', [
        {
          response_type: MessageResponseTypes.BUTTON,
          button_type: ButtonItemType.SHOW_PANEL,
          label: LABEL,
          panel: {
            title: TITLE,
            body: [
              { response_type: MessageResponseTypes.TEXT, text: 'Order 1' },
            ],
          },
        },
      ])
    )
  );
  await userEvent.click(byRole('button', LABEL));
  await expect
    .poll(() => allByRole('dialog', TITLE).some(isVisible), FOCUS_WAIT)
    .toBe(true);
}

for (const host of HOSTS) {
  describe(`clearConversation with a response panel open (${host})`, () => {
    it('uncovers the input, so a click reaches it', async () => {
      const instance = await openChat(host, 'ltr');
      await openPanel(instance);
      await act(() => instance.messaging.clearConversation());
      await expect.poll(() => isVisible(panel()), FOCUS_WAIT).toBe(false);

      // Take focus off the input first, so only the click can put it there.
      const outside = focusHostButton();
      expect(hasFocus(outside)).toBe(true);
      await userEvent.click(input());
      expect(hasFocus(input())).toBe(true);
    });

    it('moves focus from the panel to the input', async () => {
      const instance = await openChat(host, 'ltr');
      await openPanel(instance);
      const back = allByRole('button', 'Return to conversation', panel())[0];
      back.focus();
      expect(hasFocus(back)).toBe(true);
      await act(() => instance.messaging.clearConversation());
      await expect.poll(() => hasFocus(input()), FOCUS_WAIT).toBe(true);
    });
  });
}
