# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

The landing page (`bl/index.html`, waitlists) and the trading terminal (`bl/wapp01`) follow web conventions. The beginner mobile app (`bl/mapp00`) follows iOS conventions: tab bar, navigation stack, sheets, system controls and SF type. All of them are currently HTML prototypes.

## Users

The primary users are Indian retail traders, many of them first-timers. They want exposure to US stocks, crypto, gold and global indices in rupees, paid in by UPI, without dollars, a foreign broker or a crypto wallet. They typically come from Groww- or Zerodha-style investing apps, or have tried crypto, and are wary of losing money they don't understand.

Experienced derivatives and perpetuals traders are served by the Pro view, which adds limit orders and denser data, and by the desktop terminal. The mobile app is the gateway for newcomers.

## Product Purpose

BharatLiquid lets an Indian user trade global markets 24/7 in rupees through INR-settled perpetual contracts. Money comes in from the user's own KYC-verified bank account by UPI or net banking and goes back to the same account.

Success means a newcomer understands what they are doing before risking money. They can browse every market straight after sign-up, verify once only when they open a first position, always see their worst case and liquidation price in rupees, and graduate to the Pro features at their own pace.

## Positioning

- **Rupees end to end:** deposits, margin, P&L, fees, funding and tax are all in INR, with no dollar conversion visible to the user.
- **Global markets in one account:** crypto, US stocks, indices, gold and silver, and pre-IPO names on the landing page.
- **Priced from Hyperliquid's order books.** Bharat Liquid Private Limited is the user's counterparty and may hedge with company-owned USDC on Hyperliquid. That hedge is separate: user deposits don't fund it, and users have no claim on it.
- **Safety by default:** a stop loss is on for every trade, the worst case is shown in rupees before confirming, and the liquidation price is always visible.

## Operating Context

- Funding is UPI first, with IMPS/NEFT as the alternative. Withdrawals go only to the verified bank account.
- KYC uses PAN plus Aadhaar via DigiLocker, and the bank is linked by a ₹1 UPI check. All money is real. Sign-up asks only for experience, interests, mobile and email; KYC and bank details are asked the first time the user opens a position or moves money. Deposits go by UPI (QR code or UPI ID) or bank transfer, confirmed with the UTR/reference number.
- Indian tax applies: 1% TDS, and filing-ready exports for the user's CA.
- US market hours fall in the Indian evening, roughly 7 PM to 1:30 AM IST. The contracts trade 24/7, and an overnight brief covers what moved while the user slept.
- Notifications go by push, WhatsApp and Telegram.

## Capabilities and Constraints

- The core trade is Long or Short. The user sets an amount, leverage (1× to 20× on every market, chips or typed), an optional take profit and a stop loss (on by default), and sees the liquidation price before confirming. Pro adds limit orders.
- Hourly funding applies to positions and must be explained in plain words.
- The web app (wapp01) also covers:
  - Portfolio with trade and funding history, an auto-tagged trade journal and a tax engine.
  - Automate: conditional rules with a shadow mode, alerts, playbooks, baskets and GTT orders.
  - AI copilot: thesis-to-trade, news digest, historical analogues and plain-words order entry.
  - Radar: funding and carry, event calendar with prediction-market odds, market pressure.
  - Smart money: ranked wallets with copy and counter trading.
  - Sharing: P&L cards, ₹100 two-way referral credit, and Liquid Run play-money leagues.
  - Money flow and compliance pages.
- Many advanced features are planned to be forked from Reflex rather than designed from scratch, per the Feature Guide in wapp01.
- Terminology: "Long/Short" (each with a plain line: "Profit if it rises/falls"), "leverage", "liquidation price", "take profit", "stop loss", "Market/Limit" order types. Long always comes first and is green; Short is second and red. There is no practice mode; demo inputs accept anything.
- Undecided: the production stack for the native app, real data providers (Hydromancer is planned for wallet data), and a launch date.

## Brand Commitments

- The name is **BharatLiquid**, with the operating entity Bharat Liquid Private Limited. The logo is in `bl/assets/bl-logo.svg`, and monochrome variants are in `bl/mapp00/assets/`.
- The voice uses plain words and is rupees-first, honest about risk and calm. "Scenarios, not tips." Never hype returns.
- Required disclosures:
  - Perpetuals are INR-settled contracts with Bharat Liquid Private Limited, not ownership of the underlying.
  - Equity-linked markets provide exposure, not share ownership.
  - Trading with leverage can lose the full amount.
  - The product is not investment advice.
- The user made one visual constraint binding for the mobile app: clean black and white, iOS design language, uncluttered.

## Evidence on Hand

- Working prototypes on simulated data:
  - Landing page: `bl/index.html`
  - Waitlists: `bl/waitlist01`, `bl/wl02`, `bl/wl03`
  - Web platform: `bl/wapp00` and `bl/wapp01`, including the December 2026 Feature Guide
  - iOS beginner app: `bl/mapp00`
  - Liquid Run game: `bl/Liquidrun`
- There are no real users, testimonials, trading volumes, performance figures, partnerships, regulatory licences or press. Future work must not invent them. Trader names, P&L, odds and prices in the prototypes are simulated and must stay labelled as simulated.

## Product Principles

1. Show the worst case in rupees before every commitment.
2. Look before you commit: browsing needs no KYC; verification arrives only at the first position or deposit.
3. Use plain words for beginners and offer pro depth on request. The same product works at two levels without two apps.
4. Money is traceable: every rupee is visible from deposit to fill to withdrawal.
5. Explain, don't advise: AI and social features inform the user's decision and never make it for them.

## Accessibility & Inclusion

No formal standard has been set yet. Known needs: first-time traders with low financial literacy, and Indian users who may prefer Hindi (support is described as answering in Hindi or English). The app must stay readable in both light and dark mode.
