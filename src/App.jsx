import { AuthProvider } from './context/AuthContext.jsx';
import AppRoutes from './app/AppRoutes.jsx';

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
