let io = null;
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const RiderProfile = require('../models/RiderProfile');
const Order = require('../models/Order');
const RiderLocation = require('../models/RiderLocation');
const { verifyJwt } = require('../utils/jwt');

const verifySocketUser = async (socket) => {
  const token = socket.handshake.auth?.token;
  if (!token) return null;

  try {
    const decoded = verifyJwt(token);
    return await User.findById(decoded.id);
  } catch (err) {
    return null;
  }
};

const initSocket = (server) => {
  const { Server } = require('socket.io');
  io = new Server(server, {
    cors: {
      origin: [
        'http://localhost:5173',
        'http://localhost:5174',
        'http://localhost:5175',
        'http://localhost:3000',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:5174',
        'http://127.0.0.1:5175',
        'http://127.0.0.1:3000'
      ],
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      credentials: true
    }
  });

  io.on('connection', async (socket) => {
    const socketUser = await verifySocketUser(socket);
    if (!socketUser) {
      socket.emit('socket_error', { message: 'Authentication required.' });
      socket.disconnect(true);
      return;
    }

    socket.data.user = socketUser;
    socket.join(`user_${socketUser._id.toString()}`);

    if (socketUser.role === 'admin') {
      socket.join('admin_platform');
    }

    // Join a room for a specific user or order
    socket.on('join_user_room', (userId) => {
      if (userId && userId.toString() === socketUser._id.toString()) {
        socket.join(`user_${socketUser._id.toString()}`);
      }
    });

    socket.on('join_restaurant_room', async (restaurantId) => {
      if (!restaurantId) return;
      try {
        const restaurant = await Restaurant.findById(restaurantId);
        if (!restaurant) return;

        const isOwner = restaurant.owner?.toString() === socketUser._id.toString();
        if (isOwner || socketUser.role === 'admin') {
          socket.join(`restaurant_${restaurantId}`);
        }
      } catch (err) {
        socket.emit('socket_error', { message: 'Unable to join restaurant room.' });
      }
    });

    socket.on('leave_restaurant_room', (restaurantId) => {
      if (restaurantId) {
        socket.leave(`restaurant_${restaurantId}`);
      }
    });

    socket.on('join_rider_room', async (riderId) => {
      if (!riderId) return;
      try {
        const profile = await RiderProfile.findOne({ user: riderId });
        if (profile?.user?.toString() === socketUser._id.toString() || socketUser.role === 'admin') {
          socket.join(`rider_${riderId}`);
        }
      } catch (err) {
        socket.emit('socket_error', { message: 'Unable to join rider room.' });
      }
    });

    socket.on('leave_rider_room', (riderId) => {
      if (riderId) {
        socket.leave(`rider_${riderId}`);
      }
    });

    socket.on('rider_location_update', async ({ orderId, riderId, lat, lng, heading, speed }) => {
      if (!orderId) return;
      try {
        const order = await Order.findById(orderId);
        const authorized =
          order &&
          (order.rider?.id?.toString() === socketUser._id.toString() ||
            socketUser.role === 'admin');
        if (!authorized) {
          socket.emit('socket_error', { message: 'Not authorized to update this delivery.' });
          return;
        }
        const latitude = Number(lat);
        const longitude = Number(lng);
        if (
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude) ||
          latitude < -90 ||
          latitude > 90 ||
          longitude < -180 ||
          longitude > 180
        ) {
          socket.emit('socket_error', { message: 'Valid latitude and longitude are required.' });
          return;
        }

        const profile = await RiderProfile.findOne({ user: socketUser._id });
        if (profile) {
          profile.currentLocation = {
            lat: latitude,
            lng: longitude,
            updatedAt: new Date()
          };
          await profile.save();
        }
        await RiderLocation.create({
          rider: socketUser._id,
          order: order._id,
          coordinates: { lat: latitude, lng: longitude },
          heading: Number.isFinite(Number(heading)) ? Number(heading) : 0,
          speed: Number.isFinite(Number(speed)) ? Number(speed) : 0
        });

        io.to(`order_${orderId}`).emit('rider_location_changed', {
          orderId,
          riderId: socketUser._id,
          lat,
          lng,
          heading,
          speed,
          updatedAt: new Date()
        });
        io.to(`order_${orderId}`).emit('delivery:location-updated', {
          orderId,
          riderId: socketUser._id,
          lat,
          lng,
          heading,
          speed,
          updatedAt: new Date()
        });
      } catch (err) {
        socket.emit('socket_error', { message: 'Unable to update rider location.' });
      }
    });

    socket.on('join_order_room', async (orderId) => {
      if (!orderId) return;
      try {
        const order = await Order.findById(orderId).select('user restaurant rider');
        if (!order) return;

        const userId = order.user?.toString();
        const riderId = order.rider?.id?.toString();
        const restaurantOwner = await Restaurant.findById(order.restaurant).select('owner');
        const authorized =
          socketUser.role === 'admin' ||
          userId === socketUser._id.toString() ||
          riderId === socketUser._id.toString() ||
          restaurantOwner?.owner?.toString() === socketUser._id.toString();

        if (authorized) {
          socket.join(`order_${orderId}`);
        }
      } catch (err) {
        socket.emit('socket_error', { message: 'Unable to join order room.' });
      }
    });

    socket.on('leave_order_room', (orderId) => {
      if (orderId) {
        socket.leave(`order_${orderId}`);
      }
    });

    socket.on('disconnect', () => {});
  });

  return io;
};

const getIO = () => {
  return io;
};

const emitOrderUpdate = (order) => {
  if (io && order) {
    const statusEvent = {
      confirmed: 'order:accepted',
      rejected: 'order:rejected',
      preparing: 'order:preparing',
      ready_for_pickup: 'order:ready',
      cancelled: 'order:cancelled',
      delivered: 'order:completed'
    }[order.orderStatus];

    // Emit to specific order room
    io.to(`order_${order._id}`).emit('order_status_updated', {
      orderId: order._id,
      orderNumber: order.orderNumber,
      status: order.orderStatus,
      statusHistory: order.statusHistory,
      rider: order.rider,
      estimatedDeliveryTime: order.estimatedDeliveryTime
    });
    if (statusEvent) {
      io.to(`order_${order._id}`).emit(statusEvent, {
        orderId: order._id,
        orderNumber: order.orderNumber,
        status: order.orderStatus
      });
    }

    // Also emit to the user room
    if (order.user) {
      const userId = order.user._id ? order.user._id.toString() : order.user.toString();
      io.to(`user_${userId}`).emit('order_notification', {
        orderId: order._id,
        orderNumber: order.orderNumber,
        status: order.orderStatus,
        message: `Your order #${order.orderNumber} is now ${order.orderStatus.replace(/_/g, ' ')}.`
      });
    }
  }
};

const emitUserNotification = (userId, notification) => {
  if (io && userId) {
    io.to(`user_${userId}`).emit('new_notification', notification);
  }
};

const emitToRestaurant = (restaurantId, event, data) => {
  if (io && restaurantId) {
    io.to(`restaurant_${restaurantId}`).emit(event, data);
  }
};

const emitToRider = (riderId, event, data) => {
  if (io && riderId) {
    io.to(`rider_${riderId}`).emit(event, data);
  }
};

module.exports = {
  initSocket,
  getIO,
  emitOrderUpdate,
  emitUserNotification,
  emitToRestaurant,
  emitToRider
};
