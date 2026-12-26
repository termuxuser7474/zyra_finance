import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ToastProvider } from './context/ToastContext'
import './index.css'
import './components/ui/ModuleStyles.css'
import App from './App.jsx'

// Apply saved theme immediately to prevent light/dark flash on initial load
try {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'dark') {
    document.body.setAttribute('data-theme', 'dark');
  } else if (savedTheme === 'light') {
    document.body.removeAttribute('data-theme');
  }
} catch {
  // Ignore storage access errors in restricted browsing modes
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <App />
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)
