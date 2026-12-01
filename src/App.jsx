import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { ProtectedRoute } from './routes/ProtectedRoute'
import { Loading } from './components/ui/Feedback'
import { ALL_ROLES, ROLES } from './lib/constants'

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const ProductsPage = lazy(() => import('./pages/ProductsPage').then((m) => ({ default: m.ProductsPage })))
const TablesPage = lazy(() => import('./pages/TablesPage').then((m) => ({ default: m.TablesPage })))
const OrdersPage = lazy(() => import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage })))
const KitchenPage = lazy(() => import('./pages/KitchenPage').then((m) => ({ default: m.KitchenPage })))
const QueuePage = lazy(() => import('./pages/QueuePage').then((m) => ({ default: m.QueuePage })))
const PublicQueuePage = lazy(() => import('./pages/PublicQueuePage').then((m) => ({ default: m.PublicQueuePage })))
const ChatPage = lazy(() => import('./pages/ChatPage').then((m) => ({ default: m.ChatPage })))
const UsersPage = lazy(() => import('./pages/UsersPage').then((m) => ({ default: m.UsersPage })))
const PaymentsPage = lazy(() => import('./pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage })))
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })))
const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })))
const RegisterPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.RegisterPage })))
const NotFoundPage = lazy(() => import('./pages/StaticPages').then((m) => ({ default: m.NotFoundPage })))
const UnauthorizedPage = lazy(() => import('./pages/StaticPages').then((m) => ({ default: m.UnauthorizedPage })))

function Guard({ roles, children }) {
  return <ProtectedRoute allowedRoles={roles}>{children}</ProtectedRoute>
}

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><Loading label="Cargando módulo…" /></div>}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registro" element={<RegisterPage />} />
          <Route path="/turnos-publicos" element={<PublicQueuePage />} />
          <Route path="/sin-permiso" element={<UnauthorizedPage />} />

          <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            <Route index element={<DashboardPage />} />
            <Route path="/" element={<DashboardPage />} />

            <Route path="/pedidos" element={<Guard roles={[ROLES.ADMIN, ROLES.CASHIER, ROLES.WAITER]}><OrdersPage /></Guard>} />
            <Route path="/productos" element={<Guard roles={[ROLES.ADMIN, ROLES.CASHIER]}><ProductsPage /></Guard>} />
            <Route path="/mesas" element={<Guard roles={[ROLES.ADMIN, ROLES.WAITER]}><TablesPage /></Guard>} />
            <Route path="/cocina" element={<Guard roles={[ROLES.ADMIN, ROLES.COOK]}><KitchenPage /></Guard>} />
            <Route path="/colas" element={<Guard roles={[ROLES.ADMIN, ROLES.CASHIER, ROLES.WAITER]}><QueuePage /></Guard>} />
            <Route path="/chat" element={<Guard roles={ALL_ROLES}><ChatPage /></Guard>} />
            <Route path="/pagos" element={<Guard roles={[ROLES.ADMIN, ROLES.CASHIER]}><PaymentsPage /></Guard>} />
            <Route path="/reportes" element={<Guard roles={[ROLES.ADMIN, ROLES.CASHIER]}><ReportsPage /></Guard>} />
            <Route path="/usuarios" element={<Guard roles={[ROLES.ADMIN]}><UsersPage /></Guard>} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          <Route path="/404" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
