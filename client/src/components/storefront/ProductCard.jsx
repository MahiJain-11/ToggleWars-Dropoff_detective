import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext.jsx';
import { formatCurrency } from '../../utils/formatters.js';

export function ProductCard({ product, onAddToCart }) {
  const { addItem } = useCart();
  const navigate = useNavigate();

  const handleAdd = () => {
    addItem(product, 1, { openDrawer: true });
    if (onAddToCart) onAddToCart(product, 1);
  };

  const handleBuyNow = () => {
    addItem(product, 1, { openDrawer: false });
    if (onAddToCart) onAddToCart(product, 1);
    navigate('/checkout');
  };

  return (
    <article className="card product-card">
      <Link to={`/products/${product.slug}`} className="product-card-media">
        <img src={product.image_url} alt={product.name} />
      </Link>
      <div className="product-card-body">
        <span className="product-card-category">{product.category}</span>
        <Link to={`/products/${product.slug}`}>
          <h3 className="product-card-title">{product.name}</h3>
        </Link>
        <p className="product-card-desc">{product.short_description}</p>
        <div className="product-card-footer">
          <span className="product-price">{formatCurrency(product.price_cents, product.currency)}</span>
          <span className="badge badge-neutral">★ {product.rating}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.5rem' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleAdd}>
            Add to Cart
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleBuyNow}>
            Buy Now
          </button>
        </div>
      </div>
    </article>
  );
}
