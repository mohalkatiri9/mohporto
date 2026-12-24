// Links still open the original files without JavaScript, or with Ctrl/Cmd-click.
(() => {
  if (!window.HTMLDialogElement) return
  const localized = (id, en) => document.documentElement.lang === 'id' ? id : en
  const dialog = document.createElement('dialog')
  dialog.className = 'report-view'
  dialog.setAttribute('aria-labelledby', 'report-heading')
  dialog.innerHTML = `
    <div class="report-head">
      <h2 id="report-heading"></h2>
      <button type="button" autofocus data-close>${localized('Tutup', 'Close')}</button>
    </div>
    <div class="report-window" tabindex="0" role="region" aria-labelledby="report-heading" aria-describedby="pan-hint">
      <img alt="" draggable="false">
    </div>
    <div class="report-tools">
      <button type="button" data-out aria-label="${localized('Perkecil', 'Zoom out')}">−</button>
      <button type="button" data-fit>${localized('Lihat utuh', 'Fit image')}</button>
      <button type="button" data-in aria-label="${localized('Perbesar', 'Zoom in')}">+</button>
    </div>
    <p id="pan-hint" role="status"></p>
    <a target="_blank" rel="noopener">${localized('Buka gambar asli di tab baru', 'Open original image in new tab')}</a>`

  const view = dialog.querySelector('.report-window')
  const img = view.querySelector('img')
  const hint = dialog.querySelector('#pan-hint')
  const plus = dialog.querySelector('[data-in]')
  const minus = dialog.querySelector('[data-out]')
  const pointers = new Map()
  let trigger, fitWidth, maxWidth, width
  const clamp = value => Math.max(fitWidth, Math.min(maxWidth, value))

  function sizeImage(value) {
    width = clamp(value)
    img.style.width = width + 'px'
    if ((width >= maxWidth && document.activeElement === plus) ||
        (width <= fitWidth && document.activeElement === minus)) {
      view.focus({preventScroll:true})
    }
    plus.disabled = width >= maxWidth
    minus.disabled = width <= fitWidth
  }

  function showImage() {
    if (!dialog.open || !img.naturalWidth) return
    hint.textContent = localized('Geser gambar atau gunakan tombol panah untuk melihat bagian lain.',
      'Drag the image or use the arrow keys to see more.')
    fitWidth = Math.floor(Math.min(view.clientWidth, view.clientHeight * img.naturalWidth / img.naturalHeight))
    maxWidth = Math.max(img.naturalWidth * 1.5, fitWidth * 2)
    // Start on the relevant columns, away from anonymised campaign names.
    const focus = Number(trigger.dataset.focus || 0)
    const ideal = Math.min(img.naturalWidth, view.clientHeight * img.naturalWidth / img.naturalHeight)
    const target = Number(trigger.dataset.width || img.naturalWidth)
    const scale = Math.min(1, view.clientWidth / 350)
    sizeImage(view.clientWidth < 1000 ? Math.min(ideal, target * scale) : fitWidth)
    view.scrollTo(width * focus - view.clientWidth / 2, 0)
  }

  function zoom(factor, x = view.clientWidth / 2, y = view.clientHeight / 2) {
    if (!width) return
    const position = (view.scrollLeft + x) / width
    const row = (view.scrollTop + y - Math.max(0, (view.clientHeight - img.offsetHeight) / 2)) / img.offsetHeight
    sizeImage(width * factor)
    view.scrollTo(position * width - x, row * img.offsetHeight - y)
  }

  img.onload = showImage
  img.onerror = () => {
    hint.textContent = localized('Gambar gagal dimuat. Coba buka gambar asli.', 'Image unavailable. Try the original file.')
  }
  dialog.querySelector('[data-close]').onclick = () => dialog.close()
  dialog.addEventListener('close', () => {
    pointers.clear()
    trigger?.focus({preventScroll:true})
  })
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close()
    }
  })
  plus.onclick = () => zoom(1.5)
  minus.onclick = () => zoom(1 / 1.5)
  dialog.querySelector('[data-fit]').onclick = () => { if (width) sizeImage(fitWidth) }
  dialog.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return
    const arrows = {ArrowLeft:[-100,0],ArrowRight:[100,0],ArrowUp:[0,-80],ArrowDown:[0,80]}
    if (arrows[event.key]) view.scrollBy(...arrows[event.key])
    else if (event.key === '+') zoom(1.5)
    else if (event.key === '-') zoom(1 / 1.5)
    else return
    event.preventDefault()
  })
  // Native scrollbars and keyboard scrolling remain available alongside drag and pinch.
  view.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size >= 2 || event.target !== img) return
    view.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, event)
  })
  view.addEventListener('pointermove', event => {
    const prev = pointers.get(event.pointerId)
    if (!prev) return
    pointers.set(event.pointerId, event)
    if (pointers.size === 1) {
      view.scrollBy(prev.clientX - event.clientX, prev.clientY - event.clientY)
      return
    }
    const other = [...pointers.values()].find(p => p.pointerId !== event.pointerId)
    const distance = p => Math.hypot(other.clientX - p.clientX, other.clientY - p.clientY)
    const rect = view.getBoundingClientRect()
    if (distance(prev) > 2) zoom(distance(event) / distance(prev), other.clientX - rect.left, other.clientY - rect.top)
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    view.addEventListener(type, e => pointers.delete(e.pointerId))
  }
  window.addEventListener('blur', () => pointers.clear())
  window.addEventListener('resize', showImage)

  for (const link of document.querySelectorAll('.original-report, .evidence a')) {
    link.setAttribute('aria-haspopup', 'dialog')
    link.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
      event.preventDefault()
      trigger = link
      const preview = link.querySelector('img') || link.closest('figure').querySelector('img')
      dialog.querySelector('h2').textContent = link.querySelector('.report-label')?.firstChild.textContent || 'Google Search Console'
      dialog.querySelector('a').href = link.href
      if (!dialog.isConnected) document.body.append(dialog)
      width = 0
      plus.disabled = minus.disabled = true
      hint.textContent = localized('Memuat laporan…', 'Loading report…')
      img.alt = preview.alt
      img.style.width = '100%'
      dialog.showModal()
      img.src = link.href
      window.track?.('report_view', preview.alt)
    })
  }
})()
