import { useState, useEffect } from 'react';
import './app.module.css';

interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
}

interface CartItem extends Product {
  quantity: number;
}

export function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [payment, setPayment] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('http://localhost:3000/api/products')
      .then(r => r.json())
      .then(setProducts)
      .finally(() => setLoading(false));
  }, []);

  const addToCart = (p: Product) => {
    const existing = cart.find(c => c.id === p.id);
    if (existing) {
      setCart(cart.map(c => c.id === p.id ? {...c, quantity: c.quantity + 1} : c));
    } else {
      setCart([...cart, {...p, quantity: 1}]);
    }
  };

  const total = cart.reduce((sum, c) => sum + c.price * c.quantity, 0);

  if (loading) return <div>Loading...</div>;

  return (
    <div style={{padding: 20, fontFamily: 'sans-serif'}}>
      <h1>Shop</h1>

      <h2>Products</h2>
      <table style={{width: '100%', borderCollapse: 'collapse'}}>
        <thead>
          <tr style={{borderBottom: '2px solid #ccc'}}>
            <th style={{textAlign: 'left', padding: 10}}>Name</th>
            <th style={{textAlign: 'right', padding: 10}}>Price</th>
            <th style={{textAlign: 'right', padding: 10}}>Stock</th>
            <th style={{padding: 10}}></th>
          </tr>
        </thead>
        <tbody>
          {products.map(p => (
            <tr key={p.id} style={{borderBottom: '1px solid #eee'}}>
              <td style={{padding: 10}}>{p.name}</td>
              <td style={{textAlign: 'right', padding: 10}}>${p.price.toFixed(2)}</td>
              <td style={{textAlign: 'right', padding: 10}}>{p.stock}</td>
              <td style={{padding: 10}}>
                <button onClick={() => addToCart(p)} disabled={p.stock === 0}>
                  Add to Cart
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Cart ({cart.length})</h2>
      {cart.length === 0 ? (
        <p>Empty</p>
      ) : (
        <>
          <table style={{width: '100%', borderCollapse: 'collapse', marginBottom: 20}}>
            <thead>
              <tr style={{borderBottom: '2px solid #ccc'}}>
                <th style={{textAlign: 'left', padding: 10}}>Item</th>
                <th style={{textAlign: 'right', padding: 10}}>Qty</th>
                <th style={{textAlign: 'right', padding: 10}}>Price</th>
                <th style={{textAlign: 'right', padding: 10}}>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {cart.map(c => (
                <tr key={c.id} style={{borderBottom: '1px solid #eee'}}>
                  <td style={{padding: 10}}>{c.name}</td>
                  <td style={{textAlign: 'right', padding: 10}}>{c.quantity}</td>
                  <td style={{textAlign: 'right', padding: 10}}>${c.price.toFixed(2)}</td>
                  <td style={{textAlign: 'right', padding: 10}}>${(c.price * c.quantity).toFixed(2)}</td>
                </tr>
              ))}
              <tr style={{fontWeight: 'bold', borderTop: '2px solid #ccc'}}>
                <td colSpan={3} style={{textAlign: 'right', padding: 10}}>Total:</td>
                <td style={{textAlign: 'right', padding: 10}}>${total.toFixed(2)}</td>
              </tr>
            </tbody>
          </table>

          <h3>Payment</h3>
          <select
            value={payment}
            onChange={e => setPayment(e.target.value)}
            style={{padding: 8, fontSize: 16, width: 200}}
          >
            <option value="">Select payment method</option>
            <option value="paypal">PayPal</option>
            <option value="stripe">Stripe</option>
            <option value="visa">Visa</option>
          </select>

          {payment && (
            <button
              style={{marginLeft: 10, padding: 8, fontSize: 16}}
              onClick={() => alert(`Processing payment via ${payment}`)}
            >
              Pay ${total.toFixed(2)}
            </button>
          )}
        </>
      )}
    </div>
  );
}

export default App;
