import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="footer">
      <div
        className="container"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem'
        }}
      >
        <div>
          <strong>Aether Commerce</strong> &mdash; Full-Stack E-Commerce A/B Testing &amp; Analytics Platform (Demo Storefront)
        </div>
        <div style={{ display: 'flex', gap: '1.25rem' }}>
          <Link to="/products">Catalog</Link>
          <Link to="/cart">Cart</Link>
          <Link to="/admin">Admin Dashboard</Link>
        </div>
      </div>
    </footer>
  );
}
