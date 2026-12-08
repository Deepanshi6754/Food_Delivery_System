import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchNotifications = createAsyncThunk(
  'notifications/fetchNotifications',
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await api.get('/notifications', { params });
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Failed to fetch notifications');
    }
  }
);

export const fetchNotificationPreferences = createAsyncThunk(
  'notifications/fetchPreferences',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get('/notifications/preferences');
      return res.data.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Failed to load notification preferences');
    }
  }
);

export const updateNotificationPreferences = createAsyncThunk(
  'notifications/updatePreferences',
  async (preferences, { rejectWithValue }) => {
    try {
      const res = await api.put('/notifications/preferences', preferences);
      return res.data.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Failed to update notification preferences');
    }
  }
);

export const markAsRead = createAsyncThunk(
  'notifications/markAsRead',
  async (id, { rejectWithValue }) => {
    try {
      const res = await api.put(`/notifications/${id}/read`);
      return res.data.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Failed to mark notification as read');
    }
  }
);

export const markAllAsRead = createAsyncThunk(
  'notifications/markAllAsRead',
  async (_, { rejectWithValue }) => {
    try {
      await api.put('/notifications/read-all');
      return true;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Failed to mark notifications as read');
    }
  }
);

const notificationSlice = createSlice({
  name: 'notifications',
  initialState: {
    notifications: [],
    unreadCount: 0,
    loading: false,
    error: null,
    pagination: { page: 1, limit: 20, total: 0, pages: 0 },
    activeCategory: 'all',
    preferences: { promotionalConsent: false, promotionalEnabled: false },
    preferencesLoading: false,
    preferencesError: null,
    actionError: null
  },
  reducers: {
    clearNotificationActionError: (state) => {
      state.actionError = null;
    },
    resetNotifications: () => ({
      notifications: [],
      unreadCount: 0,
      loading: false,
      error: null,
      pagination: { page: 1, limit: 20, total: 0, pages: 0 },
      activeCategory: 'all',
      preferences: { promotionalConsent: false, promotionalEnabled: false },
      preferencesLoading: false,
      preferencesError: null,
      actionError: null
    }),
    addSocketNotification: (state, action) => {
      const exists = state.notifications.some(
        (notification) =>
          notification._id === action.payload._id ||
          (action.payload.eventKey && notification.eventKey === action.payload.eventKey)
      );
      if (!exists) {
        if (!action.payload.isRead) state.unreadCount += 1;
        if (state.activeCategory === 'all' || action.payload.type === state.activeCategory) {
          if (state.pagination.page === 1) state.notifications.unshift(action.payload);
          state.pagination.total += 1;
        }
      }
    },
    applySocketRead: (state, action) => {
      if (action.payload.all) {
        state.notifications.forEach((notification) => {
          notification.isRead = true;
        });
        state.unreadCount = 0;
        return;
      }
      const notification = state.notifications.find(
        (item) => item._id === action.payload.notificationId
      );
      if (notification && !notification.isRead) {
        notification.isRead = true;
        state.unreadCount = Math.max(0, state.unreadCount - 1);
      }
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.loading = false;
        state.notifications = action.payload.data || [];
        state.unreadCount = action.payload.unreadCount || 0;
        state.pagination = action.payload.pagination || state.pagination;
        state.activeCategory = action.meta.arg?.category || 'all';
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Failed to fetch notifications';
      })
      .addCase(fetchNotificationPreferences.pending, (state) => {
        state.preferencesLoading = true;
        state.preferencesError = null;
      })
      .addCase(fetchNotificationPreferences.fulfilled, (state, action) => {
        state.preferencesLoading = false;
        state.preferences = action.payload || state.preferences;
      })
      .addCase(fetchNotificationPreferences.rejected, (state, action) => {
        state.preferencesLoading = false;
        state.preferencesError = action.payload || 'Failed to load notification preferences';
      })
      .addCase(updateNotificationPreferences.fulfilled, (state, action) => {
        state.preferences = action.payload;
        state.preferencesError = null;
      })
      .addCase(updateNotificationPreferences.rejected, (state, action) => {
        state.preferencesError = action.payload || 'Failed to update notification preferences';
      })
      .addCase(markAsRead.fulfilled, (state, action) => {
        state.actionError = null;
        const item = state.notifications.find((n) => n._id === action.payload._id);
        if (item && !item.isRead) {
          item.isRead = true;
          state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
      })
      .addCase(markAsRead.rejected, (state, action) => {
        state.actionError = action.payload || 'Failed to mark notification as read';
      })
      .addCase(markAllAsRead.fulfilled, (state) => {
        state.actionError = null;
        state.notifications.forEach((n) => {
          n.isRead = true;
        });
        state.unreadCount = 0;
      })
      .addCase(markAllAsRead.rejected, (state, action) => {
        state.actionError = action.payload || 'Failed to mark notifications as read';
      });
  }
});

export const {
  resetNotifications,
  clearNotificationActionError,
  addSocketNotification,
  applySocketRead
} = notificationSlice.actions;
export default notificationSlice.reducer;

