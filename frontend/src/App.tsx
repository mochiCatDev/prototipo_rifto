import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { HomePage } from "./pages/HomePage";
import { ReceiptPage } from "./pages/ReceiptPage";
import { LoginPage } from "./pages/LoginPage";
import { AdminPage } from "./pages/AdminPage";

export function App() {
  const handleBuyNow = () => {
    window.dispatchEvent(new Event("show-toast"));
  };

  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app-shell">
          <Navbar onBuyNow={handleBuyNow} />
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
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
