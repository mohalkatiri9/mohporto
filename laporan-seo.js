(() => {
  const panel = document.getElementById('simulasi-laporan')
  const inputs = [...panel.querySelectorAll('input')]
  const output = panel.querySelector('output')
  const format = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
  function calculate() {
    const [before, first, after, last] = inputs.map(input => input.valueAsNumber)
    if (inputs.some(input => !input.validity.valid)) {
      output.textContent = 'Isi semua kolom dengan bilangan bulat nol atau lebih.'
    } else if (first > before || last > after) {
      output.textContent = 'Kunjungan dengan pembelian tidak boleh melebihi total kunjungan pada periode yang sama.'
    } else {
      const rate = (sales, visits) => visits ? format.format(100 * sales / visits) + '%' : 'belum tersedia'
      const change = last - first
      output.textContent = 'Rasio pembelian sebelum optimasi ' + rate(first, before) +
        ', sesudah optimasi ' + rate(last, after) + '. Selisih kunjungan dengan pembelian ' +
        (change > 0 ? '+' : '') + format.format(change) + '.'
    }
  }
  panel.addEventListener('input', calculate)
  panel.querySelector('button').addEventListener('click', () => {
    inputs.forEach(input => { input.value = input.defaultValue })
    calculate()
  })
  calculate()
  panel.hidden = false
})()
