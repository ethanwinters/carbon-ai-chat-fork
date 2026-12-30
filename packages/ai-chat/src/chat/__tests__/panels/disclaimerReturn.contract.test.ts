/*
 *  Copyright IBM Corp. 2026
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import { waitFor } from '@testing-library/react';
import { PageObjectId, type ChatContainerProps } from '../../../aiChatEntry';
import {
  byTestId,
  contractChat,
  contractSetup,
  getByTestId,
  isDisabled,
  pause,
} from '../helpers/contract';

function propsWith(isOn: boolean, terms: string): Partial<ChatContainerProps> {
  return {
    openChatByDefault: true,
    messaging: { skipWelcome: true },
    disclaimer: { isOn, disclaimerHTML: `<p>${terms}</p>` },
  };
}

const accept = () => getByTestId(PageObjectId.DISCLAIMER_ACCEPT_BUTTON);

// @covers config.disclaimer
describe('a disclaimer turned off and on again', () => {
  contractSetup();

  it('keeps Accept disabled until the new terms are scrolled to the end', async () => {
    // Terms that fit count as read, so the first ones enable Accept.
    const { rerender } = await contractChat(propsWith(true, 'First terms'));
    await waitFor(() => expect(isDisabled(accept())).toBe(false));
    await rerender(propsWith(false, 'First terms'));
    await waitFor(() =>
      expect(byTestId(PageObjectId.DISCLAIMER_ACCEPT_BUTTON)).toBeNull()
    );
    // Terms longer than the panel.
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(1000);
    await rerender(propsWith(true, 'New terms'));
    // The chat checks the scroll position for the first half second.
    await pause(600);
    expect(isDisabled(accept())).toBe(true);
  });
});
