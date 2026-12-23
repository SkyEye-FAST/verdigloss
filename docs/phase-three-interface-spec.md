# Phase three interface specification

## Product and information architecture

Verdigloss is a reference desk, not a dashboard: people arrive to locate a
translation, compare a dense set of language strings, or practise a selected
language. The application shell owns navigation and utilities; each route owns
its task controls.

| Viewport            | Navigation                                                                        | Feature controls                                                                                            |
| ------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Desktop (1025px+)   | Compact top application bar: Query, Table, Quiz; theme, type and GitHub utilities | In a toned band under the application bar                                                                   |
| Tablet (801–1024px) | Top bar with short labels                                                         | Controls wrap within the band; tables remain scrollable                                                     |
| Phone (≤800px)      | Small top bar and fixed safe-area bottom navigation                               | Query controls are a dismissible disclosure; table controls stack; tables get their own horizontal scroller |
| Short landscape     | Top bar stays compact; bottom navigation is not fixed                             | Controls remain in normal document flow and no panel has a fixed width                                      |

## Visual system

The visual reference is an editorial lexicon: pale neutral paper, graphite
type, hairline rules, a moss-green active state, and a small rust semantic
accent. The system uses semantic custom properties for all light/dark values
and declares `color-scheme` on the root.

- Every page has the same skeleton: the application bar, a toned band with the
  page's title and tools (`.page-band`), then its content on the plain page. All
  three share one frame (`.page-frame`, up to 105rem), so their edges line up.
- Above 1680px the root font size grows with the window, up to 1.25 times at
  2560px, so large screens get larger content instead of empty margins.
- A page with nothing to show centres an icon and a sentence (`.page-state`).
- Space, alignment and tone separate content. There are no cards, no accent bars
  beside boxes and no `·` separators. Only controls and popovers have an outline,
  and only popovers have a shadow.
- Tables (`.data-table`) use zebra stripes instead of grid lines. The query
  result is the exception: it is centred as a whole, and its bordered table takes
  the border, header and stripe colour from the string's category. Text wider than
  a name (40 columns in English, 50 in a shown translation) aligns to the start.
- Icons mark navigation, fields, section headings and actions; a text label
  accompanies them, except for a few familiar actions that have an accessible name.

- Titles: always serif, matched to the interface language (`--title-font`). They
  are part of the design, so the serif/sans switch changes translations only.
- UI: sans stack matched to the interface language; code and keys use the monospace stack.
- Translations: every language names a serif and a sans font for its script. Installed
  fonts come first; the web fonts in `src/assets/fonts` load only for languages on the
  page. Menus that list every language (`.lang-label`) use installed fonts only.
- Spacing is a four-pixel scale (4–48px), controls are 44px high (slightly less for
  the export formats and phone pagination), radius is 2px, and motion is 90–240ms.
- Breakpoints: 800px (phone shell), 1100px (narrower gutters) and 1200px (table
  tools on two rows).
- Safe-area insets pad the mobile bar and all page edges.

## Interaction and accessibility

- Landmarks: application header, primary navigation, main content and route
  headings. Active routes use `aria-current`.
- The multi-language control is a button + labelled checkbox popover. Escape
  and outside clicks close it, and focus returns to the trigger. It opens with the
  selected languages first; rows do not move while they are being ticked. Selecting
  and clearing act on the languages shown, so on the matches of a search, and changes
  to several languages can be undone. Shift selects a range, and the arrow keys move
  between the search field and the options.
- Query matches are a group of radio buttons with an announced count. Enter in the
  query field moves to them, and the arrow keys choose. Empty/error states are text,
  not colour alone, and every search without results is announced.
- Controls have visible `:focus-visible` rings. Icon-only actions have labels.
- Tables retain table semantics, captions, header scopes, sticky header/key
  where viable, and are wrapped rather than causing page-level overflow.
- Live messages are used only for query counts, exports, copy/share and
  validation feedback.

## Motion

Motion shows that an action worked, or where something went. Nothing else moves, and
nobody waits for it: the tokens in `motion.css` run from 90ms to 240ms, and leaving is
faster than arriving.

- A change of page, folding the query controls and switching the Java Edition column are
  view transitions (`withViewTransition`). The application bar, the band and the result
  are the same things before and after, so they move to their new place. Everything else
  cross-fades, faster than the movement, so that old and new text barely overlap.
- These parts have a `view-transition-name` only during a transition. A permanent name
  would make a stacking context, which traps the menus of the band.
- Every menu opens in the same way: it fades in while it drops by 4px.
- A new result keeps the frame of its table still and fades in the text. The last result
  stays until the search has another one, and typing that finds the same result again
  leaves it alone.
- When the query language field comes or goes, the other fields slide to their place.
- With reduced motion nothing moves and there are no view transitions; short fades stay.
  Browsers without view transitions show the change at once.

## Route behaviour

- Query: the controls form one collapsible row in the band. Below it, the match
  list sits beside the result and keeps its own scroll; on phones it stacks above
  the result. The scope menu takes several choices at once; each match shows the text
  in which it was found.
- Bedrock Edition: the query page for the other edition, reached by the links at the
  top of the band, like the colours from the table. An option adds a third column with
  the Java Edition translations in a quieter colour, and their version below the result.
  The query page itself never shows Bedrock Edition translations. The two share what is
  searched for.
- Table and colours: dense striped table with a sticky key column, whose edge
  shows once other columns slide beneath it. At 800px and below, each key becomes
  a striped block of language and translation pairs.
- Quiz portal: two halves fill the screen. One starts a random or shared quiz; the
  other shows a sample answer in the selected language with the character-state
  legend. They stack at 1000px and below.
- Active quiz: centred question, answer slots with a state underline (dashed for
  hinted characters) and textual progress. Summary: results beside the striped
  answer table.
