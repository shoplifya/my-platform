import 'package:dio/dio.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_exception.dart';
import '../models/payment_model.dart';

class PaymentRemoteDataSource {
  PaymentRemoteDataSource({required ApiClient apiClient}) : _api = apiClient;

  final ApiClient _api;

  /// Create a PayPal payment for an order.
  Future<Map<String, dynamic>> createPaypalPayment({
    required String orderId,
    required double amount,
    required String currency,
    String? returnUrl,
    String? cancelUrl,
  }) async {
    try {
      final response = await _api.post(
        ApiEndpoints.createPayment,
        data: {
          'orderId': orderId,
          'amount': amount,
          'currency': currency,
          'method': 'PAYPAL',
          if (returnUrl != null) 'returnUrl': returnUrl,
          if (cancelUrl != null) 'cancelUrl': cancelUrl,
        },
      );
      return response.data['data'] as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Capture / confirm a PayPal payment after user approval.
  Future<PaymentModel> capturePaypalPayment({
    required String paymentId,
    required String payerId,
  }) async {
    try {
      final response = await _api.post(
        ApiEndpoints.capturePayment,
        data: {
          'paymentId': paymentId,
          'payerId': payerId,
        },
      );
      final data = response.data['data'] as Map<String, dynamic>;
      return PaymentModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Create a local / manual payment record.
  Future<PaymentModel> createLocalPayment({
    required String orderId,
    required double amount,
    required String currency,
    String method = 'CASH',
    String? notes,
  }) async {
    try {
      final response = await _api.post(
        ApiEndpoints.createPayment,
        data: {
          'orderId': orderId,
          'amount': amount,
          'currency': currency,
          'method': method,
          if (notes != null) 'notes': notes,
        },
      );
      final data = response.data['data'] as Map<String, dynamic>;
      return PaymentModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Get payment details.
  Future<PaymentModel> getPayment(String paymentId) async {
    try {
      final response = await _api.get(
        ApiEndpoints.paymentById(paymentId),
      );
      final data = response.data['data'] as Map<String, dynamic>;
      return PaymentModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Get payments for an order.
  Future<List<PaymentModel>> getOrderPayments(String orderId) async {
    try {
      final response = await _api.get(
        ApiEndpoints.orderPayments(orderId),
      );
      final data = response.data['data'] as List<dynamic>;
      return data
          .map((e) => PaymentModel.fromJson(e as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }
}
