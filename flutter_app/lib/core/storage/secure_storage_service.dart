import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Secure storage for JWT tokens and sensitive data.
class SecureStorageService {
  SecureStorageService({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage(
          aOptions: AndroidOptions(encryptedSharedPreferences: true),
        );

  final FlutterSecureStorage _storage;

  static const _accessTokenKey = 'access_token';
  static const _refreshTokenKey = 'refresh_token';
  static const _userIdKey = 'user_id';
  static const _currentTenantKey = 'current_tenant_id';
  static const _currentStoreKey = 'current_store_id';

  // ── Token Management ──────────────────────────────────────

  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    await Future.wait([
      _storage.write(key: _accessTokenKey, value: accessToken),
      _storage.write(key: _refreshTokenKey, value: refreshToken),
    ]);
  }

  Future<String?> getAccessToken() =>
      _storage.read(key: _accessTokenKey);

  Future<String?> getRefreshToken() =>
      _storage.read(key: _refreshTokenKey);

  // ── User ──────────────────────────────────────────────────

  Future<void> saveUserId(String userId) =>
      _storage.write(key: _userIdKey, value: userId);

  Future<String?> getUserId() =>
      _storage.read(key: _userIdKey);

  // ── Tenant / Store ────────────────────────────────────────

  Future<void> saveCurrentTenantId(String tenantId) =>
      _storage.write(key: _currentTenantKey, value: tenantId);

  Future<String?> getCurrentTenantId() =>
      _storage.read(key: _currentTenantKey);

  Future<void> saveCurrentStoreId(String storeId) =>
      _storage.write(key: _currentStoreKey, value: storeId);

  Future<String?> getCurrentStoreId() =>
      _storage.read(key: _currentStoreKey);

  // ── Clear ─────────────────────────────────────────────────

  Future<void> clearAll() => _storage.deleteAll();

  Future<void> clearTokens() async {
    await Future.wait([
      _storage.delete(key: _accessTokenKey),
      _storage.delete(key: _refreshTokenKey),
    ]);
  }
}
