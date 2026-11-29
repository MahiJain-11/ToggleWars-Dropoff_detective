import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useCart } from '../../context/CartContext.jsx';

export function Navbar({ experimentBadge }) {
  const { summary, openDrawer } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand-logo" onClick={() => setMobileOpen(false)}>
          <span className="brand-mark" aria-hidden="true">A</span>
          <span>Aether Store</span>
        </Link>

        <nav className="nav-links" aria-label="Primary Navigation">
          <NavLink to="/" end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            Home
          </NavLink>
          <NavLink to="/products" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            Catalog
          </NavLink>
          <NavLink to="/cart" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            Cart ({summary.item_count})
          </NavLink>
          <NavLink to="/admin" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            Admin Analytics
          </NavLink>
        </nav>

        <div className="nav-actions">
          {experimentBadge && (
            <span className="badge badge-primary navbar-exp-badge" title="Assigned Checkout Experiment Group">
              {experimentBadge}
            </span>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={openDrawer}
            aria-label={`Open shopping cart with ${summary.item_count} items`}
          >
            Cart ({summary.item_count})
          </button>
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="mobile-nav-panel" aria-label="Mobile Navigation">
          <NavLink to="/" end className="nav-link" onClick={() => setMobileOpen(false)}>
            Home
          </NavLink>
          <NavLink to="/products" className="nav-link" onClick={() => setMobileOpen(false)}>
            Catalog
          </NavLink>
          <NavLink to="/cart" className="nav-link" onClick={() => setMobileOpen(false)}>
            Cart ({summary.item_count})
          </NavLink>
          <NavLink to="/admin" className="nav-link" onClick={() => setMobileOpen(false)}>
            Admin Analytics
          </NavLink>
        </nav>
      )}
    </header>
  );
}
