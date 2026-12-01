import React from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { ConfigMissing } from './components/ConfigMissing'
import { supabaseConfig } from './lib/supabase'

const root = createRoot(document.getElementById('root'))

root.render(
  <React.StrictMode>
    {supabaseConfig.isConfigured ? (
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    ) : (
      <ConfigMissing />
    )}
  </React.StrictMode>,
)
