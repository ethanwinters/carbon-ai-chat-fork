/*
 *  Copyright IBM Corp. 2026
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import { waitFor } from '@testing-library/react';
import { PageObjectId } from '../../../aiChatEntry';
import { byTestId, contractChat, contractSetup } from '../helpers/contract';

/** The theme the chat draws with. */
function chatTheme(): string | null | undefined {
  return byTestId(PageObjectId.CHAT_WIDGET)
    ?.closest('[data-theme]')
    ?.getAttribute('data-theme');
}

// @covers config.injectCarbonTheme
describe('the theme on a page that sets no Carbon theme', () => {
  contractSetup();

  const page = document.documentElement;
  const dark = 'rgb(22, 22, 22)';

  afterEach(() => {
    page.style.backgroundColor = '';
    document.body.style.backgroundColor = '';
  });

  function mountChat() {
    return contractChat({
      openChatByDefault: true,
      messaging: { skipWelcome: true },
    });
  }

  it('is dark when the html background is dark', async () => {
    page.style.backgroundColor = dark;
    await mountChat();
    await waitFor(() => expect(chatTheme()).toBe('g90'));
  });

  it('is dark when an element around the chat is dark on a light page', async () => {
    page.style.backgroundColor = 'rgb(255, 255, 255)';
    document.body.style.backgroundColor = dark;
    await mountChat();
    await waitFor(() => expect(chatTheme()).toBe('g90'));
  });

  it('is white when nothing behind the chat has a background', async () => {
    await mountChat();
    await waitFor(() => expect(chatTheme()).toBe('white'));
  });
});
