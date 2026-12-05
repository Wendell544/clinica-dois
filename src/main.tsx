import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fontes auto-hospedadas (sem Google Fonts: melhor para a LGPD e para o desempenho).
// Variáveis: um arquivo por família cobre todos os pesos; o navegador baixa só o
// subconjunto de caracteres usado (o "latin" cobre todos os acentos do português).
import '@fontsource-variable/playfair-display/wght.css'
import '@fontsource-variable/playfair-display/wght-italic.css'
import '@fontsource-variable/montserrat/wght.css'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
