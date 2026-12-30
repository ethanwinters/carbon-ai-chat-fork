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
  contractSetup,
  deepActiveElement,
  focusHostButton,
  openChat,
  pause,
} from '../helpers/contract';

// @covers instance.requestFocus instance.updateInputIsDisabled
describe('requestFocus around enabling the input', () => {
  contractSetup();

  it('moves focus to a rich editor input that was enabled just before the call', async () => {
    const { instance } = await openChat();
    const editor = await act(async () => instance.input.getEditor());
    await act(async () => {
      instance.updateInputIsDisabled(true);
    });
    expect(editor.isEditable).toBe(false);
    focusHostButton();
    let result: boolean | void;
    await act(async () => {
      instance.updateInputIsDisabled(false);
      result = instance.requestFocus();
    });
    expect(result).toBe(true);
    await waitFor(() => expect(editor.isFocused).toBe(true));
  });

  it('leaves focus where it is when the input is enabled later', async () => {
    const { instance } = await openChat();
    await act(async () => {
      instance.updateInputIsDisabled(true);
    });
    const button = focusHostButton();
    await act(async () => {
      instance.requestFocus();
    });
    await pause();
    await act(async () => {
      instance.updateInputIsDisabled(false);
    });
    await pause();
    expect(deepActiveElement()).toBe(button);
  });
});
