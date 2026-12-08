const mongoose = require('mongoose');

const riderProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true
    },
    vehicleType: {
      type: String,
      enum: ['Motorcycle', 'Scooter', 'Electric Vehicle (EV)', 'Bicycle'],
      default: 'Motorcycle'
    },
    vehicleNumber: {
      type: String,
      trim: true,
      required: true
    },
    drivingLicence: {
      number: { type: String, trim: true },
      expiryDate: { type: Date, default: () => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) },
      photoUrl: { type: String, default: 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=400' }
    },
    identityDocument: {
      docType: { type: String, enum: ['Aadhaar', 'PAN', 'Passport', 'Voter ID'], default: 'Aadhaar' },
      number: { type: String, trim: true },
      photoUrl: { type: String, default: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=400' }
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true
    },
    rejectionReason: String,
    isOnline: {
      type: Boolean,
      default: false,
      index: true
    },
    isAvailable: {
      type: Boolean,
      default: false,
      index: true
    },
    activeDelivery: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order'
    },
    preferredArea: {
      type: String,
      trim: true
    },
    currentLocation: {
      lat: { type: Number },
      lng: { type: Number },
      address: { type: String },
      updatedAt: { type: Date, default: Date.now }
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },
    totalRatings: {
      type: Number,
      default: 0
    },
    totalDeliveries: {
      type: Number,
      default: 0
    },
    completedDeliveries: {
      type: Number,
      default: 0
    },
    cancelledDeliveries: {
      type: Number,
      default: 0
    },
    onlineHoursToday: {
      type: Number,
      default: 0
    },
    bankDetails: {
      accountHolderName: String,
      accountNumber: String,
      ifscCode: String,
      bankName: String,
      upiId: String
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('RiderProfile', riderProfileSchema);

