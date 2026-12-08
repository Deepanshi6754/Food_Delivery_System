const User = require('../models/User');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { createCustomerNotification } = require('../utils/customerNotification');

// Generate JWT Token
const sendTokenResponse = (user, statusCode, res) => {
  const token = jwt.sign(
    { id: user._id },
    process.env.JWT_SECRET || 'fooddelight_super_secret_jwt_key_2026_secure',
    { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
  );

  const userData = {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatar: user.avatar,
    role: user.role,
    createdAt: user.createdAt
  };

  res.status(statusCode).json({
    success: true,
    token,
    user: userData
  });
};

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res, next) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields: name, email, phone, and password.'
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email address already exists. Please log in.'
      });
    }

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      phone,
      password
    });

    await createCustomerNotification({
      userId: user._id,
      title: 'Registration Successful',
      message: `Welcome to FoodDelight, ${user.name}. Your account is ready.`,
      type: 'account',
      link: '/profile',
      eventKey: `account:${user._id}:registered`
    });
    await createCustomerNotification({
      userId: user._id,
      title: 'Welcome to FoodDelight',
      message: 'Discover restaurants, order your favourites, and track every delivery.',
      type: 'account',
      link: '/restaurants',
      eventKey: `account:${user._id}:welcome`
    });

    sendTokenResponse(user, 201, res);
  } catch (err) {
    next(err);
  }
};

// @desc    Login user with email or phone
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const { identifier, email, password } = req.body;
    const loginIdentifier = (identifier || email || '').trim();

    if (!loginIdentifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please enter your email or phone number, and password.'
      });
    }

    // Check by email or phone
    const user = await User.findOne({
      $or: [
        { email: loginIdentifier.toLowerCase() },
        { phone: loginIdentifier }
      ]
    }).select('+passwordHash');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. Please check your email/phone and password.'
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. Please check your password.'
      });
    }

    await createCustomerNotification({
      userId: user._id,
      title: 'New Login Alert',
      message: `A new login to your FoodDelight account was detected on ${new Date().toLocaleString()}.`,
      type: 'account',
      link: '/profile',
      eventKey: `account:${user._id}:login:${crypto.randomBytes(12).toString('hex')}`
    });

    sendTokenResponse(user, 200, res);
  } catch (err) {
    next(err);
  }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    res.status(200).json({
      success: true,
      user
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
exports.updateProfile = async (req, res, next) => {
  try {
    const { name, phone, avatar } = req.body;
    const user = await User.findById(req.user._id);

    if (name) user.name = name;
    if (phone) user.phone = phone;
    if (avatar) user.avatar = avatar;

    await user.save();

    await createCustomerNotification({
      userId: user._id,
      title: 'Profile Updated',
      message: 'Your FoodDelight profile details were updated.',
      type: 'account',
      link: '/profile',
      eventKey: `account:${user._id}:profile:${user.updatedAt.getTime()}`
    });

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        avatar: user.avatar,
        role: user.role
      }
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Change password
// @route   PUT /api/auth/change-password
// @access  Private
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both your current and new password.'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.'
      });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const isMatch = await user.matchPassword(currentPassword);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.'
      });
    }

    user.password = newPassword;
    await user.save();

    await createCustomerNotification({
      userId: user._id,
      title: 'Password Changed',
      message: 'Your FoodDelight account password was changed.',
      type: 'account',
      link: '/profile',
      eventKey: `account:${user._id}:password-changed:${user.updatedAt.getTime()}`
    });

    sendTokenResponse(user, 200, res);
  } catch (err) {
    next(err);
  }
};

// @desc    Forgot Password
// @route   POST /api/auth/forgot-password
// @access  Public
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your registered email address.'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No account found with this email address.'
      });
    }

    const resetToken = user.getResetPasswordToken();
    await user.save({ validateBeforeSave: false });

    await createCustomerNotification({
      userId: user._id,
      title: 'Password Reset Requested',
      message: 'A password reset was requested for your FoodDelight account.',
      type: 'account',
      link: '/forgot-password',
      eventKey: `account:${user._id}:password-reset-request:${user.updatedAt.getTime()}`
    });

    // In a live environment with SMTP configured, this sends an email.
    // We return the reset token directly in development mode for easy testing.
    res.status(200).json({
      success: true,
      message: 'Password reset link and token generated successfully.',
      resetToken, // helpful for instant testing
      resetUrl: `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password/${resetToken}`
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Reset Password with token
// @route   POST /api/auth/reset-password/:token
// @access  Public
exports.resetPassword = async (req, res, next) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a new password with at least 6 characters.'
      });
    }

    const resetPasswordToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired password reset token.'
      });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    await createCustomerNotification({
      userId: user._id,
      title: 'Password Reset Successful',
      message: 'Your FoodDelight password was reset successfully.',
      type: 'account',
      link: '/login',
      eventKey: `account:${user._id}:password-reset:${user.updatedAt.getTime()}`
    });

    sendTokenResponse(user, 200, res);
  } catch (err) {
    next(err);
  }
};

