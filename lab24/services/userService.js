const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/user');

const SECRET = process.env.JWT_SECRET || 'super_secret_key_477';

class UserService {
  static async register(db, data) {
    console.log('[SERVICE] Checking email uniqueness:', data.email);
    const existing = await User.findByEmail(db, data.email);
    if (existing) throw Object.assign(new Error('Email already exists'), { status: 409 });

    const hashedPassword = data.password ? await bcrypt.hash(data.password, 10) : undefined;
    const user = await User.create(db, { ...data, password: hashedPassword });
    console.log('[SERVICE] Notification email sent to:', data.email);

    const payload = { userId: user._id.toString(), email: user.email, role: user.role };
    const accessToken = jwt.sign(payload, SECRET, { expiresIn: '15m' });
    const refreshToken = jwt.sign(payload, SECRET, { expiresIn: '7d' });
    return { user, accessToken, refreshToken };
  }

  static async login(db, email, password) {
    const user = await User.findByEmail(db, email);
    if (!user || !user.password || !(await bcrypt.compare(password, user.password))) {
      throw Object.assign(new Error('Invalid credentials'), { status: 401 });
    }
    const payload = { userId: user._id.toString(), email: user.email, role: user.role };
    return {
      accessToken: jwt.sign(payload, SECRET, { expiresIn: '15m' }),
      refreshToken: jwt.sign(payload, SECRET, { expiresIn: '7d' }),
      expiresIn: 900
    };
  }

  static refresh(token) {
    try {
      const dec = jwt.verify(token, SECRET);
      const payload = { userId: dec.userId, email: dec.email, role: dec.role };
      return { accessToken: jwt.sign(payload, SECRET, { expiresIn: '15m' }) };
    } catch {
      throw Object.assign(new Error('Invalid or expired refresh token'), { status: 401 });
    }
  }
}
module.exports = UserService;