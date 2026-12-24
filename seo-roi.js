(() => {
  const panel = document.querySelector('#roi-calculator')
  const fields = [...panel.querySelectorAll('input')]
  const result = panel.querySelector('output')
  const whole = new Intl.NumberFormat('id-ID')
  const percent = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 2 })

  function update() {
    for (const field of fields) {
      field.setAttribute('aria-invalid', String(!field.validity.valid))
      field.removeAttribute('aria-describedby')
    }
    const error = fields.find(field => !field.validity.valid)
    if (error) {
      error.setAttribute('aria-describedby', result.id)
      result.textContent = error.labels[0].textContent + ' harus diisi dengan bilangan bulat dari ' +
        error.min + ' sampai ' + whole.format(error.max) + ' tanpa pemisah ribuan.'
      return
    }

    const [baseline, actual, margin, cost] = fields.map(field => field.valueAsNumber)
    const net = (actual - baseline) * margin - cost
    const extra = Math.ceil(cost / margin)
    const roi = net / cost
    const rate = net && Math.abs(roi) < 0.00005
      ? (net < 0 ? 'negatif' : 'positif') + ' kurang dari 0,01% dalam nilai absolut'
      : percent.format(roi)
    const balance = net === 0 ? 'Biaya SEO tepat tertutup.' :
      (net > 0 ? 'Sisa margin ' : 'Kekurangan ') + 'Rp' + whole.format(Math.abs(net)) + '.'
    result.textContent = 'Estimasi ROI ' + rate + '. ' + balance + ' Titik impas tercapai dengan ' +
      whole.format(extra) + ' pesanan tambahan (' + whole.format(baseline + extra) + ' total).'
  }

  panel.addEventListener('input', update)
  panel.querySelector('button').addEventListener('click', () => {
    for (const field of fields) field.value = field.defaultValue
    update()
  })
  update()
  panel.hidden = false
})()
