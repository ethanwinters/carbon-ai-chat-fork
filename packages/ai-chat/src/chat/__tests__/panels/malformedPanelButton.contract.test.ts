// @vitest-environment jsdom
// happy-dom 21 does not retarget event.target out of shadow roots, which the card and button clicks need.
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
  ButtonItemType,
  MessageResponseTypes,
  type ButtonItem,
} from '../../../aiChatEntry';
import {
  byRole,
  click,
  contractChat,
  contractSetup,
  mainPanelText,
  responseOf,
  textResponse,
} from '../helpers/contract';

// @covers response-type.button config.onError
describe('a show_panel button with no panel', () => {
  contractSetup();

  it('reports one error on click and leaves the chat running', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const onError = vi.fn();
    const { instance } = await contractChat({
      openChatByDefault: true,
      messaging: { skipWelcome: true },
      onError,
    });
    const item = {
      response_type: MessageResponseTypes.BUTTON,
      button_type: ButtonItemType.SHOW_PANEL,
      label: 'Open details',
    } as ButtonItem;
    await act(() => instance.messaging.addMessage(responseOf('bad', [item])));
    await click(await waitFor(() => byRole('button', 'Open details')));
    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
    await act(() =>
      instance.messaging.addMessage(textResponse('Still here', 'later'))
    );
    await waitFor(() => expect(mainPanelText()).toContain('Still here'));
    expect(onError).toHaveBeenCalledTimes(1);
  });
});
