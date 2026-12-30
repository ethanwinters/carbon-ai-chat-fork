/*
 *  Copyright IBM Corp. 2026
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

import { act, waitFor } from '@testing-library/react';
import type { Editor } from '@tiptap/core';
import type {
  ChatInstance,
  PublicConfig,
  SuggestionItem,
} from '../../../aiChatEntry';
import {
  allByRole,
  byRole,
  click,
  contractSetup,
  openChat,
} from '../helpers/contract';

/** Opens a chat (see `openChat`), then loads and focuses its rich editor. */
async function openEditor(
  config: Partial<PublicConfig>
): Promise<{ instance: ChatInstance; editor: Editor }> {
  const { instance } = await openChat(config);
  const editor = await act(async () => instance.input.getEditor());
  await act(async () => {
    editor.commands.focus();
  });
  return { instance, editor };
}

/**
 * Inserts text at the caret through the public editor handle. jsdom can't
 * type real keystrokes into the rich editor, so this stands in for typing.
 */
async function insert(editor: Editor, text: string): Promise<void> {
  await act(async () => {
    editor.commands.insertContent(text);
  });
}

/** The visible suggestion options with this name. */
function options(name: string): HTMLElement[] {
  return allByRole('option', name);
}

/** Waits for the suggestion option with this name, then clicks it. */
async function choose(name: string): Promise<void> {
  await waitFor(() => expect(options(name)).toHaveLength(1));
  await click(byRole('option', name));
}

/**
 * Records the errors that reach no handler, which a browser reports on the page
 * and Node reports on the process, and keeps them from failing the test.
 */
function captureUnhandledErrors(): { errors: unknown[]; release: () => void } {
  const errors: unknown[] = [];
  const record = (error: unknown) => {
    errors.push(error);
  };
  const restore = (['uncaughtException', 'unhandledRejection'] as const).map(
    (name) => {
      const runner = process.rawListeners(name) as (() => void)[];
      process.removeAllListeners(name);
      process.on(name, record);
      return () => {
        process.off(name, record);
        runner.forEach((listener) => process.on(name, listener));
      };
    }
  );
  return { errors, release: () => restore.forEach((undo) => undo()) };
}

const ALICE: SuggestionItem = { id: 'alice', label: 'Alice', value: '@alice' };

// @covers config.input.mention config.onError
describe('a suggestion callback that fails', () => {
  contractSetup();

  it('keeps the chat running when items rejects, and asks again on the next keystroke', async () => {
    const unhandled = captureUnhandledErrors();
    const failure = new Error('lookup failed');
    const onError = vi.fn();
    let failing = true;
    try {
      const { editor } = await openEditor({
        onError,
        input: {
          mention: {
            trigger: '@',
            items: async () => {
              if (failing) {
                throw failure;
              }
              return [ALICE];
            },
          },
        },
      });
      await insert(editor, '@a');
      await waitFor(() => expect(unhandled.errors).toEqual([failure]));
      expect(onError).not.toHaveBeenCalled();
      failing = false;
      await insert(editor, 'l');
      await waitFor(() => expect(options('Alice')).toHaveLength(1));
    } finally {
      unhandled.release();
    }
  });

  it('inserts the chosen item and keeps the chat running when onSelect throws', async () => {
    const unhandled = captureUnhandledErrors();
    const failure = new Error('host onSelect failed');
    const onError = vi.fn();
    try {
      const { instance, editor } = await openEditor({
        onError,
        input: {
          mention: {
            trigger: '@',
            items: [ALICE],
            onSelect: () => {
              throw failure;
            },
          },
        },
      });
      await insert(editor, '@al');
      await choose('Alice');
      await waitFor(() => expect(unhandled.errors).toEqual([failure]));
      expect(instance.state.get().input.rawValue).toBe('@Alice ');
      await waitFor(() => expect(options('Alice')).toHaveLength(0));
      expect(onError).not.toHaveBeenCalled();
    } finally {
      unhandled.release();
    }
  });
});
