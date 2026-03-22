/// Application configuration constants.
/// Change [baseUrl] to point to your deployed backend.
class AppConfig {
  AppConfig._();

  static const String appName = 'SaaS Platform';
  static const String baseUrl = 'http://localhost:3000';
  static const String apiPrefix = '/api/v1';
  static const String apiUrl = '$baseUrl$apiPrefix';

  // Token expiry
  static const Duration accessTokenExpiry = Duration(minutes: 14);
  static const Duration refreshTokenExpiry = Duration(days: 7);

  // Cache
  static const Duration storeConfigCacheTtl = Duration(hours: 1);
  static const Duration themeCacheTtl = Duration(hours: 6);

  // Pagination
  static const int defaultPageSize = 20;

  // PayPal
  static const String paypalClientId = '';
  static const String paypalSecretKey = '';
  static const bool paypalSandbox = true;
}
