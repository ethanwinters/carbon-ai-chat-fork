// @vitest-environment jsdom
// happy-dom 21 does not retarget event.target out of shadow roots, which the chat's React handlers need; the panel button's click fails there.
/*
 *  Copyright IBM Corp. 2026, 2027
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import { act, waitFor } from '@testing-library/react';
import { ButtonItemType, MessageResponseTypes } from '../../../aiChatEntry';
import {
  allByRole,
  byRole,
  click,
  contractChat,
  contractSetup,
  responseOf,
} from '../helpers/contract';

const TITLE = 'Order details';
const LABEL = 'Show order details';

// @covers response-type.button
describe('response panel when the conversation goes', () => {
  contractSetup();

  /** Mounts the chat with a "show panel" button's panel open. */
  async function mountOpenPanel() {
    const { instance } = await contractChat({
      openChatByDefault: true,
      // A panel left open with no message takes this name. Sharing it with the
      // panel's own title means the checks below see that panel too.
      strings: { aria_responsePanel: TITLE },
      messaging: { skipWelcome: true },
    });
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
    await click(byRole('button', LABEL));
    await waitFor(() => expect(allByRole('dialog', TITLE)).toHaveLength(1));
    return instance;
  }

  // @covers instance.messaging.clearConversation
  it('closes on clearConversation', async () => {
    const instance = await mountOpenPanel();
    await act(() => instance.messaging.clearConversation());
    await waitFor(() => expect(allByRole('dialog', TITLE)).toHaveLength(0));
  });

  // @covers instance.messaging.restartConversation
  // With no welcome request, no send closes the panel for the restart.
  it('closes on restartConversation with skipWelcome on', async () => {
    const instance = await mountOpenPanel();
    await act(() => instance.messaging.restartConversation());
    await waitFor(() => expect(allByRole('dialog', TITLE)).toHaveLength(0));
  });
});
