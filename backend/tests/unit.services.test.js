const AppError = require('../src/utils/AppError');
const { hashToken, generateRandomToken } = require('../src/utils/tokens');
const userService = require('../src/services/user.service');

describe('Unit Tests — Services & Security Utilities', () => {
  test('hashToken is deterministic and never equals the raw token', () => {
    const raw = generateRandomToken(32);
    const h1 = hashToken(raw);
    const h2 = hashToken(raw);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(raw);
    expect(h1).toHaveLength(64);
  });

  test('AppError sets operational flag, statusCode, and code', () => {
    const err = new AppError('Capacity exceeded', 409, 'INSUFFICIENT_CAPACITY');
    expect(err.isOperational).toBe(true);
    expect(err.statusCode).toBe(409);
    expect(err.code).toBe('INSUFFICIENT_CAPACITY');
  });

  test('userService prevents administrators from demoting or deactivating themselves', async () => {
    const admin = { id: '507f1f77bcf86cd799439011', role: 'administrator' };
    await expect(userService.updateRole(admin.id, 'attendee', admin)).rejects.toThrow(
      'Administrators cannot demote themselves'
    );
    await expect(userService.updateStatus(admin.id, false, admin)).rejects.toThrow(
      'Administrators cannot deactivate themselves'
    );
  });
});
