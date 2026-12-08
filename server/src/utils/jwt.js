const jwt = require('jsonwebtoken');

const DEFAULT_JWT_SECRET = 'fooddelight_secret_jwt_key_2026';

const getJwtSecret = () => process.env.JWT_SECRET || DEFAULT_JWT_SECRET;

const signJwt = (payload, options = {}) =>
  jwt.sign(payload, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '30d',
    ...options
  });

const verifyJwt = (token) => jwt.verify(token, getJwtSecret());

module.exports = { getJwtSecret, signJwt, verifyJwt };
