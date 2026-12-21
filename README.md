# Retirement Radar

One page that lists every deprecation and retirement Microsoft announces for **Dynamics 365** and **Power Platform**, with dates, on a timeline. Visitors pick the products they work with (saved in their browser) and see what is retiring next.

Live site: https://retirementradar.dev/

## How it works

- `scripts/sources.json` lists the Microsoft Learn deprecation pages (20 pages: Power Platform, canvas apps, Power Pages, Sales, Customer Service, Field Service, Finance, Supply Chain, Business Central and more).
- `scripts/update.js` downloads each page, reads every item (title, date, summary, link) with `scripts/parse.js`, and writes `data.json` and `feed.xml` (RSS).
- A GitHub Action (`.github/workflows/update.yml`) runs this every day and commits the files only when something changed. GitHub Pages then serves the new data.
- The date shown is the latest removal or end date mentioned in the item. Titles and summaries are Microsoft's own text.
- If one page can't be read on a day, the site keeps the last good copy for that page.
- If Microsoft moves a date, the item keeps a history and shows a "Date moved" badge.

## What the site offers

- Timeline, filters and search, with display settings (theme, accent colour, text size, card transparency, 6 languages)
- A page per product and a page per item
- RSS feed (`feed.xml`), calendar subscriptions (`calendar.ics` and one per product) and CSV downloads (`all.csv`, one per product)
- An embeddable widget (`widget.html`, see the Embed page)

No server, no database, no cost: GitHub Actions and GitHub Pages are free for public repositories.

## Run it yourself

```
npm install
node scripts/update.js            # fetch Microsoft Learn and rebuild everything
node scripts/update.js --offline  # rebuild pages from the saved data.json
```

Then open `index.html` through any local web server (for example `npx serve`).

## Add a product

Add a line to `scripts/sources.json` with a `key`, `product`, `family` and the Microsoft Learn `url`. The next daily run picks it up.

---

Independent project, not affiliated with Microsoft. Made by the creator of [Dr. CRM](https://chromewebstore.google.com/detail/dr-crm/pcennkpbmdejodinaihpcekkjbkegjec), a free browser toolkit for Dynamics 365.

## Content and licences

- Code: [MIT](LICENSE), © 2026 Yogesh Anand.

- Item titles and summaries come from Microsoft Learn documentation, © Microsoft, used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The site splits, shortens, merges and dates them, and links every item to its source section.
- Microsoft, Dynamics 365 and Power Platform are trademarks of the Microsoft group of companies. This project is not affiliated with or endorsed by Microsoft.
- Fonts (Inter, Space Grotesk: SIL OFL 1.1) icons (Lucide: ISC) and footer emoji (Microsoft Fluent Emoji: MIT) are served from this repository; their licences are in `licenses/`.
- See the site's [Legal and privacy](https://retirementradar.dev/legal/) page.
