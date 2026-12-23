import { createApp } from 'vue'
import App from './App.vue'
import '@/assets/fonts/fonts.css'
import '@/assets/styles/main.css'
import '@/assets/styles/motion.css'
import { installApplicationServices } from '@/app/bootstrap'

const app = createApp(App)
installApplicationServices(app)
app.mount('#app')
