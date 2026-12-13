---
name: BharatLiquid iOS
description: The beginner trading app. Global markets in rupees, printed as clearly as a receipt.
colors:
  ink: "#0a0a0a"
  paper: "#ffffff"
  paper-grouped: "#f3f3f4"
  ink-secondary: "rgba(10, 10, 10, .62)"
  ink-tertiary: "rgba(10, 10, 10, .42)"
  hairline: "rgba(10, 10, 10, .1)"
  wash: "rgba(10, 10, 10, .055)"
  wash-strong: "rgba(10, 10, 10, .09)"
  gain: "#1d7a45"
  loss: "#c2372c"
  night: "#000000"
  night-card: "#141415"
  night-raised: "#1c1c1e"
  night-ink: "#ffffff"
  night-gain: "#3cc472"
  night-loss: "#ff6157"
typography:
  display:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Display, Inter, system-ui, sans-serif"
    fontSize: "46px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.035em"
    fontFeature: "tnum"
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Display, Inter, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.022em"
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Display, Inter, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.018em"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, Inter, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  callout:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, Inter, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, Inter, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.04em"
  caption:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, Inter, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.45
rounded:
  control: "7px"
  segment: "9px"
  field: "11px"
  list: "14px"
  button: "14px"
  card: "18px"
  hero: "22px"
  sheet: "22px"
  pill: "999px"
  device: "56px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  gutter: "16px"
  lg: "20px"
  xl: "28px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.button}"
    height: "52px"
    typography: "{typography.body}"
  button-outline:
    backgroundColor: "{colors.paper-grouped}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    height: "52px"
  button-soft:
    backgroundColor: "{colors.wash-strong}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    height: "52px"
  button-pill:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    height: "34px"
    padding: "0 14px"
  chip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "34px"
    padding: "0 14px"
  chip-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    height: "34px"
  list-group:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.list}"
    padding: "10px 16px"
  direction-choice:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    height: "64px"
  direction-choice-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.card}"
    height: "64px"
  slide-to-confirm:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    height: "62px"
  sheet:
    backgroundColor: "{colors.paper-grouped}"
    rounded: "{rounded.sheet}"
---

# Design System: BharatLiquid iOS

## Overview

**Creative North Star: "The Rupee Receipt"**

Every screen should read like a clean printed receipt: black ink on white paper, every amount in rupees, nothing in small print that matters. The receipt's defining habit is that you see the total before you sign. Here that means the worst case is printed on the ticket before the user slides to confirm. The palette is ink and paper. Colour appears only where money has moved, as a muted green or red on a number. Never on a surface, never as decoration.

The app speaks the iOS design language so a first-time trader feels they already know how to use it. It has a tab bar, large titles that collapse into an inline bar, grouped inset lists, sheets that rise from the bottom and drag away, segmented controls and switches. Within that familiar frame the controls are **tactile and confident**:
- Big ink buttons and a large Long/Short choice.
- Chunky rupee amounts that you type straight into.
- A slide-to-confirm bar as the signature gesture for committing money.

Density is relaxed and the numbers carry the weight.

**Key Characteristics:**
- Ink-on-paper monochrome. Light is white on a cool-grey grouped ground. Dark is true black with charcoal cards.
- One tint: the ink itself drives every interactive element.
- Gain and loss colours are used only on figures that move.
- Large tabular rupee figures are the visual heroes of every screen.
- Native iOS structure with tactile, oversized commit controls.
- Authored line icons in a single 1.7 stroke, filled only for the selected tab.

## Colors

A two-ink system with a single semantic pair, inverted wholesale for night.

### Primary
- **Receipt Ink** (`ink`): text, primary buttons, selected chips and segments, the Long/Short selection, the slide-to-confirm bar, avatars and the chart line. In dark mode its role passes to **Night Ink** (`night-ink`) and every ink surface inverts.

### Neutral
- **Paper** (`paper`): cards, grouped list rows and the onboarding ground.
- **Grouped Paper** (`paper-grouped`): the app background behind grouped lists, and the sheet surface. It is cool enough that white cards lift without a shadow.
- **Secondary Ink** (`ink-secondary`): subtitles, captions and supporting copy. It is an alpha of the ink, never a separate grey.
- **Faint Ink** (`ink-tertiary`): placeholder, disabled and ghost labels, unselected tab icons and chevrons.
- **Hairline** (`hairline`): row separators inset from the leading edge, card edges and bar dividers at 0.5px.
- **Wash** and **Strong Wash** (`wash`, `wash-strong`): pressed states, segmented-control tracks, steppers, soft buttons and logo discs.
- **Night**, **Night Card**, **Night Raised** (`night`, `night-card`, `night-raised`): the dark-mode ground, list surface and raised controls.

### Semantic
- **Gain Green** (`gain`, night `night-gain`): positive P&L and today's change on a rising price.
- **Loss Red** (`loss`, night `night-loss`): negative P&L, the worst-case figure, validation text and destructive actions.

### Named Rules
**The Money-Only Colour Rule.** Green and red appear only on numbers that represent money or price movement, plus destructive text. A background, icon, button or illustration is never green or red.

**The Ink Is the Tint Rule.** There is no brand accent. The interactive colour is the ink itself, which is black by day and white by night. Selection is shown by inverting, not by tinting.

**The Alpha Greys Rule.** Secondary and tertiary text and the washes are alphas of the current ink, so they adapt to the ground they sit on. Never introduce a fixed grey hex.

## Typography

**Display Font:** SF Pro Display (system), with Inter as the cross-platform fallback.
**Body Font:** SF Pro Text (system), with Inter as the fallback.

**Character:** the platform's own typeface, set tight and heavy for figures and relaxed for prose. Personality comes from scale and weight contrast, not from a display face. All figures use tabular numerals so live prices don't jitter.

### Hierarchy
- **Display** (700, 46–56px, line-height 1.1, −0.035em): the balance on Home, the amount on Add money, the entry on the trade ticket (52px) and the market price (40px). Rupee paise are set smaller and fainter (28px, faint ink).
- **Headline** (700, 34px, 1.1, −0.022em): iOS large titles on top-level tabs, plus onboarding headlines (30–40px, −0.035em).
- **Title** (700, 22px, 1.15, −0.018em): section titles ("Your trades", "Watchlist"), sheet headings (28px) and the ticket question (24px).
- **Body** (400, 17px, 1.3, −0.01em): list rows, buttons (600) and navigation titles (600).
- **Callout** (400, 15px, 1.4): row subtitles, explanations and stage copy.
- **Label** (500, 13px, +0.04em, uppercase): group headers above inset lists. This is the only uppercase in the system, matching the iOS grouped-table header.
- **Caption** (400, 12px, 1.45): legal lines and disclosures, centred and in faint ink. 11px is the floor, used only for tab bar labels.

### Named Rules
**The Figures Lead Rule.** On any screen involving money, the largest type is a rupee figure. Headlines never outweigh the amount.

**The Tabular Always Rule.** Every price, amount, percentage and P&L uses tabular numerals.

## Layout

The layout is a single 393pt column in an iPhone 15 Pro frame. The safe area is 54pt at the top for the status bar and Dynamic Island, and 34pt at the bottom for the home indicator. On phones it runs full screen and uses `env(safe-area-inset-*)`.

- Content gutters are 16pt for grouped lists and cards, and 20pt for heroes and titles.
- Sections are separated by 28pt. Items inside a group sit 8–12pt apart.
- Top-level tabs open with a 34pt large title that hands over to a 44pt inline bar after about 38pt of scroll.
- Pushed detail screens slide in from the right, hide the tab bar and pin a frosted footer holding the Up and Down buttons.
- Sheets rise to fit their content up to the safe top. The trade and Ask sheets open full height.
- The 50pt tab bar holds five sections: Home, Markets, Portfolio, Discover and Account.
- On desktop the device frame is scaled to fit the viewport height and sits beside a short explanation column.

## Elevation & Depth

Depth comes from tonal layering, not shadows. White cards sit on the grouped grey and need no shadow. Shadows are reserved for things that float above the page: sheets, the toast, the segmented thumb, the slider knob and the switch thumb. Bars use system material: 82% paper with an 18px blur, 180% saturation and a 0.5px hairline.

### Shadow Vocabulary
- **Float** (`0 12px 32px -8px rgba(0,0,0,.18), 0 2px 6px rgba(0,0,0,.06)`): toasts.
- **Sheet lift** (`0 -10px 40px rgba(0,0,0,.14)`): the bottom sheet's upper edge.
- **Thumb** (`0 3px 8px rgba(0,0,0,.12), 0 0 0 .5px rgba(0,0,0,.04)`): the selected segment, switch thumb and slider knob.

### Named Rules
**The Flat Paper Rule.** Nothing that stays put on the page casts a shadow. If it doesn't float, separate it by tone or a hairline.

## Shapes

The corners follow Apple's continuous-curve feel, rising with the size of the object:
- 7–9pt for segments and steppers
- 11pt for the search field
- 14pt for lists and full-width buttons
- 18pt for content cards and the direction choice
- 22pt for hero cards and sheet tops
- fully round pills for chips, small buttons, the slider and toasts

Circles are used for identity and quick actions: 42–52pt market discs, the 56pt quick-action buttons, avatars and the confirmation check mark. Cards are never nested and never have a one-sided border.

## Components

### Buttons
- **Character:** solid, full width, and impossible to mistake for anything else.
- **Shape:** 14pt corners, 52pt tall (54pt in the detail footer), 17pt semibold.
- **Primary:** an ink fill with paper text. There is one per screen region.
- **Outline:** a 1.5pt inset ink ring on the ground. Used for the secondary direction (Down) beside a primary Up.
- **Soft:** a strong wash fill with ink text, for Share, Done and secondary actions.
- **Pill:** 34pt tall and fully round, for inline actions inside cards.
- **Press:** scales to 0.98 at 85% opacity. Disabled is 35% opacity with no pointer events.

### Quick actions
Four 56pt circles with labels underneath: Add money, Withdraw, Trade and Invite. The first is filled with ink and the rest are paper with a hairline. They press down to 0.92 scale.

### Chips
- **Style:** 34pt pills. Unselected is paper with a hairline. Selected inverts to ink.
- **Use:** amount presets (₹500, ₹1,000, ₹2,500, ₹5,000, Max), market filters and alert markets.

### Lists
Grouped inset lists on paper, with 14pt corners and rows at least 52pt tall (66pt for market rows). Separators are inset to the text. Each row has a leading 30pt ink icon tile (or a soft tile for secondary items), a title and subtitle, a trailing value in secondary ink, and a faint chevron. Rows dim to a wash when pressed.

### Inputs
- **Amount entry:** a large borderless rupee figure (52–56pt bold) that you type into directly. The ₹ sign is in faint ink and the caret is ink. It reformats to the Indian number system as you type.
- **Search:** an 11pt-rounded strong-wash field with a leading magnifier and a 17pt placeholder.
- **Price field:** a 34pt wash capsule with the value right-aligned.
- **Switch:** 51×31 iOS geometry. On is filled with ink, and in dark mode the white track gets a black thumb.

### Navigation
- The tab bar has five items with 25pt icons above 10.5pt labels. The selected tab goes to full ink at a heavier stroke, with filled glyphs for Home and Account. The rest are faint ink.
- Navigation bars have a 44pt back button with a chevron and the previous title. Trailing icon buttons are 44pt round targets. A swipe from the left edge goes back.

### Long/Short Choice (signature)
Two 64pt tiles side by side, each with an arrow, the direction word in 19pt semibold and a 12pt line saying how it pays ("Profit if it rises"). Long sits first and Short second everywhere. The selected tile fills green (Long) or red (Short); Long/Short buttons elsewhere are always filled in those colours.

### Slide to Confirm (signature)
A 62pt pill, green for Long and red for Short, with a 52pt white knob carrying a right arrow; a striped light trail and sparks follow the knob while dragging, and the legal line sits above it so the slider is the bottom-most element. The label ("Slide to open Long") breathes between full and 55% opacity. Releasing early springs the knob back. A full slide swaps the knob for a spinner and commits. Enter on the focused knob works as the keyboard equivalent.

### Receipt Summary (signature)
A borderless two-column list under the ticket, with labels in secondary ink and right-aligned tabular values. **Worst case** comes first, in loss red, followed by the liquidation price (always shown), the stop loss price, the gain on a 1% move (in gain green) and the fee.

### Sheets
Paper-grouped surfaces with 22pt top corners, a 36×5 grabber and a sticky head: a 30pt round close button and a centred 17pt title. A sticky foot holds the commit action. Drag down to dismiss, or tap the backdrop. Success states use an 84pt ink disc with a check mark that draws itself in.

## Do's and Don'ts

### Do:
- **Do** show the worst case in rupees, in loss red, above the commit control on every money action.
- **Do** make a rupee figure the largest element on any money screen, in tabular numerals.
- **Do** use the ink for every interactive element, and show selection by inverting ink and paper.
- **Do** use iOS structure: a tab bar for sections, a push for market detail, sheets for tasks, and inset grouped lists for settings.
- **Do** keep tap targets at least 44pt and commit controls at least 52pt.
- **Do** keep every icon in the authored line set at a 1.7 stroke with round caps.
- **Do** design both appearances. Dark mode is true black with charcoal cards and white ink.

### Don't:
- **Don't** use green or red anywhere except on money figures and destructive text.
- **Don't** introduce a brand accent colour, gradient or tinted surface. The brief is clean black and white.
- **Don't** put a shadow on anything that doesn't float.
- **Don't** use emoji or Unicode glyphs as icons. Market discs show a ticker monogram, not a pictogram.
- **Don't** nest cards or add a coloured bar down one side of a card.
- **Don't** clutter: one primary action per region, and at most three items in a home section before "See all".
