(() => {
  const form = document.querySelector('#audit-request')
  const source = document.querySelector('link[rel="canonical"]').href
  const recipient = 'alkatiri.mohammad@gmail.com'
  form.innerHTML = `
    <div class="fields">
      <label>Nama *<input name="contact" autocomplete="name" required maxlength="80" pattern=".*\\S.*" placeholder="Nama Anda"></label>
      <label>Alamat situs *<input name="website" autocomplete="url" inputmode="url" autocapitalize="none" spellcheck="false" required maxlength="240" placeholder="contoh.com"></label>
      <label>Target lokasi<input name="area" maxlength="80" placeholder="Kota atau wilayah"></label>
      <label>Kata kunci <span>(opsional)</span><input name="keywords" maxlength="150" placeholder="Misalnya, tas kerja kulit"></label>
    </div>
    <label>Kendala SEO <span>(opsional)</span><textarea name="issue" rows="2" maxlength="400" placeholder="Misalnya, produk sulit ditemukan di Google"></textarea></label>
    <fieldset class="delivery">
      <legend>Kirim permintaan lewat</legend>
      <label><input name="via" type="radio" value="whatsapp" checked> WhatsApp</label>
      <label><input name="via" type="radio" value="email"> Email</label>
    </fieldset>
    <label hidden>Email Anda *<input name="email" type="email" autocomplete="email" maxlength="180" disabled placeholder="nama@contoh.com"></label>
    <small>Periksa draf dan tekan Kirim di aplikasi pilihan Anda. Jangan sertakan kata sandi atau data pelanggan.</small>
    <div class="send"><button type="submit">Lanjut ke WhatsApp →</button></div>
    <div id="draft" hidden>
      <label>Draf permintaan<textarea readonly rows="6"></textarea></label>
      <button type="button">Salin draf</button>
      <span role="status"></span>
      <span>Jika aplikasi tidak terbuka, kirim draf ke <a href="mailto:${recipient}">${recipient}</a>.</span>
    </div>`

  const {area, website, email, via} = form.elements
  const draft = form.querySelector('#draft')
  const message = draft.querySelector('textarea')
  const feedback = draft.querySelector('[role=status]')
  area.defaultValue = form.dataset.location

  function syncChannel() {
    const useEmail = via.value === 'email'
    email.parentElement.hidden = email.disabled = !useEmail
    email.required = useEmail
    form.querySelector('[type=submit]').textContent = useEmail ? 'Lanjut ke email →' : 'Lanjut ke WhatsApp →'
  }
  syncChannel()
  window.addEventListener('pageshow', syncChannel)
  form.addEventListener('input', () => {
    website.setCustomValidity('')
    draft.hidden = true
    message.value = feedback.textContent = ''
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
      website.setCustomValidity('Masukkan alamat situs yang valid, misalnya contoh.com.')
      website.reportValidity()
      return
    }

    const data = new FormData(form)
    const lines = [
      'Halo Mohammad, saya ' + data.get('contact').trim() + '. Saya ingin meminta audit SEO gratis.',
      'Situs: ' + site.href
    ]
    for (const [field, label] of [['area','Target lokasi'], ['keywords','Kata kunci'], ['issue','Kendala SEO'], ['email','Email']]) {
      const value = data.get(field)?.trim()
      if (value) lines.push(label + ': ' + value)
    }
    lines.push('Halaman asal: ' + source)
    message.value = lines.join('\n')
    draft.hidden = false
    draft.scrollIntoView({block:'nearest'})
    const body = encodeURIComponent(message.value)
    // Opening a draft is not a confirmed lead. Never send form data to GTM.
    window.track?.('audit_handoff', via.value)
    if (via.value === 'email') {
      window.location.href = 'mailto:' + recipient + '?subject=Audit%20SEO%20gratis&body=' + body
    } else {
      window.open('https://wa.me/62881080120622?text=' + body, '_blank', 'noopener,noreferrer')
    }
  })

  draft.querySelector('button').onclick = async () => {
    try {
      await navigator.clipboard.writeText(message.value)
      feedback.textContent = 'Draf disalin.'
    } catch {
      message.select()
      feedback.textContent = 'Teks dipilih. Gunakan fitur Salin di perangkat Anda.'
    }
  }
})()
