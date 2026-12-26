# Dashboard

A personal dashboard for the phone and a kitchen tablet: **Today**, **2027** (goals by area, weekly habits, a wins wall, and karate belts earned with XP; areas and XP rules are in `src/lib/goals.ts`, the pictures in `src/components/GoalArt.tsx`), **Planner** (`/plan`: a week of plans with a quick-add box that reads plain words like “dentist tue 4pm” or “gym every mon 7am”, cards to tick, tap or drag, and your calendar, bills and reminders alongside; `/plan/year`: all of 2027 on one screen, with a countdown, the year’s one goal and its monthly checkpoints, weekly goal work and every plan as a timeline or grid; `src/lib/plans.ts`, `src/lib/quickadd.ts`), **FDE path** (a four-stage learning path, one stage a quarter, in `src/lib/fde.ts`; finishing a stage ticks its 2027 goal), **Places** (things to do in London and places to see in the world, with starter ideas in `src/lib/places.ts`), **Wardrobe** (`/wardrobe`: your clothes with photos, three outfit ideas a day for the weather and occasion, wear counts, and items to wear more; `src/lib/wardrobe.ts`. `/wardrobe?item=<id>` opens one item, for an NFC tag on its hanger), **Money** (monthly bills checklist, budget, and **Loans**: each loan's balance on its way down, the 2027 goal tied to it, and what paying extra each month would do; the maths is in `src/lib/loans.ts`), **Calendar** (Google, iCloud and HomeHub), **Health** (the diet tracker, training timer and weight chart; finished rounds such as the Winter Arc are kept read-only at `/health/<round>`), **To-dos** (with tags such as Work or Personal, and projects inside a tag), and a **kitchen board** at `/board`.

- React, Vite and TypeScript, deployed on Vercel.
- Data lives in Upstash Redis (keys start with `pd:`), so the phone and the board stay in sync.
- One password, set in Vercel. Nothing private (password, calendar links, bills) is stored in this repository, which is public.

## Vercel settings

| Variable | What it is |
|---|---|
| `DASHBOARD_PASSWORD` | The sign-in password. Changing it signs every device out. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Set automatically when an Upstash Redis database is connected under **Storage**. It can be the same database as HomeHub. |
| `HOMEHUB_DISPLAY_KEY` | The `k=` value from HomeHub's kitchen-screen link. Brings in family events and bills (read-only). |
| `HOMEHUB_URL` | Optional, defaults to `https://homehub-five-azure.vercel.app`. |

Calendar links (Google "secret address in iCal format", iCloud public calendar links), TfL lines and stops, and the weather location are set in the app under **Settings**.

## Claude connector

`/api/mcp/<key>` is a small MCP server, so Claude can add, edit, tag and tick off to-dos, log spending and weigh-ins, read and update the 2027 goals (log wins, tick goals and habits, add goals), add or tick off places, add clothes to the wardrobe (for example from photos) and log what was worn, and log loan balances (for example from a screenshot of the lender's page), when asked in a chat. Copy the link from **Settings → Claude** and add it in Claude as a custom connector with no authentication. The key comes from `DASHBOARD_PASSWORD`, so changing the password changes the link. Tools are in `server/connector.ts`.

<<<<<<< HEAD
## iPhone shortcuts

Settings → **iPhone shortcuts** has two links for Shortcuts automations, sharing one key (from `DASHBOARD_PASSWORD`, different from the connector's).

**Reminders:** `/api/reminders/<key>` takes the open reminders, one per line (`Title || Due date || List`) as JSON `{ text }`, or `{ reminders: [...] }`. Each sync replaces the set; dated ones show on the Calendar and Today (overdue ones on today), the rest in a Reminders card on the Calendar page. iCloud keeps Reminders out of CalDAV, which is why the phone sends them. Code: `server/reminders.ts`.

**Card payments:** `/api/wallet/<key>` takes card payments from an iPhone Shortcuts automation (Wallet → Transaction → Get Contents of URL, POST JSON `{ merchant, amount, card }`, or `{ text }` with a bank notification). A payment to a name listed in a bill's **Paid to** ticks that bill for the month; anything else is logged in the budget, in a category guessed from the shop's name. It answers with one line to show as a notification. Code: `server/wallet.ts`.
=======
## Wallet shortcut

`/api/wallet/<key>` takes card payments from an iPhone Shortcuts automation (Wallet → Transaction → Get Contents of URL, POST JSON `{ merchant, amount, card }`, or `{ text }` with a bank notification). A payment to a name listed in a bill's **Paid to** ticks that bill for the month; anything else is logged in the budget, in a category guessed from the shop's name. It answers with one line to show as a notification. The link is in **Settings → Wallet shortcut**; its key comes from `DASHBOARD_PASSWORD` too, but differs from the connector's. Code: `server/wallet.ts`.
>>>>>>> origin/claude/diet-tracker-website-g5ldM

Bills in the **Credit cards** group (or any bill marked as paying off a card) are left out of the budget: what was bought with the card is counted when it is bought.

## Run locally

```bash
npm install
npm run dev    # http://localhost:5173, password "dev", data kept in memory
npm test
```

Diet rounds (dates, length, daily phrases) are in `src/lib/diet.ts`: change `CURRENT` to start a new one and add the old one to `ARCHIVED`. The Scriptable widgets are in `widget/` and have the round's start date written in them. The spring 2026 challenge is kept at `/spring-2026/`.
