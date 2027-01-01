import '@fontsource-variable/bricolage-grotesque/wdth.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import './lib/install'
import { setIdle, updateNow } from './pwa'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App onIdleChange={setIdle} onRequestUpdate={() => void updateNow()} />
  </StrictMode>,
)
