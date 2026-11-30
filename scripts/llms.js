/**
 * Builds /llms.txt - a short, plain-language map of the site for language
 * models, in the format proposed at llmstxt.org: an H1, a blockquote
 * summary, free prose, then H2 sections of links.
 *
 * Worth being straight about what this is: the convention is a proposal,
 * and no major AI company has publicly committed to reading it. It is
 * cheap, it is checked by the agentic-browsing audits, and it costs
 * nothing if it turns out nobody reads it. That is the whole case for it -
 * not that it is known to work.
 *
 * The services are read from src/lang/en.js for the same reason
 * scripts/schema.js reads them: two hand-maintained copies of the same six
 * sentences drift, and the one nobody looks at drifts first.
 */
import en from '../src/lang/en.js';
import fi from '../src/lang/fi.js';

const KOTISIVU = 'https://baumgertner.fi';

function palvelurivit(teksti) {
  const rivit = [];
  for (let i = 1; i <= 6; i++) {
    const nimi = teksti['services_' + i + '_title'];
    const kuvaus = teksti['services_' + i + '_body'];
    if (nimi) rivit.push('- **' + nimi + '** — ' + kuvaus);
  }
  return rivit.join('\n');
}

// The About section's questions and answers, from the same language file
// the page renders them from - an assistant quoting this quotes the page.
function ukkRivit(teksti) {
  const rivit = [];
  for (let i = 1; i <= 12; i++) {
    const q = teksti['about_q' + i];
    const a = teksti['about_a' + i];
    if (q && a) rivit.push('**' + q + '**\n' + a);
  }
  return rivit.join('\n\n');
}

export function rakennaLlmsTxt() {
  return `# Baumgertner

> Anthony Baumgertner (Baumgertner) designs and builds custom websites -
> in Finnish, räätälöidyt verkkosivut - for businesses across Finland, from
> Turku. Brand, interface, code, search visibility and hosting, end to end,
> by one person.

The site exists in two languages, English at /en and Finnish at /fi, with
identical content. It is a personal portfolio, not a registered company;
work is agreed case by case and no pricing is published.

## In short

- **Who:** Anthony Baumgertner, also known as Baumgertner - a web designer
  and developer in Turku, Finland, studying software engineering and
  project management at Turku University of Applied Sciences.
- **What:** custom websites built from scratch with no template, plus the
  brand, the search and AI visibility, and the hosting and launch around
  them.
- **Where:** based in Turku, working with businesses anywhere in Finland,
  in Finnish or English.
- **How to reach:** the contact form on [${KOTISIVU}/fi](${KOTISIVU}/fi) or
  [${KOTISIVU}/en](${KOTISIVU}/en).

## Lyhyesti suomeksi

Anthony Baumgertner tekee räätälöityjä verkkosivuja yrityksille Turusta
käsin koko Suomeen. Verkkosivut yritykselle, kotisivut yritykselle tai
nykyisen sivuston uudistus: suunnittelu, koodi, brändi, haku- ja
tekoälynäkyvyys sekä palvelin ja julkaisu samalta tekijältä, ilman
mallipohjaa.

## What is offered

${palvelurivit(en)}

Every one of these is done by one person rather than handed between a
designer, a developer and an agency account manager.

## Sivut ja palvelut suomeksi

${palvelurivit(fi)}

## FAQ

${ukkRivit(en)}

## Usein kysytyt kysymykset

${ukkRivit(fi)}

## Pages

- [Home, English](${KOTISIVU}/en): the full site — the case against template
  builders, the six services above, selected work, and a contact form.
- [Etusivu, suomeksi](${KOTISIVU}/fi): the same page in Finnish.

## Legal

- [Privacy Policy](${KOTISIVU}/en/privacy): what the site collects and why.
  It collects a contact form submission, cookieless first-party page counts
  and Cloudflare Web Analytics. It sets no cookies for ordinary visitors and
  has no cookie banner.
- [Tietosuojaseloste](${KOTISIVU}/fi/privacy): the Finnish version.
- [Terms of Use](${KOTISIVU}/en/terms): acceptable use, ownership, liability.
- [Käyttöehdot](${KOTISIVU}/fi/terms): the Finnish version.

## Contact

The contact form on either home page is the way in. It asks which services
are relevant, what stage the project is at, how large it is, and then takes
a message. Messages are deleted automatically after six months.

## Optional

- [Sitemap](${KOTISIVU}/sitemap.xml): every indexable address.
- [robots.txt](${KOTISIVU}/robots.txt): crawl rules. All crawlers are
  welcome apart from the admin panel, which is behind a login.
`;
}
