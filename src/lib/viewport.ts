/**
 * Safety net for the installed-app layout in styles/globals.css.
 *
 * There the page is sized to the whole screen so that iOS gives the app the whole screen. A
 * system version that does not follow would leave the page taller than what is shown, with the
 * tab bar cut off at the bottom. iOS settles the size within about a second of launch, so one
 * look after that is enough: if the page is still taller than the viewport, mark it, and the
 * stylesheet goes back to the layout that always stays on screen.
 */
const SETTLE_MS = 3000

export function guardViewport(): void {
  const installed = window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)')
  if (!installed.matches) return

  window.setTimeout(() => {
    // A hidden or zoomed page reports sizes that say nothing about the launch viewport.
    if (document.visibilityState !== 'visible') return
    if ((window.visualViewport?.scale ?? 1) !== 1) return

    const page = document.documentElement.getBoundingClientRect().height
    if (page - window.innerHeight > 1) document.documentElement.classList.add('viewport-short')
  }, SETTLE_MS)
}
