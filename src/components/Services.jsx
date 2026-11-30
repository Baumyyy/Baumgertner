/*
 * Services v4.
 *
 * A bento of glass cards, one per service, each carrying a 3D render.
 * The diagram and the mock previews of v3 are gone: the renders say what
 * each service is at a glance, and the cards no longer have to be read
 * as little screenshots to make sense.
 *
 * Desktop is three columns. Websites is the tall card on the right and
 * Performance the tall one in the middle, carrying the one number the
 * section has; Branding and Search sit to their left, and Launch and
 * Project management share the bottom row half and half. Below 1100px it
 * becomes two columns and below 700px one.
 *
 * Where the words come from, and why it is split:
 *
 *   The six service names and lines come from src/lang because
 *   scripts/schema.js and scripts/llms.js build the structured data and
 *   the llms.txt out of those exact keys. Restating them here would let
 *   the page say one thing while the JSON-LD told Google another.
 *
 *   The Lighthouse line on the Performance card is illustration rather
 *   than an offer, so it lives in UI below and stays out of the shared
 *   language file and therefore out of the structured data.
 *
 * The renders: public/services/*.webp, made from the 2048px originals,
 * which were shot on black and have no alpha channel. Each was scaled
 * down, its near-black backdrop crushed to true black, and then given
 * transparency from its own brightness: alpha is the brightest channel,
 * colour is divided back out by it. Composited over black that returns
 * the original pixel exactly, and over the glass it leaves the object and
 * its glow with nothing around them.
 */
import './Services.css';
import { useLang } from '../useLang';
import { useScrollAnimation } from '../hooks/useScrollAnimation';

const UI = {
  en: { lh: 'Lighthouse', lhTarget: 'Target on every project' },
  fi: { lh: 'Lighthouse', lhTarget: 'Tavoite jokaisessa projektissa' },
};

/* The keys, in the order src/lang numbers the services - services_1 is
   web, services_6 is pm. The schema offer list follows the same order. */
const KEYS = ['web', 'brand', 'perf', 'seo', 'launch', 'pm'];

/* Decorative: the heading beside it already names the service. */
const Render = ({ k }) => (
  <img className="sv-render" src={`/services/${k}.webp`} alt="" loading="lazy" decoding="async" />
);

/* A plain card: render above, name and line below. The tall cards and
   the bottom row vary the arrangement through their own class. Declared
   out here, not inside Services: a component defined during a render is
   a new type on every pass, and React rebuilds it instead of updating. */
const Card = ({ k, it, className, stagger }) => (
  <li id={`sv-${k}`} className={`sv-card sv-${k} ${className} fade-in stagger-${stagger}`}>
    <div className="sv-art" aria-hidden="true"><Render k={k} /></div>
    <div className="sv-copy">
      <h3>{it.name}</h3>
      <p>{it.line}</p>
    </div>
  </li>
);

const Services = () => {
  const { t, lang } = useLang();
  const sectionRef = useScrollAnimation();
  const u = UI[lang] || UI.fi;

  const s = Object.fromEntries(KEYS.map((key, i) => [key, {
    name: t['services_' + (i + 1) + '_title'],
    line: t['services_' + (i + 1) + '_body'],
  }]));

  return (
    <section id="services" className="services sv" ref={sectionRef}>
      <div className="services-inner">
        <div className="section-tag fade-in stagger-1">
          <span className="tag-label">{t.services_tag}</span>
        </div>

        <h2 className="section-claim services-claim fade-in stagger-1">
          <span className="section-claim-line">{t.services_claim1}</span>
          <span className="section-claim-line stop">{t.services_claim2}</span>
        </h2>

        <p className="section-lede services-lede fade-in stagger-2">{t.services_lede}</p>

        <ul className="sv-grid">
          <Card k="brand" it={s.brand} className="is-small" stagger={1} />
          <Card k="seo" it={s.seo} className="is-small" stagger={2} />

          {/* The section's one number. The heading stays the service name,
              so the card still reads as Performance to a screen reader;
              the figure is what the eye lands on. */}
          <li id="sv-perf" className="sv-card sv-perf is-tall fade-in stagger-2">
            <div className="sv-art" aria-hidden="true"><Render k="perf" /></div>
            <div className="sv-copy">
              <h3>{s.perf.name}</h3>
              <p className="sv-figure">90<span>+</span></p>
              <p className="sv-meta">{u.lh} <i aria-hidden="true">|</i> {u.lhTarget}</p>
              <p>{s.perf.line}</p>
            </div>
          </li>

          <Card k="web" it={s.web} className="is-tall is-lead" stagger={3} />
          <Card k="launch" it={s.launch} className="is-row" stagger={3} />
          <Card k="pm" it={s.pm} className="is-row" stagger={4} />
        </ul>

        {/* The closing statement, centred under the grid as before. */}
        <div className="services-close fade-in stagger-2">
          <p className="services-proof">{t.services_proof}</p>
        </div>
      </div>
    </section>
  );
};

export default Services;
