import './styles/index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'

import { router } from '@/app/router'
import { UpdatePrompt } from '@/app/update-prompt'
import { PreferencesProvider } from '@/features/preferences/preferences-context'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PreferencesProvider>
      <RouterProvider router={router} />
      <UpdatePrompt />
    </PreferencesProvider>
  </StrictMode>,
)
