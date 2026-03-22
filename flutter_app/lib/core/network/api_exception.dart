import 'package:dio/dio.dart';

/// Unified API exception that wraps Dio errors into user-friendly messages.
class ApiException implements Exception {
  ApiException({
    required this.message,
    this.statusCode,
    this.data,
  });

  factory ApiException.fromDioException(DioException e) {
    switch (e.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
        return ApiException(
          message: 'Connection timed out. Please try again.',
          statusCode: e.response?.statusCode,
        );
      case DioExceptionType.badResponse:
        final data = e.response?.data;
        String message = 'Something went wrong';
        if (data is Map<String, dynamic>) {
          final error = data['error'];
          if (error is Map<String, dynamic>) {
            message = error['message'] as String? ?? message;
          } else if (data['message'] is String) {
            message = data['message'] as String;
          }
        }
        return ApiException(
          message: message,
          statusCode: e.response?.statusCode,
          data: data,
        );
      case DioExceptionType.cancel:
        return ApiException(message: 'Request was cancelled');
      case DioExceptionType.connectionError:
        return ApiException(message: 'No internet connection');
      case DioExceptionType.unknown:
      case DioExceptionType.badCertificate:
        return ApiException(
          message: 'Unexpected error occurred',
          statusCode: e.response?.statusCode,
        );
    }
  }

  final String message;
  final int? statusCode;
  final dynamic data;

  bool get isUnauthorized => statusCode == 401;
  bool get isForbidden => statusCode == 403;
  bool get isNotFound => statusCode == 404;
  bool get isServerError => (statusCode ?? 0) >= 500;

  @override
  String toString() => 'ApiException($statusCode): $message';
}
