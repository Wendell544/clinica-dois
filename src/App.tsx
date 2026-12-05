import { Suspense, lazy } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { Toaster } from '@/components/ui/lazy-toaster'
import { PageLoader } from '@/components/layout/PageLoader'
import { SiteLayout } from '@/site/layout/SiteLayout'
import { AboutPage, BookingPage, ContactPage, PrivacyPage, ServicesPage } from '@/site/routes'
import Home from '@/pages/Home'
import NotFound from '@/pages/NotFound'

const AdminRoutes = lazy(() => import('@/admin/AdminRoutes'))

/** "/" na Vercel/Netlify/domínio próprio · "/nome-do-repositorio" no GitHub Pages */
const ROUTER_BASENAME = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/'

export default function App() {
  return (
    <BrowserRouter basename={ROUTER_BASENAME}>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<Home />} />
          <Route path="servicos" element={<ServicesPage />} />
          <Route path="sobre" element={<AboutPage />} />
          <Route path="contato" element={<ContactPage />} />
          <Route path="agendar" element={<BookingPage />} />
          <Route path="privacidade" element={<PrivacyPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route
          path="admin/*"
          element={
            <Suspense fallback={<PageLoader label="Abrindo o painel…" />}>
              <AdminRoutes />
            </Suspense>
          }
        />
      </Routes>
      <Toaster />
    </BrowserRouter>
  )
}
