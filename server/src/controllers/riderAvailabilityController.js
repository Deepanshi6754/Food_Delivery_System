const RiderProfile = require('../models/RiderProfile');
const DeliveryAssignment = require('../models/DeliveryAssignment');
const { getIO } = require('../config/socket');

// @desc    Toggle rider online/offline availability
// @route   PATCH /api/v1/rider/availability/toggle
// @access  Private (Rider + attachRiderProfile)
const toggleAvailability = async (req, res) => {
  try {
    let profile = req.riderProfile;
    if (!profile) {
      profile = await RiderProfile.findOne({ user: req.user._id });
    }
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Rider profile not found.'
      });
    }

    const { isOnline } = req.body || {};
    const targetOnline = isOnline !== undefined ? Boolean(isOnline) : !profile.isOnline;

    // Check if rider has an active delivery in progress before allowing to go offline
    if (!targetOnline) {
      const activeAssignment = await DeliveryAssignment.findOne({
        rider: req.user._id,
        status: { $in: ['accepted', 'reached_restaurant', 'picked_up', 'reached_customer'] }
      });

      if (activeAssignment) {
        return res.status(400).json({
          success: false,
          message: 'Cannot go offline while an active delivery is in progress. Please fulfill or reassign your active delivery first.'
        });
      }
    }

    profile.isOnline = targetOnline;
    profile.isAvailable = targetOnline;
    await profile.save();

    const io = getIO();
    if (io) {
      io.to(`rider_${req.user._id}`).emit('rider:availability-updated', {
        riderId: req.user._id,
        isOnline: profile.isOnline,
        isAvailable: profile.isAvailable
      });
    }

    const responsePayload = {
      isOnline: profile.isOnline,
      isAvailable: profile.isAvailable
    };

    return res.status(200).json({
      success: true,
      message: `You are now ${profile.isOnline ? 'ONLINE and eligible for delivery requests' : 'OFFLINE'}.`,
      data: responsePayload,
      ...responsePayload
    });
  } catch (err) {
    console.error('Toggle availability error:', err);
    return res.status(500).json({
      success: false,
      message: err.message || 'Failed to update availability status.'
    });
  }
};

module.exports = {
  toggleAvailability
};


