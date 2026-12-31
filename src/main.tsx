import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { Barreira } from './ui/Barreira.tsx'

createRoot(document.getElementById('root')!).render(<StrictMode><Barreira><App /></Barreira></StrictMode>)
