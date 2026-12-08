import { io } from 'socket.io-client';

const SOCKET_URL = 'http://localhost:5000';

let socket = null;

export const getSocket = () => {
  const token =
    localStorage.getItem('token') ||
    localStorage.getItem('owner_token') ||
    localStorage.getItem('rider_token') ||
    localStorage.getItem('admin_token');

  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      auth: token ? { token } : {}
    });

  }

  socket.auth = token ? { token } : {};
  if (socket.data?.authToken !== token) {
    socket.data = { ...(socket.data || {}), authToken: token };
    if (socket.connected) {
      socket.disconnect();
    }
    socket.connect();
  }
  return socket;
};

export const joinUserRoom = (userId) => {
  const s = getSocket();
  if (s && userId) {
    s.emit('join_user_room', userId);
  }
};

export const joinOrderRoom = (orderId) => {
  const s = getSocket();
  if (s && orderId) {
    s.emit('join_order_room', orderId);
  }
};

export const leaveOrderRoom = (orderId) => {
  const s = getSocket();
  if (s && orderId) {
    s.emit('leave_order_room', orderId);
  }
};

