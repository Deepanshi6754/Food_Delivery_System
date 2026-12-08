import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Heart,
  LoaderCircle,
  MessageCircle,
  Package,
  RefreshCw,
  Tag,
  UserRound
} from 'lucide-react';
import {
  fetchNotificationPreferences,
  fetchNotifications,
  markAllAsRead,
  markAsRead,
  updateNotificationPreferences
} from '../../features/notifications/notificationSlice';
import './notifications.css';

const categories = [
  ['all', 'All'],
  ['order', 'Orders'],
  ['payment', 'Payments'],
  ['refund', 'Refunds'],
  ['offer', 'Offers'],
  ['account', 'Account'],
  ['review', 'Reviews'],
  ['support', 'Support'],
  ['system', 'Updates']
];

const icons = {
  order: Package,
  payment: CreditCard,
  refund: CreditCard,
  offer: Tag,
  account: UserRound,
  review: Heart,
  support: MessageCircle,
  system: Bell
};

const formatRelativeTime = (date) => {
  const seconds = Math.round((new Date(date).getTime() - Date.now()) / 1000);
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60]
  ];
  const unit = units.find(([, size]) => Math.abs(seconds) >= size);
  return unit
    ? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(
      Math.round(seconds / unit[1]),
      unit[0]
    )
    : 'just now';
};

export default function NotificationsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    loading,
    error,
    pagination,
    preferences,
    preferencesLoading,
    preferencesError,
    actionError
  } = useSelector((state) => state.notifications);
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);

  useEffect(() => {
    dispatch(fetchNotifications({ page, limit: 20, category }));
  }, [dispatch, page, category]);

  useEffect(() => {
    dispatch(fetchNotificationPreferences());
  }, [dispatch]);

  const openNotification = (notification) => {
    if (!notification.isRead) dispatch(markAsRead(notification._id));
    navigate(notification.link || '/my-orders');
  };

  const togglePromotions = (enabled) => {
    dispatch(updateNotificationPreferences({
      promotionalConsent: enabled,
      promotionalEnabled: enabled
    }));
  };

  const IconForType = ({ type }) => {
    const Icon = icons[type] || Bell;
    return <Icon size={19} aria-hidden="true" />;
  };

  return (
    <section className="notifications-page container">
      <header className="notifications-heading">
        <div>
          <p className="notifications-eyebrow">YOUR FOODDELIGHT UPDATES</p>
          <h1>Notifications</h1>
          <p>Order, payment, account and support updates in one place.</p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            className="notifications-mark-all"
            onClick={() => dispatch(markAllAsRead())}
          >
            <CheckCheck size={17} /> Mark all as read
          </button>
        )}
      </header>

      <div className="notifications-consent">
        <div>
          <strong>Promotional notifications</strong>
          <p>Offers are separate from order updates and are off unless you opt in.</p>
        </div>
        {preferencesError && (
          <p className="notifications-preference-error" role="alert">{preferencesError}</p>
        )}
        {actionError && (
          <p className="notifications-preference-error" role="alert">{actionError}</p>
        )}
        <label className="notifications-switch">
          <input
            type="checkbox"
            checked={preferences.promotionalConsent && preferences.promotionalEnabled}
            disabled={preferencesLoading}
            onChange={(event) => togglePromotions(event.target.checked)}
          />
          <span>Receive offers</span>
        </label>
      </div>

      <nav className="notifications-filters" aria-label="Notification categories">
        {categories.map(([value, label]) => (
          <button
            type="button"
            key={value}
            className={category === value ? 'active' : ''}
            aria-pressed={category === value}
            onClick={() => {
              setCategory(value);
              setPage(1);
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className="notifications-list" aria-live="polite">
        {loading ? (
          <div className="notifications-state">
            <LoaderCircle className="notifications-spinner" size={28} />
            <span>Loading your notifications…</span>
          </div>
        ) : error ? (
          <div className="notifications-state notifications-error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => dispatch(fetchNotifications({ page, limit: 20, category }))}
            >
              <RefreshCw size={16} /> Try again
            </button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="notifications-state">
            <Bell size={30} />
            <strong>No notifications yet</strong>
            <span>We’ll show updates here when something changes.</span>
          </div>
        ) : (
          notifications.map((notification) => (
            <button
              type="button"
              key={notification._id}
              className={`notifications-row ${notification.isRead ? '' : 'unread'}`}
              onClick={() => openNotification(notification)}
            >
              <span className={`notifications-icon ${notification.type || 'system'}`}>
                <IconForType type={notification.type} />
              </span>
              <span className="notifications-copy">
                <span className="notifications-title">{notification.title}</span>
                <span className="notifications-message">{notification.message}</span>
              </span>
              <span className="notifications-meta">
                <time dateTime={notification.createdAt}>
                  {formatRelativeTime(notification.createdAt)}
                </time>
                {!notification.isRead && <span className="notifications-unread-dot" />}
              </span>
            </button>
          ))
        )}
      </div>

      {!loading && !error && pagination.pages > 1 && (
        <div className="notifications-pagination">
          <span>
            Page {pagination.page} of {pagination.pages}
          </span>
          <div>
            <button
              type="button"
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={page >= pagination.pages}
              onClick={() => setPage((current) => Math.min(pagination.pages, current + 1))}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
