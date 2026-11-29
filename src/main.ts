import { createApp } from 'vue'
import App from './App.vue'
import './styles/global.css'

const app = createApp(App)

// Pointer clicks drop focus so a later physical Enter submits the guess instead of
// re-pressing the button. Keyboard activation (detail === 0) keeps focus in place.
app.directive('blur-on-click', {
  mounted(el: HTMLElement) {
    el.addEventListener('click', (e) => {
      if (e.detail > 0) el.blur()
    })
  },
})

app.mount('#app')
