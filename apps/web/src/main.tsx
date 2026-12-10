import './styles/index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'

import { router } from '@/app/router'
import { UpdatePrompt } from '@/app/update-prompt'
import { AuthProvider } from '@/features/auth/auth-context'
import { LockGate } from '@/features/lock/lock-gate'
import { PreferencesProvider } from '@/features/preferences/preferences-context'
import { CloudSync } from '@/features/sync/cloud-sync'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PreferencesProvider>
      <AuthProvider>
        <CloudSync>
          <LockGate>
            <RouterProvider router={router} />
            <UpdatePrompt />
          </LockGate>
        </CloudSync>
      </AuthProvider>
    </PreferencesProvider>
  </StrictMode>,
)

// Abertura animada (index.html): fica pelo menos ~1,2 s desde o início e some com um fade.
const splash = document.getElementById('lume-splash')
if (splash) {
  const min = navigator.webdriver ? 0 : 1200
  setTimeout(() => {
    splash.classList.add('out')
    setTimeout(() => splash.remove(), 500)
  }, Math.max(0, min - performance.now()))
}
