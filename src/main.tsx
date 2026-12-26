import { connectAndroid } from './android'
import { authClient } from './auth/client'
import { authStore } from './auth/store'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

async function initializeNative(){
  try { await connectAndroid(authClient, authStore.verify) }
  catch { document.documentElement.dataset.nativeStatus = 'unavailable' }
}
void initializeNative()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
