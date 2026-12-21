# PH Case Citation Copier

A Tampermonkey userscript that adds a **Copy citation** button to Philippine Supreme Court decisions. One click gives you a footnote-ready citation:

> Ruben Serrano v. National Labor Relations Commission et al., G.R. No. 117040, January 27, 2000 [Per J. Mendoza, En Banc]

## Supported sites

- [Lawphil](https://lawphil.net) (`lawphil.net/judjuris/...`)
- [Supreme Court E-Library](https://elibrary.judiciary.gov.ph) (`elibrary.judiciary.gov.ph/thebookshelf/showdocs...`)
- [Chan Robles Virtual Law Library](https://chanrobles.com) (`chanrobles.com/cralaw/...`)

## Citation format

```
Party v. Party, G.R. No. XXX, Month Day, Year [Per J. Ponente, Division]
```

The format follows the style the Supreme Court uses in its own decisions.

The button reads the decision's caption, docket number, date, division and ponente, then builds the citation as follows.

| Caption on the page | In the citation |
|---|---|
| One party | Full name: *Benito A. Somo* |
| Several parties on one side | First party + et al.: *Benito A. Somo et al.* |
| Spouses | *Spouses Ko* |
| Organizations and corporations | Full name, never shortened: *Confederation for Unity, Recognition and Advancement of Government Employees et al.* |
| Chief Justice / Senior Associate Justice | *Per C.J. Gesmundo*, *Per S.A.J. Leonen* |
| Per curiam decisions | *Per Curiam* |

It also handles A.M., A.C., B.M. and UDK numbers, old "L-" docket numbers, consolidated cases and the Special/Former divisions.

## Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) in your browser.
2. Open the script's raw link and click **Install** in Tampermonkey:
   `https://raw.githubusercontent.com/YOUR-USERNAME/ph-case-citation/main/ph-case-citation.user.js`
3. On Chrome, if the button does not appear, go to `chrome://extensions`, open Tampermonkey's **Details** and turn on **Allow User Scripts**. Then reload the page.

## How to use

1. Open a decision on any of the supported sites.
2. Click **Copy citation** at the bottom right of the page.
3. The citation is copied to your clipboard and also shown in a small box, where you can edit it and click the button again to copy your edited version.

The citation is copied as plain text, so it takes on your document's footnote style when pasted.

The box shows a note when something needs a second look, for example:

- the page is a separate or dissenting opinion (the citation is for the main decision)
- the cases are consolidated (only the first docket number is cited)
- the page shows two different dates
- the spouses are listed with different surnames
- the ponente or division could not be read

## Settings

Near the top of the script:

```js
surnamesOnly: false,   // true: "Somo v. People of the Philippines"
etAl: ' et al.',       // text added when a side has several parties
layout: (c) => `${c.parties}, ${c.docket}, ${c.date} [${c.per}, ${c.division}]`,
```

Change `layout` to rearrange the citation, for example to add a period before the bracket.

## Limitations

The script reads the text of each page, so its output is only as good as the page. Always check the citation before filing.

- Typos and scanning errors on the site carry over into the citation.
- Compound surnames without a middle initial may be split wrongly.
- Justices who share a surname appear as the page prints them, for example *J. Reyes* or *J. Lopez*.
- Acronyms after a name, such as (MERALCO), are left out.
- Some separate-opinion pages do not show a button. Open the main decision instead.

## Disclaimer

This project is not affiliated with the Supreme Court of the Philippines, the Lawphil Project or Chan Robles. It only reads pages you open in your own browser and sends nothing anywhere.
