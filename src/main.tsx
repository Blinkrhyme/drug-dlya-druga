import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { App } from './app/App'
import { DemoProvider } from './demo/DemoProvider'
import { BusinessProvider } from './app/BusinessProvider'
import './ui/base.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <DemoProvider>
        <BusinessProvider>
          <App />
        </BusinessProvider>
      </DemoProvider>
    </HashRouter>
  </StrictMode>,
)
