import { useEffect, useRef } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { CartProvider } from './context/CartContext.jsx';
import { ExperimentProvider, useExperiment } from './context/ExperimentContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { Navbar } from './components/layout/Navbar.jsx';
import { Footer } from './components/layout/Footer.jsx';
import { ProtectedRoute } from './components/layout/ProtectedRoute.jsx';
import { CartDrawer } from './components/storefront/CartDrawer.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { ProductsPage } from './pages/ProductsPage.jsx';
import { ProductDetailPage } from './pages/ProductDetailPage.jsx';
import { CartPage } from './pages/CartPage.jsx';
import { CheckoutPage } from './pages/CheckoutPage.jsx';
import { OrderSuccessPage } from './pages/OrderSuccessPage.jsx';
import { AdminLoginPage } from './pages/AdminLoginPage.jsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.jsx';
import { trackEvent } from './services/analyticsService.js';
import { generateUuid } from './utils/identity.js';

export function AppRoutes() {
  const { visitorId, sessionId, experimentKey, variant, loading } = useExperiment();
  const location = useLocation();
  const lastViewKeyRef = useRef('');

  const experimentBadge = loading
    ? null
    : variant === 'checkout_b'
      ? 'Experiment: Checkout B'
      : 'Experiment: Checkout A';

  // Track page_view once per route navigation (StrictMode-safe)
  useEffect(() => {
    if (loading) return;
    const viewSignature = `${sessionId}:${location.pathname}`;
    if (lastViewKeyRef.current === viewSignature) return;

    const timer = window.setTimeout(() => {
      lastViewKeyRef.current = viewSignature;
      trackEvent({
        idempotency_key: `page_view:${sessionId}:${location.pathname}`,
        event_name: 'page_view',
        visitor_id: visitorId,
        session_id: sessionId,
        experiment_key: experimentKey,
        variant,
        page_path: location.pathname
      });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loading, location.pathname, visitorId, sessionId, experimentKey, variant]);

  const handleProductView = (product) => {
    trackEvent({
      idempotency_key: `product_view:${sessionId}:${product.id}`,
      event_name: 'product_view',
      visitor_id: visitorId,
      session_id: sessionId,
      experiment_key: experimentKey,
      variant,
      product_id: product.id,
      page_path: `/products/${product.slug}`,
      metadata: { category: product.category, price_cents: product.price_cents }
    });
  };

  const handleAddToCart = (product, quantity = 1) => {
    trackEvent({
      idempotency_key: `add_to_cart:${generateUuid()}`,
      event_name: 'add_to_cart',
      visitor_id: visitorId,
      session_id: sessionId,
      experiment_key: experimentKey,
      variant,
      product_id: product.id,
      page_path: location.pathname,
      metadata: { quantity, price_cents: product.price_cents }
    });
  };

  return (
    <div className="app-shell">
      <Navbar experimentBadge={experimentBadge} />
      <CartDrawer />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<HomePage onAddToCart={handleAddToCart} />} />
          <Route path="/products" element={<ProductsPage onAddToCart={handleAddToCart} />} />
          <Route
            path="/products/:slugOrId"
            element={<ProductDetailPage onProductView={handleProductView} onAddToCart={handleAddToCart} />}
          />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-success" element={<OrderSuccessPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<HomePage onAddToCart={handleAddToCart} />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ExperimentProvider>
          <CartProvider>
            <AppRoutes />
          </CartProvider>
        </ExperimentProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
