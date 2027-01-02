/*
 *  Copyright IBM Corp. 2027
 *
 *  This source code is licensed under the Apache-2.0 license found in the
 *  LICENSE file in the root directory of this source tree.
 *
 *  @license
 */

/**
 * The source cards under a search answer: the card on screen is the source
 * the answer highlights, and each card fits the carousel. The checks read
 * where the cards are drawn and where focus lands, so they run in a browser.
 */

import { act } from '@testing-library/react';
import { page, server, userEvent } from 'vitest/browser';

import { deepQuerySelector } from '@carbon/ai-chat-components/es/globals/utils/dom-utils.js';

import {
  ConversationalSearchItemCitation,
  GenericItem,
  MessageResponseTypes,
} from '../../../aiChatEntry';
import { allByRole, byRole, responseOf } from '../helpers/contract';
import {
  DIRECTIONS,
  FOCUS_WAIT,
  HOSTS,
  focusSetup,
  hasFocus,
  openChat,
} from '../helpers/browserFocus';

type Source = Partial<ConversationalSearchItemCitation>;
type Host = (typeof HOSTS)[number];
type Direction = (typeof DIRECTIONS)[number];

const TITLES = ['One', 'Two', 'Three'];

// Each source cites the word at its place in the answer.
const ANSWER = 'Alpha Bravo Delta';
const WORDS = ANSWER.split(' ');

const LINK: Source = { url: 'https://www.example.com/page' };
const PLAIN: Source = {};
// A card with a search result opens it in a panel.
const resultAt = (index: number): Source => ({ search_result_idx: index });
const RESULT = resultAt(0);
const LONG: Source = { text: 'More words than a card can hold. '.repeat(30) };

const STRINGS = {
  carousel_nextNavButton: 'Next source',
  carousel_prevNavButton: 'Previous source',
  conversationalSearch_toggleCitations: 'Sources',
};

const next = () => byRole('button', STRINGS.carousel_nextNavButton);
const previous = () => byRole('button', STRINGS.carousel_prevNavButton);

/** The slides, in order, once the carousel has started. */
function slides(): HTMLElement[] {
  const carousel = deepQuerySelector(document.body, 'cds-aichat-carousel');
  return [...(carousel?.querySelectorAll<HTMLElement>('[data-index]') ?? [])];
}

/** The titles of the cards drawn in the carousel's view, left to right only. */
function sourcesInView(): string[] {
  return TITLES.filter((_title, index) => {
    const slide = slides()[index];
    if (!slide || getComputedStyle(slide).visibility !== 'visible') {
      return false;
    }
    const view = slide.parentElement.getBoundingClientRect();
    return Math.abs(slide.getBoundingClientRect().left - view.left) < 1;
  });
}

/**
 * Moves focus one stop back. WebKit's Tab key skips a plain button unless
 * Option is held, as Safari's does.
 */
const tabBack = () =>
  userEvent.keyboard(
    server.browser === 'webkit'
      ? '{Alt>}{Shift>}{Tab}{/Shift}{/Alt}'
      : '{Shift>}{Tab}{/Shift}'
  );

const untilInView = (title: string) =>
  expect.poll(sourcesInView, FOCUS_WAIT).toEqual([title]);

/** How much larger the view is than each card, in whole pixels. */
function spareRoom() {
  return slides().map((slide) => {
    const view = slide.parentElement.getBoundingClientRect();
    const card = slide.querySelector('cds-aichat-card').getBoundingClientRect();
    return {
      width: Math.round(view.width - card.width),
      height: Math.round(view.height - card.height),
    };
  });
}

/** The word the answer highlights. */
const highlighted = () => deepQuerySelector(document.body, 'mark')?.textContent;

/** The text of the panel a source opens in. */
const openedSource = () =>
  deepQuerySelector(document.body, '.cds-aichat--view-source-panel')
    ?.textContent;

async function openSources(
  host: Host,
  direction: Direction,
  sources: Source[]
) {
  const instance = await openChat(host, direction, { strings: STRINGS });
  const answer = {
    response_type: MessageResponseTypes.CONVERSATIONAL_SEARCH,
    text: ANSWER,
    search_results: TITLES.map((title) => ({ body: `Result ${title}` })),
    citations: sources.map((source, index) => {
      const start = ANSWER.indexOf(WORDS[index]);
      return {
        title: TITLES[index],
        text: `Text ${TITLES[index]}`,
        ranges: [{ start, end: start + WORDS[index].length }],
        ...source,
      };
    }),
  } as GenericItem;
  await act(() => instance.messaging.addMessage(responseOf('r1', [answer])));
  await userEvent.click(
    byRole('button', STRINGS.conversationalSearch_toggleCitations)
  );
  await expect.poll(slides, FOCUS_WAIT).toHaveLength(sources.length);
}

focusSetup();

describe.each(HOSTS)('source cards in %s', (host) => {
  it.each([
    ['with a URL', LINK],
    ['without a URL', PLAIN],
    ['with a search result', RESULT],
  ])(
    'shows the source the answer highlights after Next, Next, Previous, %s',
    async (_kind, source) => {
      await openSources(host, 'ltr', [source, source, source]);
      await untilInView('One');
      await userEvent.click(next());
      await untilInView('Two');
      await userEvent.click(next());
      await untilInView('Three');
      await userEvent.click(previous());
      await untilInView('Two');
      // The answer follows once the slide has finished its move.
      await expect.poll(highlighted, FOCUS_WAIT).toBe(WORDS[1]);
      // A new highlight redraws the cards, which must not move them.
      expect(sourcesInView()).toEqual(['Two']);
    }
  );

  it('opens the source in view on a click after Next, Next, Previous', async () => {
    await openSources(host, 'ltr', [0, 1, 2].map(resultAt));
    await untilInView('One');
    await userEvent.click(next());
    await untilInView('Two');
    await userEvent.click(next());
    await untilInView('Three');
    await userEvent.click(previous());
    await untilInView('Two');
    await expect.poll(highlighted, FOCUS_WAIT).toBe(WORDS[1]);
    expect(sourcesInView()).toEqual(['Two']);
    // A click at the middle of the view, whichever card is there.
    await userEvent.click(slides()[0].parentElement);
    await expect.poll(openedSource, FOCUS_WAIT).toContain('Result Two');
  });

  it.each(DIRECTIONS)(
    'fits every kind of card in the view, %s',
    async (direction) => {
      await openSources(host, direction, [LINK, PLAIN, RESULT]);
      // The view is as tall as the shortest card, so a taller one is cut off.
      await expect
        .poll(spareRoom, FOCUS_WAIT)
        .toEqual([LINK, PLAIN, RESULT].map(() => ({ width: 0, height: 0 })));
    }
  );

  it('keeps the sources when a new page size turns a long one into a button', async () => {
    await openSources(host, 'ltr', [LONG, LONG, LONG]);
    await untilInView('One');
    // The source starts as a plain card.
    expect(allByRole('button', 'One')).toHaveLength(0);
    await page.viewport(700, 600);
    await expect.poll(() => byRole('button', 'One'), FOCUS_WAIT).not.toBeNull();
    await untilInView('One');
    await userEvent.click(next());
    await untilInView('Two');
  });

  it('moves focus from the buttons to the card in view, and outlines it', async () => {
    await openSources(host, 'ltr', [RESULT, RESULT, RESULT]);
    await untilInView('One');
    await userEvent.click(next());
    await untilInView('Two');
    act(() => previous().focus());
    await tabBack();
    const card = byRole('button', 'Two');
    expect(hasFocus(card)).toBe(true);
    // High contrast modes drop the card's own ring, which is a shadow.
    expect(getComputedStyle(card).outlineStyle).toBe('solid');
    expect(sourcesInView()).toEqual(['Two']);
  });
});
