import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { ProtectedRoute } from './routes/ProtectedRoute'
import { Loading } from './components/ui/Feedback'
import { ALL_ROLES, ROLES } from './lib/constants'

const page = (path, name) => lazy(() => import(path).then((module) => ({ default: module[name] })))

const DashboardPage = page('./pages/DashboardPage', 'DashboardPage')
const ProductsPage = page('./pages/ProductsPage', 'ProductsPage')
const TablesPage = page('./pages/TablesPage', 'TablesPage')
const OrdersPage = page('./pages/OrdersPage', 'OrdersPage')
const KitchenPage = page('./pages/KitchenPage', 'KitchenPage')
const QueuePage = page('./pages/QueuePage', 'QueuePage')
const PublicQueuePage = page('./pages/PublicQueuePage', 'PublicQueuePage')
const ChatPage = page('./pages/ChatPage', 'ChatPage')
const UsersPage = page('./pages/UsersPage', 'UsersPage')
const PaymentsPage = page('./pages/PaymentsPage', 'PaymentsPage')
const ReportsPage = page('./pages/ReportsPage', 'ReportsPage')
const LoginPage = page('./pages/AuthPages', 'LoginPage')
const RegisterPage = page('./pages/AuthPages', 'RegisterPage')
const NotFoundPage = page('./pages/StaticPages', 'NotFoundPage')
const UnauthorizedPage = page('./pages/StaticPages', 'UnauthorizedPage')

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
