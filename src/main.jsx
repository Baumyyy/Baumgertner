import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/300.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
// Orbitron 700 carries the headings - see the references the owner set.
// 400 stays for the rare lighter display use.
import '@fontsource/orbitron/400.css'
import '@fontsource/orbitron/700.css'
import '@fontsource/jetbrains-mono/400.css'
import './styles/tokens.css'
import './index.css'
import App from './App.jsx'

// The hero's entrance is CSS and has been running since the prerendered
// page first painted. React is about to replace that page, so note when
// the entrance started, on the browser's animation clock; Hero.jsx gives
// the new hero's animations that same start time, so the entrance carries
// on instead of starting over (Hero.css, THE ENTRANCE). No prerendered
// hero - another route, or the dev server - means nothing is noted, and
// the entrance plays from the start.
;(function () {
  var bg = document.querySelector('.hero-bg')
  if (!bg || !bg.getAnimations) return
  // The animation itself, not its start time: on a slow phone the page
  // has painted and the entrance is visibly running, but the browser has
  // not yet written down when it started - startTime is still null while
  // this script runs. Hero.jsx reads it later, just before React removes
  // the old hero.
  var anim = bg.getAnimations()[0]
  if (anim) window.__heroIntroAnim = anim
})()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
