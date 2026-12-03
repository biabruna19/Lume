import './styles/index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'

import { router } from '@/app/router'
import { UpdatePrompt } from '@/app/update-prompt'
import { AuthProvider } from '@/features/auth/auth-context'
import { PreferencesProvider } from '@/features/preferences/preferences-context'
import { CloudSync } from '@/features/sync/cloud-sync'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PreferencesProvider>
      <AuthProvider>
        <CloudSync>
          <RouterProvider router={router} />
          <UpdatePrompt />
        </CloudSync>
      </AuthProvider>
    </PreferencesProvider>
  </StrictMode>,
)
