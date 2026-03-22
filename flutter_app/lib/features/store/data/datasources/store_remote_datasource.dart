import 'package:dio/dio.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_exception.dart';
import '../models/store_model.dart';
import '../models/tenant_model.dart';

class StoreRemoteDataSource {
  StoreRemoteDataSource({required ApiClient apiClient}) : _api = apiClient;

  final ApiClient _api;

  // ── Tenants ─────────────────────────────────────────────

  Future<List<TenantModel>> getMyTenants() async {
    try {
      final response = await _api.get(ApiEndpoints.tenants);
      final data = response.data['data'] as List<dynamic>;
      return data
          .map((e) => TenantModel.fromJson(e as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<TenantModel> createTenant({required String name}) async {
    try {
      final response = await _api.post(
        ApiEndpoints.tenants,
        data: {'name': name},
      );
      final data = response.data['data'] as Map<String, dynamic>;
      return TenantModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<TenantModel> getTenantById(String id) async {
    try {
      final response = await _api.get(ApiEndpoints.tenantById(id));
      final data = response.data['data'] as Map<String, dynamic>;
      return TenantModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  // ── Stores ──────────────────────────────────────────────

  Future<List<StoreModel>> getStoresByTenant() async {
    try {
      final response = await _api.get(ApiEndpoints.stores);
      final data = response.data['data'] as List<dynamic>;
      return data
          .map((e) => StoreModel.fromJson(e as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<StoreModel> createStore({
    required String name,
    required String storeType,
    String? description,
  }) async {
    try {
      final response = await _api.post(
        ApiEndpoints.stores,
        data: {
          'name': name,
          'storeType': storeType,
          if (description != null) 'description': description,
        },
      );
      final data = response.data['data'] as Map<String, dynamic>;
      return StoreModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<StoreModel> getStoreById(String id) async {
    try {
      final response = await _api.get(ApiEndpoints.storeById(id));
      final data = response.data['data'] as Map<String, dynamic>;
      return StoreModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<StoreModel> updateStore(
    String id, {
    String? name,
    String? description,
    String? logo,
  }) async {
    try {
      final response = await _api.put(
        ApiEndpoints.storeById(id),
        data: {
          if (name != null) 'name': name,
          if (description != null) 'description': description,
          if (logo != null) 'logo': logo,
        },
      );
      final data = response.data['data'] as Map<String, dynamic>;
      return StoreModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<void> deleteStore(String id) async {
    try {
      await _api.delete(ApiEndpoints.storeById(id));
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }
}
