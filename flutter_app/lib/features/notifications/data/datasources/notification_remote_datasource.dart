import 'package:dio/dio.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_exception.dart';

class NotificationRemoteDataSource {
  NotificationRemoteDataSource({required ApiClient apiClient})
      : _api = apiClient;

  final ApiClient _api;

  /// Register a device token for push notifications (FCM).
  Future<void> registerDeviceToken({
    required String token,
    required String platform,
  }) async {
    try {
      await _api.post(
        ApiEndpoints.registerDevice,
        data: {
          'token': token,
          'platform': platform,
        },
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Fetch notifications for the current user.
  Future<List<Map<String, dynamic>>> getNotifications({
    int page = 1,
    int limit = 20,
  }) async {
    try {
      final response = await _api.get(
        ApiEndpoints.notifications,
        queryParameters: {'page': page, 'limit': limit},
      );
      final data = response.data['data'] as List<dynamic>;
      return data.cast<Map<String, dynamic>>();
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Mark a notification as read.
  Future<void> markAsRead(String notificationId) async {
    try {
      await _api.put(
        '${ApiEndpoints.notifications}/$notificationId/read',
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Mark all notifications as read.
  Future<void> markAllAsRead() async {
    try {
      await _api.put('${ApiEndpoints.notifications}/read-all');
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }
}
