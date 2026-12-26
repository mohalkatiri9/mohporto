(() => {
  const form = document.querySelector('#audit-request')
  const source = document.querySelector('link[rel="canonical"]').href
  const acceptsMaps = form.hasAttribute('data-accepts-maps')
  const city = form.dataset.city
  const service = form.dataset.service || 'SEO'
  const en = document.documentElement.lang === 'en'
  const text = (id, english) => en ? english : id
  const issueExample = {
    'Meta Ads': text('Biaya per pesanan naik', 'My cost per order has gone up'),
    'Google Ads': text('Klik bertambah tapi pesanan sepi', 'More clicks but few orders'),
    'Klaviyo': text('Pelanggan jarang belanja lagi', 'Few customers order again'),
    'Shopify': text('Banyak pembeli batal saat membayar', 'Shoppers leave at checkout'),
    'SEO': text('Produk sulit ditemukan di Google', 'My products are hard to find on Google')
  }[service]
  const recipient = 'alkatiri.mohammad@gmail.com'
  form.innerHTML = `
    <div class="fields">
      <label>${text('Nama Anda', 'Your name')} *<input name="contact" autocomplete="name" required maxlength="80" pattern=".*\\S.*" placeholder="${text('Nama Anda', 'Your name')}"></label>
      <label>${acceptsMaps ? 'Website atau tautan Google Maps' : text('Alamat situs', 'Website')} *<input name="website" autocomplete="url" inputmode="url" autocapitalize="none" spellcheck="false" required maxlength="${acceptsMaps ? 2048 : 240}" placeholder="${acceptsMaps ? 'usaha.id atau maps.app.goo.gl/…' : text('tokoanda.com', 'yourstore.com')}"></label>
      <label>${text('Target pasar <span>(opsional)</span>', 'Target market <span>(optional)</span>')}<input name="area" maxlength="80" placeholder="${text('Misalnya, Jawa atau seluruh Indonesia', 'For example, Australia')}"></label>
    </div>
    <label>${text('Apa yang ingin Anda perbaiki? <span>(opsional)</span>', 'What would you like to improve? <span>(optional)</span>')}<textarea name="issue" rows="2" maxlength="400" placeholder="${issueExample}"></textarea></label>
    <fieldset class="delivery">
      <legend>${text('Mau kirim lewat mana?', 'How would you like to send your request?')}</legend>
      <label><input name="via" type="radio" value="whatsapp" checked> WhatsApp</label>
      <label><input name="via" type="radio" value="email"> Email</label>
    </fieldset>
    <label hidden>${text('Email Anda', 'Your email')} *<input name="email" type="email" autocomplete="email" maxlength="180" disabled placeholder="${text('nama@contoh.com', 'you@example.com')}"></label>
    <small>${text('Periksa draf di aplikasi pilihan Anda, lalu tekan Kirim. Jangan sertakan kata sandi atau data pelanggan.', 'Review the draft in your app before sending. Leave out passwords and customer details.')} <a data-privacy target="_blank" rel="noopener noreferrer" aria-label="${text('Privasi (tab baru)', 'Privacy (new tab)')}">${text('Privasi', 'Privacy')}</a></small>
    <div class="send"><button type="submit"></button></div>
    <span id="draft-ready" role="status" aria-atomic="true"></span>
    <div id="draft" hidden>
      <label>${text('Pesan Anda', 'Your message')}<textarea readonly rows="6"></textarea></label>
      <button type="button">${text('Salin pesan', 'Copy message')}</button>
      <span role="status"></span>
      <span>${text('Kalau aplikasinya tidak terbuka, salin pesan ini dan kirim ke', 'If your app does not open, copy this message and email it to')} <a href="mailto:${recipient}">${recipient}</a>.</span>
    </div>`
  form.querySelector('[data-privacy]').href = text('/id/privasi/', '/privacy')

  const {area, website, email, via} = form.elements
  const ready = form.querySelector('#draft-ready')
  const draft = form.querySelector('#draft')
  const message = draft.querySelector('textarea')
  const feedback = draft.querySelector('[role=status]')
  if (form.dataset.issueExample) form.elements.issue.placeholder = form.dataset.issueExample
  if (form.dataset.areaExample) area.placeholder = form.dataset.areaExample
  area.defaultValue = form.dataset.location || ''

  function syncChannel() {
    const useEmail = via.value === 'email'
    email.parentElement.hidden = email.disabled = !useEmail
    email.required = useEmail
    form.querySelector('[type=submit]').textContent = useEmail
      ? text('Lanjut ke email →', 'Continue to email →')
      : text('Lanjut ke WhatsApp →', 'Continue to WhatsApp →')
  }
  syncChannel()
  window.addEventListener('pageshow', syncChannel)
  form.addEventListener('input', () => {
    website.setCustomValidity('')
    draft.hidden = true
    message.value = feedback.textContent = ready.textContent = ''
    syncChannel()
  })

  form.addEventListener('submit', event => {
    event.preventDefault()
    const raw = website.value.trim()
    let site
    try {
      site = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw)
      if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(site.hostname) ||
          site.username || site.password || /\s/.test(raw)) throw new Error()
    } catch {
      website.setCustomValidity(acceptsMaps ? 'Cek kembali alamat website atau tautan Google Maps Anda.' : text('Cek lagi alamat situs Anda. Contoh yang benar adalah tokoanda.com.', 'Check your website address. For example, yourstore.com.'))
      website.reportValidity()
      return
    }

    const data = new FormData(form)
    const lines = [
      text('Halo Mohammad, saya ', 'Hi Mohammad, I’m ') + data.get('contact').trim() +
        text('. Saya mau minta audit gratis untuk ', '. I’d like a free audit for ') + service + '.',
      (acceptsMaps ? 'Website atau Google Maps: ' : text('Situs: ', 'Website: ')) + site.href
    ]
    if (city) lines.push('Fokus audit: SEO ' + city)
    for (const [field, label] of [['area',text('Target pasar', 'Market')], ['issue',text('Kendala', 'Issue')], ['email','Email']]) {
      const value = data.get(field)?.trim()
      if (value) lines.push(label + ': ' + value)
    }
    lines.push(text('Halaman asal: ', 'Source page: ') + source)
    message.value = lines.join('\n')
    draft.hidden = false
    feedback.textContent = ''
    ready.textContent = text('Draf siap. Periksa dan kirim di aplikasi pilihan Anda, atau salin pesan di bawah.',
      'Draft ready. Review and send it in your app, or copy the message below.')
    draft.scrollIntoView({block:'nearest'})
    const body = encodeURIComponent(message.value)
    // Opening a draft is not a confirmed lead. Never send form data to GTM.
    window.track?.('audit_handoff', via.value)
    if (via.value === 'email') {
      window.location.href = 'mailto:' + recipient + '?subject=' + encodeURIComponent(text('Audit gratis untuk ', 'Free audit for ') + service) + '&body=' + body
    } else {
      window.open('https://wa.me/62881080120622?text=' + body, '_blank', 'noopener,noreferrer')
    }
  })

  draft.querySelector('button').onclick = async () => {
    try {
      await navigator.clipboard.writeText(message.value)
      feedback.textContent = text('Pesan sudah disalin.', 'Message copied.')
    } catch {
      message.select()
      feedback.textContent = text('Teks sudah dipilih. Tekan Salin di perangkat Anda.', 'Message selected. Use Copy on your device.')
    }
  }
})()
