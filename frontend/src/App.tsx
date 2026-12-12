import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { HomePage } from "./pages/HomePage";
import { ReceiptPage } from "./pages/ReceiptPage";
import { LoginPage } from "./pages/LoginPage";
import { AdminPage } from "./pages/AdminPage";

function AppLayout() {
  const location = useLocation();
  const isAdminArea = location.pathname.startsWith("/admin");

  const handleBuyNow = () => {
    window.dispatchEvent(new Event("show-toast"));
  };

  return (
    <div className="app-shell">
      {!isAdminArea && <Navbar onBuyNow={handleBuyNow} />}
      <main className="app-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/comprobante" element={<ReceiptPage />} />
          <Route path="/comprobante/:code" element={<ReceiptPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!isAdminArea && <Footer />}
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppLayout />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
