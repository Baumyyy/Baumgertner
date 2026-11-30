import React, { useEffect, useRef, useState } from 'react';
import './Problem.css';
import { useLang } from '../useLang';
import { useScrollAnimation } from '../hooks/useScrollAnimation';
import { Wordmark } from './BrandMark';

/*
 * Problem v2: the three points as a stack of cards.
 *
 * On a wide screen each point is a full-width card with its clip behind
 * it, pinned a little below the last one. Scrolling slides the next card
 * up over the stack, and the card it covers shrinks back and darkens.
 *
 * Below 969px pinning cards cost more than they give, so each point is
 * simply its clip with the text under it. Only one of the two is ever
 * rendered, so no clip is downloaded twice.
 *
 * The clips: public/problem/*.mp4, cut from the 3D renders in
 * brand/3D components/ (gitignored), sound stripped and re-encoded for the web
 * (about 200 KB each). same.mp4 and slow.mp4 do not return to their
 * first frame, so their tails are cross-faded into their heads (0.75s and
 * 0.5s) - every clip loops without a visible jump.
 *
 * slow.mp4 also came out of the renderer stuttering: through its motion
 * every sixth frame or so repeated the last, and the frame after jumped
 * twice as far. Those repeats were dropped and the gaps filled with
 * motion-interpolated frames (ffmpeg minterpolate); every other frame is
 * the render's own. Check any new render for the same thing - frame-to-
 * frame difference that dips near zero and then spikes.
 *
 * slow.mp4 is then interpolated from 24 to 60fps. It has by far the most
 * motion of the three, and 24fps on a 60Hz screen cannot be shown evenly
 * - frames alternate between two refreshes and three - which judders in
 * fast movement. Phones at 120Hz divide 24 evenly and never showed it.
 * The 60fps cut was interpolated over the loop as a cycle (three periods
 * back to back, the middle one kept), so the seam is interpolated too.
 *
 * Nothing plays for anyone who asked for reduced motion: they get the
 * first frame.
 */

const CLIPS = ['same', 'slow', 'locked'];
const WIDE = '(min-width: 969px)';

const clamp01 = (x) => Math.min(1, Math.max(0, x));

const useMedia = (query) => {
  const [match, setMatch] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(query).matches
  );
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
};

/* Calls measure() once per frame while the page scrolls or resizes. */
const useOnScroll = (measure) => {
  const fn = useRef(measure);
  useEffect(() => { fn.current = measure; });
  useEffect(() => {
    let frame = 0;
    const run = () => { frame = 0; fn.current(); };
    const on = () => { if (!frame) frame = requestAnimationFrame(run); };
    run();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, []);
};

const Clip = ({ name, className, clipRef, preload = 'metadata' }) => (
  <video
    ref={clipRef}
    className={className}
    src={`/problem/${name}.mp4`}
    muted
    loop
    playsInline
    preload={preload}
    aria-hidden="true"
    tabIndex={-1}
  />
);

/* ===== wide: the stack ===== */
const StoryStack = ({ points, play }) => {
  const cardRefs = useRef([]);
  const clipRefs = useRef([]);

  // Each card is pushed back by the one arriving over it: --c runs 0-1 as
  // the next card travels from the foot of the window to its pinned spot.
  //
  // One clip plays at a time: the card in front. It hands over when the
  // next card is halfway up - the point where the arriving card has
  // become the larger of the two on screen. Two clips decoding at once
  // halved the frame rate of the whole page on a 144Hz laptop (measured:
  // 78 frames a second against 144 with one), and that is what made the
  // clips stutter on a computer while a phone, which shows one clip per
  // point, played them smoothly.
  //
  // Everything is measured first and written after. Reading a position
  // straight after writing a style makes the browser lay the page out
  // again on the spot, once per card, every frame of the scroll - which
  // is what made the scroll, and the clips with it, stutter. The pinned
  // offsets only change with the window, so they are read on resize, not
  // per frame. And the push-back is written as a transform and an opacity
  // on the two layers that move, not as a custom property on the card,
  // which restyled everything inside it - the video included.
  const stickRef = useRef({ w: -1, h: -1, tops: [] });
  useOnScroll(() => {
    const cards = cardRefs.current;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const s = stickRef.current;
    if (s.w !== vw || s.h !== vh) {
      s.w = vw; s.h = vh;
      s.tops = cards.map((el) => (el ? parseFloat(getComputedStyle(el).top) || 0 : 0));
    }
    const rects = cards.map((el) => (el ? el.getBoundingClientRect() : null));

    let front = -1;
    rects.forEach((r, i) => { if (r && r.top < vh * (i === 0 ? 0.75 : 0.5)) front = i; });
    const frontRect = rects[front];
    const frontSeen = frontRect && frontRect.top < vh && frontRect.bottom > 0;

    cards.forEach((el, i) => {
      const r = rects[i];
      if (!el || !r) return;
      const nr = rects[i + 1];
      const c = nr ? clamp01((vh - nr.top) / Math.max(1, vh - s.tops[i + 1])) : 0;
      const inner = el.firstElementChild;
      const dim = inner && inner.lastElementChild;
      if (inner) inner.style.transform = c ? `scale(${(1 - c * 0.07).toFixed(4)})` : '';
      if (dim) dim.style.opacity = (c * 0.65).toFixed(3);

      const v = clipRefs.current[i];
      if (!v) return;
      const seen = play && i === front && frontSeen;
      if (seen && v.paused) { const pr = v.play(); if (pr) pr.catch(() => {}); }
      else if (!seen && !v.paused) v.pause();
    });
  });

  useEffect(() => {
    const clips = clipRefs.current.slice();
    return () => clips.forEach((v) => v && v.pause());
  }, []);

  return (
    <ul className="ps">
      {points.map((p, i) => (
        <li key={p.title} ref={(el) => { cardRefs.current[i] = el; }} className="ps-card" style={{ '--i': i }}>
          <div className="ps-inner">
            <Clip name={CLIPS[i]} className="ps-clip" preload="auto" clipRef={(el) => { clipRefs.current[i] = el; }} />
            <div className="ps-shade" aria-hidden="true"></div>
            <div className="ps-copy">
              <span className="ps-num" aria-hidden="true">
                {'0' + (i + 1)}<span className="ps-num-of"> / 0{points.length}</span>
              </span>
              <h3 className="ps-title stop">{p.title}</h3>
              <p className="ps-body">{p.body}</p>
            </div>
            {/* The push into the dark. An overlay fading in rather than a
                filter on the card: a filter makes the browser repaint the
                playing video under it on every frame. */}
            <div className="ps-dim" aria-hidden="true"></div>
          </div>
        </li>
      ))}
      {/* Scroll for the last card to rest pinned on, before the stack
          leaves. Without it the pin ran out as the last card arrived. */}
      <li className="ps-hold" aria-hidden="true"></li>
    </ul>
  );
};

/* ===== narrow: a clip above each point ===== */
const StoryList = ({ points, play }) => {
  const clipRefs = useRef([]);
  useEffect(() => {
    if (!play) return undefined;
    const clips = clipRefs.current.filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { const r = e.target.play(); if (r) r.catch(() => {}); } else e.target.pause();
      });
    }, { threshold: 0.35 });
    clips.forEach((v) => io.observe(v));
    return () => { io.disconnect(); clips.forEach((v) => v.pause()); };
  }, [play]);

  return (
    <ul className="pb-steps">
      {points.map((p, i) => (
        <li key={p.title} className={'pb-step fade-in stagger-' + (i + 1)}>
          <figure className="pb-media" aria-hidden="true">
            <Clip name={CLIPS[i]} className="pb-media-clip" clipRef={(el) => { clipRefs.current[i] = el; }} />
          </figure>
          <div className="pb-step-copy">
            <h3 className="pb-step-title stop">{p.title}</h3>
            <p className="pb-step-body">{p.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
};

const Problem = () => {
  const { t } = useLang();
  const sectionRef = useScrollAnimation();
  const wide = useMedia(WIDE);
  const reduce = useMedia('(prefers-reduced-motion: reduce)');

  const points = [
    { title: t.problem_1_title, body: t.problem_1_body },
    { title: t.problem_2_title, body: t.problem_2_body },
    { title: t.problem_3_title, body: t.problem_3_body },
  ];

  const Story = wide ? StoryStack : StoryList;

  return (
    <section id="problem" className="problem" ref={sectionRef}>
      <div className="problem-grid">
        <div className="problem-aside">
          <div className="section-tag fade-in stagger-1">
            <span className="tag-label">{t.problem_tag}</span>
          </div>

          <h2 className="section-claim problem-claim fade-in stagger-1">
            <span className="section-claim-line">{t.problem_claim1}</span>
            <span className="section-claim-line stop">{t.problem_claim2}</span>
          </h2>

          <p className="section-lede problem-lede fade-in stagger-2">{t.problem_lede}</p>
        </div>

        <Story points={points} play={!reduce} />

        {/* The turn out of the complaint and into the answer. The wordmark
            is the sentence's subject, so it is set as artwork with the
            name carried as real text beside it - a screen reader reads one
            clean sentence, not a gap. */}
        <p className="problem-turn fade-in stagger-3">
          <span className="problem-turn-line">{t.problem_turn_pre}</span>
          <span className="problem-turn-mark">
            <span className="sr-only">Baumgertner</span>
            <Wordmark className="problem-turn-wordmark" decorative />
          </span>
          <span className="problem-turn-line">{t.problem_turn_post}</span>
        </p>
      </div>
    </section>
  );
};

export default Problem;
