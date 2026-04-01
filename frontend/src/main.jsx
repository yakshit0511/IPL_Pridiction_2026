import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: 'rgba(5, 8, 15, 0.95)',
              color: '#f0f0f0',
              border: '1px solid rgba(255, 215, 0, 0.2)',
              borderRadius: '12px',
              backdropFilter: 'blur(16px)',
            },
          }}
        />
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)
