const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/auth.service');
const { getConfig } = require('../config/env');

function getClientMeta(req) {
  return {
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || '',
  };
}

function setRefreshCookie(res, refreshToken) {
  const { isProd } = getConfig();
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

const authController = {
  register: asyncHandler(async (req, res) => {
    const result = await authService.register(req.body, getClientMeta(req));
    setRefreshCookie(res, result.refreshToken);
    res.status(201).json({ success: true, data: result });
  }),

  verifyEmail: asyncHandler(async (req, res) => {
    const token = req.body.token || req.params.token;
    const result = await authService.verifyEmail(token);
    res.json({ success: true, data: result });
  }),

  login: asyncHandler(async (req, res) => {
    const result = await authService.login(req.body, getClientMeta(req));
    setRefreshCookie(res, result.refreshToken);
    res.json({ success: true, data: result });
  }),

  refresh: asyncHandler(async (req, res) => {
    const token = req.body.refreshToken || req.cookies?.refreshToken;
    const result = await authService.refresh(token, getClientMeta(req));
    setRefreshCookie(res, result.refreshToken);
    res.json({ success: true, data: result });
  }),

  logout: asyncHandler(async (req, res) => {
    const token = req.body?.refreshToken || req.cookies?.refreshToken;
    const result = await authService.logout(token);
    res.clearCookie('refreshToken');
    res.json({ success: true, data: result });
  }),

  logoutAll: asyncHandler(async (req, res) => {
    const result = await authService.logoutAll(req.user.id);
    res.clearCookie('refreshToken');
    res.json({ success: true, data: result });
  }),

  me: asyncHandler(async (req, res) => {
    const user = await authService.getProfile(req.user.id);
    res.json({ success: true, data: user });
  }),

  forgotPassword: asyncHandler(async (req, res) => {
    const result = await authService.forgotPassword(req.body.email);
    res.json({ success: true, data: result });
  }),

  resetPassword: asyncHandler(async (req, res) => {
    const result = await authService.resetPassword(req.body);
    res.json({ success: true, data: result });
  }),

  googleRedirect: asyncHandler(async (_req, res) => {
    const url = authService.getGoogleAuthUrl();
    res.redirect(url);
  }),

  googleCallback: asyncHandler(async (req, res) => {
    const result = await authService.handleGoogleCallback(req.query.code, getClientMeta(req));
    setRefreshCookie(res, result.refreshToken);
    const { urls } = getConfig();
    const redirectUrl = `${urls.frontend}/auth/callback#accessToken=${encodeURIComponent(
      result.accessToken
    )}&refreshToken=${encodeURIComponent(result.refreshToken)}`;
    res.redirect(redirectUrl);
  }),
};

module.exports = authController;
