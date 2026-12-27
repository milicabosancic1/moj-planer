import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/figtree'
import '@fontsource-variable/gabarito'
import './styles.css'
import { Root } from './Root'

createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>)
