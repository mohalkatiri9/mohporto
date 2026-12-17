(() => {
  const progress = document.querySelector('#check-progress')
  const tasks = [...progress.closest('article').querySelectorAll('input[type="checkbox"]')]
  function update() {
    const count = tasks.filter(task => task.checked).length
    progress.querySelector('output').textContent = count + ' dari ' + tasks.length + ' sudah dicek'
  }
  tasks.forEach(task => task.addEventListener('change', update))
  progress.querySelector('button').addEventListener('click', () => {
    tasks.forEach(task => { task.checked = false })
    update()
  })
  window.addEventListener('pageshow', update)
  update()
  progress.hidden = false
})()
