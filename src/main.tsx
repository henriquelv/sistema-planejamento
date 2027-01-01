import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/red-hat-display'
import '@fontsource-variable/red-hat-text'
import './index.css'
import './estrutura.css'
import './barra.css'
import App from './App.tsx'
import { Barreira } from './ui/Barreira.tsx'

createRoot(document.getElementById('root')!).render(<StrictMode><Barreira><App /></Barreira></StrictMode>)
