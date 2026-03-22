import 'package:dio/dio.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_exception.dart';
import '../models/order_model.dart';

class OrderRemoteDataSource {
  OrderRemoteDataSource({required ApiClient apiClient}) : _api = apiClient;

  final ApiClient _api;

  Future<List<OrderModel>> getOrders(
    String storeId, {
    int page = 1,
    int limit = 20,
    String? status,
  }) async {
    try {
      final response = await _api.get(
        ApiEndpoints.storeOrders(storeId),
        queryParameters: {
          'page': page,
          'limit': limit,
          if (status != null) 'status': status,
        },
      );
      final data = response.data['data'] as List<dynamic>;
      return data
          .map((e) => OrderModel.fromJson(e as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<OrderModel> getOrderById(String orderId) async {
    try {
      final response = await _api.get(ApiEndpoints.orderById(orderId));
      final data = response.data['data'] as Map<String, dynamic>;
      return OrderModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<OrderModel> updateOrderStatus(
    String orderId, {
    required String status,
  }) async {
    try {
      final response = await _api.put(
        '${ApiEndpoints.orderById(orderId)}/status',
        data: {'status': status},
      );
      final data = response.data['data'] as Map<String, dynamic>;
      return OrderModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }
}
