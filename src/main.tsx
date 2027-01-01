import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// First, so that each page's own styles can refine it.
import './ui/base.css'
import App from './App.tsx'

const root = document.getElementById('root')
if (!root) throw new Error('Missing root element')
createRoot(root).render(<StrictMode><App /></StrictMode>)
