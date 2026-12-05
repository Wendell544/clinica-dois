import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { MotionConfig } from 'framer-motion'
import { AuthProvider } from '@/admin/AuthProvider'
import { RequireAdmin } from '@/admin/RequireAdmin'
import { AdminLayout } from '@/admin/AdminLayout'
import AdminLogin from '@/admin/pages/AdminLogin'

const Agenda = lazy(() => import('@/admin/pages/Agenda'))
const Blocks = lazy(() => import('@/admin/pages/Blocks'))
const Procedures = lazy(() => import('@/admin/pages/Procedures'))
const Patients = lazy(() => import('@/admin/pages/Patients'))
const PatientDetail = lazy(() => import('@/admin/pages/PatientDetail'))
const Reports = lazy(() => import('@/admin/pages/Reports'))
const Schedule = lazy(() => import('@/admin/pages/Schedule'))
const Comandas = lazy(() => import('@/admin/pages/Comandas'))
const ComandaEditor = lazy(() => import('@/admin/pages/ComandaEditor'))
const ComandaPrint = lazy(() => import('@/admin/pages/ComandaPrint'))

/** Rotas do painel administrativo (/admin/*), carregadas sob demanda. */
export default function AdminRoutes() {
  return (
    // O framer-motion fica só no painel (o site público usa GSAP); respeita "reduzir movimento"
    <MotionConfig reducedMotion="user">
    <AuthProvider>
      <Routes>
        <Route path="login" element={<AdminLogin />} />
        <Route element={<RequireAdmin />}>
          <Route path="comandas/:id/imprimir" element={<ComandaPrint />} />
          <Route element={<AdminLayout />}>
            <Route index element={<Agenda />} />
            <Route path="pacientes" element={<Patients />} />
            <Route path="pacientes/:id" element={<PatientDetail />} />
            <Route path="relatorios" element={<Reports />} />
            <Route path="bloqueios" element={<Blocks />} />
            <Route path="servicos" element={<Procedures />} />
            <Route path="procedimentos" element={<Navigate to="/admin/servicos" replace />} />
            <Route path="horarios" element={<Schedule />} />
            <Route path="comandas" element={<Comandas />} />
            <Route path="comandas/nova" element={<ComandaEditor />} />
            <Route path="comandas/:id" element={<ComandaEditor />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AuthProvider>
    </MotionConfig>
  )
}
