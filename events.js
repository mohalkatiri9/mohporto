// GTM initializes the Google tag. Queue one command per action, without a second config or page view.
function sendAnalyticsEvent() {
  window.dataLayer.push(arguments)
}

// Only send labels from the page, never contact links or draft fields.
function track(event, label, position = null, method = null) {
  window.dataLayer = window.dataLayer || []
  sendAnalyticsEvent('event', event, {
    send_to: 'G-WX4Z2JRS4P',
    page_location: location.origin + location.pathname,
    label,
    page_language: document.documentElement.lang,
    page_path: location.pathname,
    // Reset both fields so GTM won't attach the previous click to a later event.
    cta_position: event === 'audit_handoff' ? 'audit_form' : position,
    contact_method: event === 'audit_handoff' ? label : method
  })
}

// The article shortcut moves into the text on small screens.
function contactPosition(link) {
  if (link.dataset.ctaPosition) return link.dataset.ctaPosition
  if (link.matches('.chat')) {
    return link.closest('.article-contact') && matchMedia('(max-width: 980px)').matches
      ? 'article' : 'floating'
  }
  if (link.closest('header, #site-menu')) return 'header'
  if (link.closest('footer')) return 'contact'
  if (link.closest('.intro, .hero')) return 'intro'
  if (link.closest('.closing')) return 'closing'
  if (link.closest('section.reading')) return 'profile'
  if (link.closest('#audit-request')) return 'audit_form'
  return link.closest('section')?.id || 'page'
}

document.addEventListener('click', event => {
  const link = event.target.closest('a,button')
  if (!link) return
  // Derive a fixed label for both scheduled and older guides without reading link text.
  if (link.matches('.read-next a') && link.origin === location.origin) {
    const service = link.pathname.match(/^\/id\/jasa-seo\/(?:(jakarta|bogor)\/)?$/)
    if (service) track('guide_service_click', 'seo_' + (service[1] || 'utama'), 'read_next')
  }
  if (link.matches('a[href^="https://wa.me/"]')) {
    const position = contactPosition(link)
    track('whatsapp_click', position, position, 'whatsapp')
  }
  if (link.matches('.filters button')) track('results_tab', link.getAttribute('aria-controls'))
  if (link.matches('a[href^="mailto:"]')) track('email_click', link.closest('footer') ? 'footer' : 'page', contactPosition(link), 'email')
  if (link.matches('a[href$="#audit"],a[href*="#audit-"]')) track('audit_click', 'free-audit', contactPosition(link))
})
const chat = document.querySelector('.chat')
if (chat && 'IntersectionObserver' in window) {
  const visible = new Set()
  const inlineChat = chat.closest('.article-contact') && matchMedia('(max-width: 980px)')
  function updateChat() {
    chat.hidden = !inlineChat?.matches && visible.size > 0
  }
  inlineChat?.addEventListener('change', updateChat)
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target)
      else visible.delete(entry.target)
    }
    updateChat()
  })
  document.querySelectorAll('#audit, .closing, #contact, .seo .numbers, .seo .speed-case').forEach(element => observer.observe(element))
  const wideContent = document.querySelectorAll('#compare table, #work .gallery')
  if (wideContent.length) {
    const compact = matchMedia('(max-width: 900px)')
    function watchWideContent() {
      for (const element of wideContent) {
        if (compact.matches) observer.observe(element)
        else {
          observer.unobserve(element)
          visible.delete(element)
        }
      }
      updateChat()
    }
    watchWideContent()
    compact.addEventListener('change', watchWideContent)
  }
}
// On narrow screens keep the shortcut beside the hero image, clear of the
// copy and the results. The contact section has its own WhatsApp link.
const resultsStrip = document.querySelector('.proof')
if (chat && resultsStrip) {
  function positionChat() {
    const bounds = resultsStrip.getBoundingClientRect()
    const gap = innerHeight - bounds.top
    const compact = innerWidth <= 980
    const outside = bounds.top < 70 || (innerHeight < 500 && gap < 0)
    chat.classList.toggle('outside-hero', compact && outside)
    chat.style.bottom = compact && gap > 0 ? (gap + 10) + 'px' : ''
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

// One start per page visit. A draft handoff is not proof that a message arrived.
const auditRequest = document.querySelector('#audit-request')
if (auditRequest) {
  auditRequest.addEventListener('input', () => {
    const isSeo = auditRequest.dataset.service ? auditRequest.dataset.service === 'SEO' : auditRequest.closest('.seo')
    track('audit_form_start', isSeo ? 'seo' : 'marketing', 'audit_form')
  }, {once:true})
}
const casePage = location.pathname.match(/^\/(?:id\/studi-kasus-(seo|google-ads|meta-ads|klaviyo)\/(?:index\.html)?|(meta|google|klaviyo)-results(?:\.html)?\/?)$/)
if (casePage) track('case_study_view', (casePage[1] || casePage[2]).replace(/-ads$/, ''))

const siteMenu = document.querySelector('#site-menu')
if (siteMenu) {
  siteMenu.addEventListener('click', e => {
    if (e.target.closest('a')) siteMenu.hidePopover()
  })
  matchMedia('(min-width: 981px)').addEventListener('change', e => {
    if (e.matches && siteMenu.matches(':popover-open')) siteMenu.hidePopover()
  })
}

// Native disclosure keeps every service link available without JavaScript.
const servicesMenu = document.querySelector('header .services-menu')
if (servicesMenu) {
  function closeServicesMenu(event) {
    if (!servicesMenu.contains(event.target) || event.target.closest('a')) servicesMenu.open = false
  }
  document.addEventListener('click', closeServicesMenu)
  document.addEventListener('focusin', event => {
    if (!servicesMenu.contains(event.target)) servicesMenu.open = false
  })
  servicesMenu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && servicesMenu.open) {
      servicesMenu.open = false
      servicesMenu.querySelector('summary').focus()
    }
  })
  matchMedia('(max-width: 980px)').addEventListener('change', () => { servicesMenu.open = false })
}

// Carry service intent into the editable form, never personal data into the URL.
if (auditRequest?.elements.goal) {
  const fields = auditRequest.elements
  const id = document.documentElement.lang === 'id'
  // Keep previously shared ?audit= links working as well as the section links.
  const service = location.hash.match(/^#audit-(meta|google|klaviyo|seo|shopify)$/)?.[1]
    || new URLSearchParams(location.search).get('audit')
  const choices = new Map([
    ['meta', 'Meta Ads'], ['google', 'Google Ads'], ['klaviyo', 'Klaviyo'],
    ['seo', 'SEO'], ['shopify', id ? 'Toko dan pembayaran' : 'Store and checkout']
  ])
  const focusBoxes = [...fields.focus]
  const focusNote = auditRequest.querySelector('.selected-focus')
  function showSelection() {
    const selected = focusBoxes.filter(box => box.checked).map(box => box.value)
    focusNote.hidden = !selected.length
    focusNote.textContent = (id ? 'Fokus audit · ' : 'Audit focus · ') + selected.join(', ')
    if (selected.length) {
      const edit = document.createElement('button')
      edit.type = 'button'
      edit.textContent = id ? 'Ubah' : 'Edit'
      edit.onclick = () => {
        auditRequest.querySelector('.extra').open = true
        focusBoxes.find(box => box.checked)?.focus()
      }
      focusNote.append(edit)
    }
  }
  if (choices.has(service)) {
    focusBoxes.find(box => box.value === choices.get(service)).checked = true
    if (service === 'shopify') fields.platform.value = 'Shopify'
    if (service === 'seo') fields.goal.value = id ? 'Menambah kunjungan dari pencarian Google' : 'Grow organic traffic'
    const language = document.querySelector('header .language')
    language.href = language.pathname + '#audit-' + service
  }
  focusBoxes.forEach(box => box.addEventListener('change', showSelection))
  window.addEventListener('pageshow', showSelection)
  showSelection()
}

// Both homepages use the report IDs as shareable links. Keep the controls
// visible when the browser would otherwise jump straight to the panel.
const reports = document.querySelector('#work')
if (reports) {
  const filters = [...reports.querySelectorAll('.filters button[aria-controls]')]
  const panels = new Map(filters.map(button => [button.getAttribute('aria-controls'), button]))
  const language = document.querySelector('header .language')
  const originalLanguageLink = language.getAttribute('href')

  function renderReportPanel(id) {
    for (const [key, button] of panels) {
      button.setAttribute('aria-pressed', key === id)
      document.getElementById(key).hidden = key !== id
    }
    reports.querySelector(':scope > small').hidden = ['sheet-seo', 'website-optimization'].includes(id)
    language.href = language.pathname + '#' + id
  }

  function selectReport(id) {
    if (location.hash !== '#' + id) history.pushState(null, '', '#' + id)
    renderReportPanel(id)
  }

  function readReportLink() {
    const id = location.hash.slice(1)
    if (panels.has(id)) {
      renderReportPanel(id)
      reports.scrollIntoView({behavior:'instant'})
    } else {
      if (!id || id === 'work') renderReportPanel('sheet-meta')
      language.setAttribute('href', originalLanguageLink)
    }
  }

  for (const [id, button] of panels) {
    button.addEventListener('click', () => selectReport(id))
  }
  document.querySelectorAll('.proof a[data-report]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      const id = link.hash.slice(1)
      if (!panels.has(id)) return
      event.preventDefault()
      selectReport(id)
      track('results_tab', id)
      panels.get(id).focus({preventScroll:true})
      reports.scrollIntoView()
    })
  })
  window.addEventListener('hashchange', readReportLink)
  window.addEventListener('pageshow', event => {
    if (!event.persisted && panels.has(location.hash.slice(1))) requestAnimationFrame(readReportLink)
  })
  readReportLink()
}
