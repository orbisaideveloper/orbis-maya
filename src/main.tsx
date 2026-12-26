import { connectAndroid } from './android'
import { authClient } from './auth/client'
import { authStore } from './auth/store'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const nativeInitialization = connectAndroid(authClient, authStore.verify)
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

try { await nativeInitialization }
catch { document.documentElement.dataset.nativeStatus = 'unavailable' }
