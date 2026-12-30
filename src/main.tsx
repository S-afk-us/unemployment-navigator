import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { listenForAndroidBack } from './utils/androidBack'
import { deletePlanPdf } from './utils/planPdf'
import { isPhoneApp } from './utils/platform'
import { loadPersistedState } from './utils/storage'

if (isPhoneApp) listenForAndroidBack()
void deletePlanPdf()

void loadPersistedState().then((saved) =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App saved={saved} />
    </StrictMode>,
  ),
)
