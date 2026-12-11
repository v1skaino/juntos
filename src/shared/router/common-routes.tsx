import { Navigate, Route } from 'react-router-dom'
import { LoginPage } from '@/app/common/login/page'

// Rotas públicas (sessão deslogada): só o login por enquanto.
const commonRoutes = (
  <>
    <Route path="/" element={<LoginPage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </>
)

export { commonRoutes }
