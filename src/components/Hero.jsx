import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import './Hero.css';
import { useLang } from '../useLang';
import { Wordmark } from './BrandMark';
import { MailIcon } from './Icons';
import { useContactPanel } from '../useContactPanel';
import { scrollPageTo, pageOffsetOf, pauseScrolling, resumeScrolling } from '../smoothScroll';

const HERO_VIDEO_SRC = '/hero/v3%20hero%20intro.mp4';
// The part of the clip between its fade up from black and its fade back
// down, measured from its frames: brightness levels off at 0.7s and
// starts dropping after 26.3s. Re-measure if the clip changes.
const HERO_START_S = 0.7;
const HERO_END_S = 26.35;
// The clip's frame at HERO_START_S (frame 16, 0.667s - the one a browser
// shows at 0.7s) as a 23 kB still. Re-extract it if the clip changes.
const HERO_POSTER_SRC = '/hero/hero-poster.webp';

const Hero = () => {
  const [activeSection, setActiveSection] = useState('home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { t, lang, toggleLang } = useLang();
  const { open: openContact } = useContactPanel();
  const navRef = useRef(null);
  const videoRef = useRef(null);

  // The entrance is CSS (Hero.css, THE ENTRANCE) and runs from the first
  // paint of the prerendered page. React then builds the hero afresh,
  // which would start those animations again from zero - so before the
  // browser paints the new elements, their animations are given the start
  // time the old ones had (main.jsx noted it), on the browser's own
  // animation clock. They then stand exactly where the old ones were.
  //
  // Not by working out "how long has it been running" and offsetting the
  // delay: that was tried, and it is measured at the wrong moment - the new
  // elements only start animating when they are first painted, which on a
  // phone came 100-200ms later, so the picture visibly stepped back.
  //
  // Only the first time: a later visit to the page within the app plays
  // the entrance from the start.
  const sectionRef = useRef(null);
  // Read while rendering, before React removes the old hero - removing it
  // cancels its animations and their start time goes with them. If the
  // browser has still not recorded a start time, the first paint stands
  // in: CSS animations on a page start on its first frame.
  const [introStart] = useState(() => {
    const anim = window.__heroIntroAnim;
    if (!anim) return null;
    if (typeof anim.startTime === 'number') return anim.startTime;
    const fp = typeof performance.getEntriesByName === 'function'
      ? performance.getEntriesByName('first-paint')[0]
      : null;
    return fp ? fp.startTime : null;
  });
  useLayoutEffect(() => {
    const start = introStart;
    if (typeof start !== 'number') return undefined;
    const els = [navRef.current, sectionRef.current]
      .filter(Boolean)
      .flatMap((el) => [el, ...el.querySelectorAll('.hero-bg, .hero-claim, .hero-lede, .hero-actions')]);
    els.forEach((el) => {
      if (!el.getAnimations) return;
      el.getAnimations().forEach((a) => {
        // Only the entrance's own animations, not anything else running
        // on these elements (the menu, hover states).
        if (a.animationName && /^hero/.test(a.animationName)) a.startTime = start;
      });
    });
    // Cleared on a timer rather than straight away: StrictMode runs this
    // twice in development, and the second run has to see it too.
    const clear = setTimeout(() => { window.__heroIntroAnim = undefined; }, 0);
    return () => clearTimeout(clear);
  }, [introStart]);

  // The still lies under the clip (see the markup), so the clip never has
  // to be waited for: it is started straight away and shown once it has a
  // frame of its own.
  const [hasFrame, setHasFrame] = useState(false);
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return undefined;
    // Only once it stands at HERO_START_S: the clip's opening frames are
    // its fade up from black, so a frame from before that point is exactly
    // the black this is here to avoid.
    const events = ['playing', 'loadeddata', 'seeked', 'timeupdate'];
    const shown = () => {
      if (v.readyState >= 2 && v.currentTime >= HERO_START_S - 0.05) {
        setHasFrame(true);
        events.forEach((e) => v.removeEventListener(e, shown));
      }
    };
    events.forEach((e) => v.addEventListener(e, shown));
    return () => events.forEach((e) => v.removeEventListener(e, shown));
  }, []);
  // The clip fades up from black at the start and back down at the end,
  // so the page would arrive on a black screen and go black again every
  // loop. It plays only the part between: parked at HERO_START_S - which
  // is also the frame the entrance opens onto - and sent back there on
  // reaching HERO_END_S.
  //
  // Checked per frame where the browser can say when a frame is shown;
  // timeupdate only fires about four times a second, which would let a
  // quarter-second of the fade-out through before the jump.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let frameId = null;
    const toStart = () => { if (v.currentTime < HERO_START_S) v.currentTime = HERO_START_S; };
    const check = () => {
      if (v.currentTime >= HERO_END_S) {
        v.currentTime = HERO_START_S;
        v.play().catch(() => {});
      }
    };
    const perFrame = typeof v.requestVideoFrameCallback === 'function';
    const onFrame = () => { check(); frameId = v.requestVideoFrameCallback(onFrame); };
    if (v.readyState >= 1) toStart();
    v.addEventListener('loadedmetadata', toStart);
    v.addEventListener('ended', check);
    if (perFrame) frameId = v.requestVideoFrameCallback(onFrame);
    else v.addEventListener('timeupdate', check);
    return () => {
      v.removeEventListener('loadedmetadata', toStart);
      v.removeEventListener('ended', check);
      v.removeEventListener('timeupdate', check);
      if (perFrame && frameId !== null) v.cancelVideoFrameCallback(frameId);
    };
  }, []);

  // Plays from the start, under the still, and only while the hero is on
  // screen. Scrolled away it kept decoding out of sight, taking the
  // machine's time from the clips further down the page that someone is
  // actually watching.
  //
  // Measured by scroll, not by an IntersectionObserver: the hero is
  // sticky, the page slides up over it, and a pinned element never leaves
  // the window - the observer reported it visible all the way down while
  // the page covered it completely.
  //
  // It stops once 60% of it is covered - the claim is gone by then, and
  // it has to be still before the first Problem clip starts (when that
  // card is a quarter of the way up the window). Two clips decoding at
  // once halve the page's frame rate; see Problem.jsx.
  //
  // And not before the page has loaded. The clip is 8 MB and the still
  // under it is the same picture, so nothing is lost by waiting - but
  // started at once, it took the bandwidth the script, styles and fonts
  // needed: on a slow phone connection the page fetched about 900 kB in
  // its first five seconds, most of it video, and everything that draws
  // the page waited behind it. The markup says preload="none" for the
  // same reason; the first play() is what starts the download.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return undefined;
    const hero = v.closest('.hero');
    let frame = 0;
    let started = false;
    const sync = () => {
      frame = 0;
      if (!started) return;
      const covered = hero && window.scrollY > hero.offsetHeight * 0.6;
      if (covered) { if (!v.paused) v.pause(); }
      else if (v.paused) v.play().catch(() => {});
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const start = () => { started = true; v.preload = 'auto'; sync(); };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('load', start);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    const checkSections = () => {
      const container = document.querySelector('.aurora-container');
      if (!container) return;
      const sections = container.querySelectorAll('section[id]');
      const handleScroll = () => {
        const scrollTop = window.scrollY;
        const windowHeight = window.innerHeight;
        setScrolled(scrollTop > 60);
        let current = 'home';
        sections.forEach((section) => {
          const sectionTop = pageOffsetOf(section) - windowHeight * 0.4;
          if (scrollTop >= sectionTop) {
            current = section.getAttribute('id');
          }
        });
        setActiveSection(current);
      };
      window.addEventListener('scroll', handleScroll, { passive: true });
      handleScroll();
      return () => window.removeEventListener('scroll', handleScroll);
    };
    const timeout = setTimeout(checkSections, 100);
    return () => clearTimeout(timeout);
  }, []);

  // Two things outside this component have to know the menu is open: the
  // sticky call to action and the blur band, both rendered by
  // AuroraBackground. A class on the body is the smallest way to say so
  // across that gap.
  //
  // The menu covers the window, so the page behind it is frozen for the
  // same reasons the contact panel freezes it: a covered page that still
  // scrolls has moved by the time the cover comes off, and on a phone
  // every swipe aimed at the menu lands on the page instead. Same lock,
  // same scrollbar compensation, same stop to the smooth-scroll loop -
  // which keeps a position of its own and would go on taking wheel
  // events whatever the overflow says.
  useEffect(function() {
    var body = document.body;
    body.classList.toggle('menu-open', menuOpen);
    if (menuOpen) {
      var bar = window.innerWidth - document.documentElement.clientWidth;
      body.style.setProperty('--lock-pad', bar + 'px');
      body.classList.add('scroll-locked');
      pauseScrolling();
    } else {
      body.classList.remove('scroll-locked');
      resumeScrolling();
    }
    return function() {
      body.classList.remove('menu-open');
      body.classList.remove('scroll-locked');
      resumeScrolling();
    };
  }, [menuOpen]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (menuOpen && navRef.current && !navRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [menuOpen]);

  const handleClick = (e, targetId) => {
    e.preventDefault();

    // The lock comes off in an effect, and effects run after this handler
    // has returned - so a jump started here was handed to a page whose
    // overflow was still hidden and to a smooth-scroll loop that was
    // still stopped, and nothing moved at all. Releasing it by hand is
    // what lets the jump and the closing menu happen in the same tick.
    if (menuOpen) {
      document.body.classList.remove('scroll-locked');
      resumeScrolling();
      setMenuOpen(false);
    }

    if (targetId === 'home') {
      scrollPageTo(0);
      return;
    }

    var element = document.getElementById(targetId);
    if (!element) return;

    // Measured off the pill rather than guessed. A fixed 60px offset left
    // the top of the section under the navigation on a wide screen, where
    // the pill's bottom edge is at 82, and left a gap on a phone, where it
    // is at 54.
    var pill = document.querySelector('.nav-pill');
    var alku = pill ? pill.getBoundingClientRect().bottom + 16 : 60;
    scrollPageTo(pageOffsetOf(element) - alku);
  };

  return (
    <>
      {/* Floating pill. The bar itself is a transparent full-width strip;
          the visible chrome is the pill inside it, so the navigation reads
          as an object sitting on the page rather than a band across it. */}
      <nav className={'navbar' + (scrolled ? ' scrolled' : '') + (menuOpen ? ' menu-open' : '')} ref={navRef}>
        <div className="nav-pill">
          <a href="#" className="nav-logo" onClick={function(e) { handleClick(e, 'home'); }}>
            <Wordmark className="nav-logo-mark" />
          </a>

          <div className={'nav-links' + (menuOpen ? ' nav-open' : '')} data-lenis-prevent>
            <a href="#problem" className={`nav-link ${activeSection === 'problem' ? 'active' : ''}`} onClick={(e) => { handleClick(e, 'problem'); setMenuOpen(false); }}>
              {t.nav_problem}
            </a>
            <a href="#services" className={`nav-link ${activeSection === 'services' ? 'active' : ''}`} onClick={(e) => { handleClick(e, 'services'); setMenuOpen(false); }}>
              {t.nav_services}
            </a>
            <a href="#projects" className={`nav-link ${activeSection === 'projects' ? 'active' : ''}`} onClick={(e) => { handleClick(e, 'projects'); setMenuOpen(false); }}>
              {t.nav_projects}
            </a>
            <a href="#about" className={`nav-link ${activeSection === 'about' ? 'active' : ''}`} onClick={(e) => { handleClick(e, 'about'); setMenuOpen(false); }}>
              {t.nav_about}
            </a>
            {/* Not a link any more: there is no contact section to
                scroll to, the form lives in a panel. */}
            <button type="button" className="nav-link" onClick={() => { setMenuOpen(false); openContact(); }}>
              {t.nav_contact}
            </button>

            {/* Under the list rather than in the bar. The bar has room for
                the mark and the menu control and nothing else, and these
                two are not navigation - one is a setting and one is the
                offer. They belong at the end of the list, after what the
                site contains. */}
            <div className="nav-menu-tools">
              {/* Names the language it switches to, not the one being
                  read. A control says what it does. */}
              <button
                type="button"
                className="nav-lang"
                onClick={toggleLang}
                aria-label={lang === 'en' ? 'Vaihda suomeksi' : 'Switch to English'}
              >
                <span className="nav-lang-label">{lang === 'en' ? 'FI' : 'EN'}</span>
              </button>

              {/* The same control as the one at the foot of the page:
                  same fill, same cut, same icon. */}
              <button
                type="button"
                className="btn-primary nav-mail"
                onClick={() => { setMenuOpen(false); openContact(); }}
                aria-label={t.cp_tag}
                title={t.cp_tag}
              >
                <MailIcon className="nav-mail-icon" />
              </button>
            </div>
          </div>

          <div className="nav-end">
            <button type="button" className="btn-primary nav-cta" onClick={openContact}>
              {t.hero_cta_primary}
            </button>
            <button className="hamburger" onClick={function() { setMenuOpen(!menuOpen); }} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>
              <span className={'hamburger-line' + (menuOpen ? ' open' : '')}></span>
              <span className={'hamburger-line' + (menuOpen ? ' open' : '')}></span>
              <span className={'hamburger-line' + (menuOpen ? ' open' : '')}></span>
            </button>
          </div>
        </div>
      </nav>

      <section id="home" className="hero" ref={sectionRef}>
        {/* Decorative backdrop. */}
        <div className="hero-bg" aria-hidden="true">
          {/* Started from the entrance effect rather than by autoPlay, so
              a blocked play() is caught. The poster is the clip's own
              first frame (HERO_POSTER_SRC), shown until the clip has a
              frame of its own - which is what lets the entrance open
              without waiting for video to download. */}
          {/* The still under the clip, as an image of its own rather than
              the video's poster. React builds the hero afresh over the
              prerendered page, and a new video element showed black for a
              moment before its poster came back - measured on a phone, a
              black flash between the prerendered picture and the entrance.
              A cached image paints the instant it is inserted. */}
          <img className="hero-still" src={HERO_POSTER_SRC} alt="" decoding="sync" fetchPriority="high" />
          {/* Invisible until it has a frame of its own to show, so before
              then the still underneath is what is seen - and the still is
              that same frame, so the hand-over does not show. */}
          <video
            ref={videoRef}
            className={hasFrame ? 'has-frame' : ''}
            src={HERO_VIDEO_SRC}
            muted
            playsInline
            preload="none"
          />
          <div className="hero-scrim"></div>
        </div>

        <div className="hero-center">
          {/* The claim is the page's actual message, so it is the h1. The
              name identifies in the navigation wordmark, the page title
              and the structured data rather than competing here. */}
          <h1 className="hero-claim">
            <span className="hero-claim-line">{t.hero_claim1}</span>
            <span className="hero-claim-line">{t.hero_claim2}</span>
          </h1>

          <div className="hero-actions">
            <button type="button" className="btn-primary" onClick={openContact}>
              {t.hero_cta_primary}
              <span className="btn-arrow">→</span>
            </button>
            <a href="#projects" className="btn-secondary" onClick={(e) => handleClick(e, 'projects')}>
              {t.hero_cta_secondary}
            </a>
          </div>

        </div>
      </section>
    </>
  );
};

export default Hero;