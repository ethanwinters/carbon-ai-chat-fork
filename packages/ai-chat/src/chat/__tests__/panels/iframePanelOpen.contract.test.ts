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
  MessageResponseTypes,
  PageObjectId,
  type IFrameItem,
} from '../../../aiChatEntry';
import {
  byRole,
  byTestId,
  click,
  contractChat,
  contractSetup,
  responseOf,
} from '../helpers/contract';

const FRAME: IFrameItem = {
  response_type: MessageResponseTypes.IFRAME,
  source: 'https://example.com/embed',
  title: 'Example frame',
};

/** Whether `root` draws an iframe, through open shadow roots. */
function drawsIframe(root: ParentNode): boolean {
  return Array.from(root.querySelectorAll('*')).some(
    (node) =>
      node.localName === 'iframe' ||
      (node.shadowRoot && drawsIframe(node.shadowRoot))
  );
}

// @covers response-type.iframe
describe('opening the iframe panel', () => {
  contractSetup();

  it('has the iframe in the panel by the time it is open, under reduced motion', async () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: query.includes('prefers-reduced-motion'),
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList
    );
    const { instance } = await contractChat({
      openChatByDefault: true,
      messaging: { skipWelcome: true },
    });
    await act(() =>
      instance.messaging.addMessage(responseOf('frame', [FRAME]))
    );
    const drawnAtOpen: boolean[] = [];
    byTestId(PageObjectId.CHAT_WIDGET).addEventListener(
      'openend',
      (event) => drawnAtOpen.push(drawsIframe(event.target as HTMLElement)),
      true
    );
    await click(
      await waitFor(() =>
        byRole('button', 'Example frameexample.comhttps://example.com/embed')
      )
    );
    await waitFor(() => expect(drawnAtOpen).toEqual([true]));
  });
});
