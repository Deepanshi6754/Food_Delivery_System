import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Printer, ReceiptText } from 'lucide-react';
import api from '../../services/api';
import './receipt.css';

export default function OrderReceiptPage() {
  const { orderId } = useParams();
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.get(`/orders/${orderId}/receipt`)
      .then(({ data }) => {
        if (active) setReceipt(data.data);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Unable to load payment receipt.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  if (loading) return <div className="receipt-state">Loading your receipt…</div>;
  if (error || !receipt) {
    return (
      <div className="receipt-state">
        <p>{error || 'Receipt not available.'}</p>
        <Link to="/my-orders">Back to My Orders</Link>
      </div>
    );
  }

  const { order, payment } = receipt;
  return (
    <main className="receipt-page">
      <article className="receipt-card">
        <header className="receipt-header">
          <div className="receipt-brand"><ReceiptText size={22} /> FoodDelight</div>
          <button type="button" onClick={() => window.print()}><Printer size={16} /> Print</button>
        </header>
        <h1>Payment receipt</h1>
        <p className="receipt-success">
          {order.payment.status === 'refunded' ? 'Payment refunded' : 'Payment completed'}
        </p>
        <dl className="receipt-details">
          <div><dt>Order</dt><dd>#{order.orderNumber}</dd></div>
          <div><dt>Restaurant</dt><dd>{order.restaurant.name}</dd></div>
          <div><dt>Payment date</dt><dd>{new Date(payment.updatedAt).toLocaleString()}</dd></div>
          <div><dt>Payment method</dt><dd>{payment.method === 'cod' ? 'Cash on delivery' : 'Razorpay'}</dd></div>
          {payment.transactionId && <div><dt>Transaction ID</dt><dd>{payment.transactionId}</dd></div>}
          {payment.razorpayPaymentId && <div><dt>Payment reference</dt><dd>{payment.razorpayPaymentId}</dd></div>}
        </dl>
        <div className="receipt-total">
          <span>Total paid</span>
          <strong>₹{(payment.amount / 100).toFixed(2)}</strong>
        </div>
        <Link className="receipt-order-link" to={`/orders/${order._id}/track`}>View order tracking</Link>
      </article>
    </main>
  );
}
