(() => {
  const progress = document.querySelector('#check-progress')
  const total = document.querySelector('#check-total')
  const tasks = [...progress.closest('article').querySelectorAll('input[type="checkbox"]')]
  function update() {
    const count = tasks.filter(task => task.checked).length
    const label = count + ' dari ' + tasks.length + ' sudah dicek'
    progress.querySelector('output').textContent = label
    // Only the first counter is a live region.
    total.textContent = label
  }
  tasks.forEach(task => task.addEventListener('change', update))
  progress.querySelector('button').addEventListener('click', () => {
    tasks.forEach(task => { task.checked = false })
    update()
  })
  window.addEventListener('pageshow', update)
  update()
  progress.hidden = total.hidden = false
})()
