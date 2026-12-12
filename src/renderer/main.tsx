import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ProjectProvider } from './ProjectContext'
import { AlertProvider } from './AlertContext'
import { ConfirmProvider } from './ConfirmContext'
import './App.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AlertProvider>
      <ConfirmProvider>
        <ProjectProvider>
          <App />
        </ProjectProvider>
      </ConfirmProvider>
    </AlertProvider>
  </React.StrictMode>,
)
