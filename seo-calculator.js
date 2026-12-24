(() => {
  const panel = document.querySelector('#seo-calculator')
  const fields = [...panel.querySelectorAll('input')]
  const result = panel.querySelector('output')
  const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
  const percent = value => value > 0 && value < 0.005 ? 'di bawah 0,01%' : number.format(value) + '%'

  function update() {
    const [totalA, paidA, totalB, paidB] = fields.map(input => input.valueAsNumber)
    fields[1].max = Number.isInteger(totalA) && totalA > 0 ? totalA : 999999999
    fields[3].max = Number.isInteger(totalB) && totalB > 0 ? totalB : 999999999
    for (const field of fields) {
      field.setAttribute('aria-invalid', String(!field.validity.valid))
      field.removeAttribute('aria-describedby')
    }
    const error = fields.find(input => !input.validity.valid)
    if (error) {
      error.setAttribute('aria-describedby', result.id)
      const period = error.closest('fieldset').querySelector('legend').textContent
      let reason = 'Isi semua kolom dengan bilangan bulat tanpa pemisah ribuan.'
      if (error.validity.rangeUnderflow) {
        reason = error.min === '1' ? 'Jumlah sesi organik minimal satu.' : 'Jumlah sesi dengan pembelian tidak boleh negatif.'
      } else if (error.validity.rangeOverflow) {
        reason = error.min === '1' ? 'Jumlah sesi maksimal 999.999.999.' : 'Sesi dengan pembelian tidak boleh melebihi semua sesi organik.'
      }
      result.textContent = period + ' · ' + reason
      return
    }
    const first = paidA / totalA * 100
    const second = paidB / totalB * 100
    const delta = second - first
    const difference = Math.abs(delta)
    let change = 'Rasio tetap.'
    if (difference >= 0.005) {
      change = (delta > 0 ? 'Naik ' : 'Turun ') + number.format(difference) + ' poin persentase.'
    } else if (difference > 1e-12) {
      change = 'Selisih kurang dari 0,01 poin persentase.'
    }
    result.textContent = percent(first) + ' → ' + percent(second) + '. ' + change
  }

  panel.addEventListener('input', update)
  panel.querySelector('button').addEventListener('click', () => {
    fields.forEach(input => { input.value = input.defaultValue })
    update()
  })
  update()
  panel.hidden = false
})()
