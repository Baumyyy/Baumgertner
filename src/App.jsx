import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from './LanguageContext';
import { ContactPanelProvider } from './ContactPanelProvider';
import { useLang } from './useLang';
import { useHomeSeo } from './hooks/useHomeSeo';
import AuroraBackground, { BackdropGlow } from './components/AuroraBackground';
import Hero from './components/Hero';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import './App.css';

const Problem      = lazy(() => import('./components/Problem'));
const Services     = lazy(() => import('./components/Services'));
const Projects     = lazy(() => import('./components/Projects'));
const About        = lazy(() => import('./components/About'));
const Footer       = lazy(() => import('./components/Footer'));
const Admin        = lazy(() => import('./components/Admin'));
const NotFound     = lazy(() => import('./components/NotFound'));
const PrivacyPolicy = lazy(() => import('./components/PrivacyPolicy'));
const TermsOfUse = lazy(() => import('./components/TermsOfUse'));
const ContactPanel = lazy(() => import('./components/ContactPanel'));

// "/" carries no language of its own, so search engines have exactly one
// canonical URL per language (/en, /fi) to index instead of duplicate
// content under both "/" and a language path. Real visitors only ever see
// this for a moment - it redirects before paint. English is always the
// default here regardless of the visitor's browser language - Google
// still serves /fi to Finnish searchers via the hreflang tags in the
// sitemap and page head, which is independent of this redirect.
function RootRedirect() {
  return <Navigate to="/en" replace />;
}

function HomePage() {
  var lang = useLang().lang;
  useHomeSeo(lang);

  return (
    <AuroraBackground>
      <Hero />

      {/* Everything after the hero travels as one sheet, because that is
          what it is on screen: the hero stays where it is and the rest of
          the page arrives over the top of it. One wrapper rather than a
          background on each section - the sheet needs a single unbroken
          surface and a single edge, and five separately painted sections
          would give it neither. */}
      <div className="page-sheet">
        {/* Sticky rather than fixed, which is the whole point: it holds
            still against the viewport like the layer it replaces, but it
            cannot leave the sheet, so it never reaches the hero the sheet
            is covering. */}
        <BackdropGlow className="page-sheet-glow" />

        {/* Their own boundary, so the hero does not wait for them. Under
            the one boundary in App, a lazy section still loading held back
            the whole page - hero included - until the last chunk arrived:
            measured on a simulated phone, the hero mounted at 1.5s with the
            HTML in hand at 0.1s. Everything here is below the fold, so it
            can arrive while the hero is already opening. */}
        <Suspense fallback={null}>
          <Problem />
          <Services />
          <Projects />
          <About />
          <Footer />
        </Suspense>
      </div>
    </AuroraBackground>
  );
}

function App() {
  useEffect(function() {
    fetch('/api/pageview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page: window.location.pathname })
    }).catch(function() {});
  }, []);


  return (
    <BrowserRouter>
      <LanguageProvider>
        <ContactPanelProvider>
          <a href="#home" className="skip-link">Skip to main content</a>
          <ErrorBoundary>
            <Suspense fallback={null}>
              <Routes>
                <Route path="/baumi-dashboard" element={<Admin />} />
                {/* Both languages, because these are the two pages a
                    visitor is most likely to need in their own.

                    They used to exist only without a language segment,
                    which meant getLangFromPath fell back to English for
                    them - so someone reading the site in Finnish, who
                    ticked a consent box written in Finnish, followed the
                    link beside it and landed on an English privacy
                    policy. The Finnish text had been written the whole
                    time; there was simply no route that could reach it.

                    The bare paths are kept so older links and anything
                    already indexed still resolve. */}
                <Route path="/privacy" element={<PrivacyPolicy />} />
                <Route path="/terms" element={<TermsOfUse />} />
                <Route path="/en/privacy" element={<PrivacyPolicy />} />
                <Route path="/fi/privacy" element={<PrivacyPolicy />} />
                <Route path="/en/terms" element={<TermsOfUse />} />
                <Route path="/fi/terms" element={<TermsOfUse />} />
                <Route path="/" element={<RootRedirect />} />
                <Route path="/en" element={<HomePage />} />
                <Route path="/fi" element={<HomePage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>

              {/* Outside the router: the panel opens from every page, and
                  it is position:fixed so it must not sit inside the
                  scroll container.

                  Its own boundary. Under the shared one, its lazy chunk
                  still loading made React show the boundary's fallback -
                  nothing - in place of the whole page: on a phone, a black
                  frame and about 0.4s of nothing right as React took over
                  from the prerendered page, mid-entrance. The panel only
                  opens on a click, so it never needs to hold anything
                  back. */}
              <Suspense fallback={null}>
                <ContactPanel />
              </Suspense>
            </Suspense>
          </ErrorBoundary>
        </ContactPanelProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}

export default App;
