// Send event names and labels to GTM. Keep contact details and form values out of these events.
function track(event, label) {
  window.dataLayer = window.dataLayer || []
  window.dataLayer.push({event, label})
}
document.addEventListener('click', event => {
  const link = event.target.closest('a,button')
  if (!link) return
  if (link.matches('a[href^="https://wa.me/"]')) track('whatsapp_click', link.closest('section,footer')?.id || 'floating')
  if (link.matches('.filters button')) track('results_tab', link.getAttribute('aria-controls'))
  if (link.matches('a[href$="#audit"]')) track('audit_click', 'free-audit')
})
const chat = document.querySelector('.chat')
if (chat && 'IntersectionObserver' in window) {
  const visible = new Set()
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target)
      else visible.delete(entry.target)
    }
    chat.hidden = visible.size > 0
  })
  document.querySelectorAll('#audit, .closing, #contact').forEach(element => observer.observe(element))
  const comparison = document.querySelector('#compare table')
  if (comparison) {
    const compact = matchMedia('(max-width: 900px)')
    function watchComparison() {
      if (compact.matches) observer.observe(comparison)
      else {
        observer.unobserve(comparison)
        visible.delete(comparison)
        chat.hidden = visible.size > 0
      }
    }
    watchComparison()
    compact.addEventListener('change', watchComparison)
  }
}
// Keep the last campaign result readable while it scrolls past the chat button.
const resultsStrip = document.querySelector('.proof')
if (chat && resultsStrip) {
  function positionChat() {
    const bounds = resultsStrip.getBoundingClientRect()
    const gap = innerHeight - bounds.top
    const overlaps = innerWidth <= 760 && gap > 0 && bounds.bottom > innerHeight - 60
    chat.style.bottom = overlaps ? (gap + 10) + 'px' : ''
  }
  window.addEventListener('scroll', positionChat, {passive: true})
  window.addEventListener('resize', positionChat)
  new ResizeObserver(positionChat).observe(document.body)
}

const scrollCue = document.querySelector('.scroll-cue')
if (scrollCue) {
  function updateScrollCue() {
    scrollCue.classList.toggle('is-hidden', window.scrollY > 0)
  }
  window.addEventListener('scroll', updateScrollCue, {passive: true})
  window.addEventListener('pageshow', updateScrollCue)
  updateScrollCue()
}
