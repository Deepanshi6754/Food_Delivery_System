const RiderProfile = require('../models/RiderProfile');
const RiderLocation = require('../models/RiderLocation');
const { getIO } = require('../config/socket');

const toValidCoordinate = (value, isLatitude) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  if (isLatitude && (number < -90 || number > 90)) return null;
  if (!isLatitude && (number < -180 || number > 180)) return null;
  return number;
};

// @desc    Update rider current GPS coordinates
// @route   POST /api/v1/rider/location
// @access  Private (Rider + attachRiderProfile)
const updateLocation = async (req, res) => {
  try {
    const {
      lat = req.body.latitude,
      lng = req.body.longitude,
      heading = 0,
      speed = 25,
      address
    } = req.body;

    const latitude = toValidCoordinate(lat, true);
    const longitude = toValidCoordinate(lng, false);
    if (latitude === null || longitude === null) {
      return res.status(400).json({
        success: false,
        message: 'Valid latitude and longitude coordinates are required.'
      });
    }

    const profile = req.riderProfile;
    profile.currentLocation = {
      lat: latitude,
      lng: longitude,
      address: address || profile.currentLocation?.address,
      updatedAt: new Date()
    };
    await profile.save();

    // Store in location collection
    await RiderLocation.create({
      rider: req.user._id,
      order: profile.activeDelivery || null,
      coordinates: { lat: latitude, lng: longitude },
      heading: Number(heading),
      speed: Number(speed),
      address: address || ''
    });

    // Real-time broadcast if there is an active delivery
    if (profile.activeDelivery) {
      const io = getIO();
      if (io) {
        io.to(`order_${profile.activeDelivery}`).emit('rider_location_changed', {
          orderId: profile.activeDelivery,
          riderId: req.user._id,
          lat: latitude,
          lng: longitude,
          heading: Number(heading),
          speed: Number(speed),
          updatedAt: new Date()
        });
      }
    }

    return res.status(200).json({
      success: true,
      data: profile.currentLocation,
      location: profile.currentLocation
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update rider location.'
    });
  }
};

// @desc    Get rider's current location
// @route   GET /api/v1/rider/location
// @access  Private (Rider + attachRiderProfile)
const getLocation = async (req, res) => {
  try {
    const loc = req.riderProfile?.currentLocation;
    return res.status(200).json({
      success: true,
      data: { location: { coordinates: [loc.lng, loc.lat] }, ...loc },
      location: loc
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve location.'
    });
  }
};

module.exports = {
  updateLocation,
  getLocation
};

