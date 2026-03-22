import 'package:dio/dio.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_exception.dart';
import '../models/product_model.dart';

class ProductRemoteDataSource {
  ProductRemoteDataSource({required ApiClient apiClient}) : _api = apiClient;

  final ApiClient _api;

  Future<List<ProductModel>> getProducts(
    String storeId, {
    int page = 1,
    int limit = 20,
  }) async {
    try {
      final response = await _api.get(
        ApiEndpoints.storeProducts(storeId),
        queryParameters: {'page': page, 'limit': limit},
      );
      final data = response.data['data'] as List<dynamic>;
      return data
          .map((e) => ProductModel.fromJson(e as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<ProductModel> getProductById(String productId) async {
    try {
      final response = await _api.get(ApiEndpoints.productById(productId));
      final data = response.data['data'] as Map<String, dynamic>;
      return ProductModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<ProductModel> createProduct(
    String storeId, {
    required String name,
    required double price,
    String? description,
    String? categoryId,
    double? salePrice,
    String? sku,
    int quantity = 0,
    List<String>? images,
    bool isActive = true,
    bool isFeatured = false,
  }) async {
    try {
      final response = await _api.post(
        ApiEndpoints.storeProducts(storeId),
        data: {
          'name': name,
          'price': price,
          if (description != null) 'description': description,
          if (categoryId != null) 'categoryId': categoryId,
          if (salePrice != null) 'salePrice': salePrice,
          if (sku != null) 'sku': sku,
          'quantity': quantity,
          if (images != null) 'images': images,
          'isActive': isActive,
          'isFeatured': isFeatured,
        },
      );
      final data = response.data['data'] as Map<String, dynamic>;
      return ProductModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<ProductModel> updateProduct(
    String productId, {
    String? name,
    double? price,
    String? description,
    String? categoryId,
    double? salePrice,
    String? sku,
    int? quantity,
    List<String>? images,
    bool? isActive,
    bool? isFeatured,
  }) async {
    try {
      final response = await _api.put(
        ApiEndpoints.productById(productId),
        data: {
          if (name != null) 'name': name,
          if (price != null) 'price': price,
          if (description != null) 'description': description,
          if (categoryId != null) 'categoryId': categoryId,
          if (salePrice != null) 'salePrice': salePrice,
          if (sku != null) 'sku': sku,
          if (quantity != null) 'quantity': quantity,
          if (images != null) 'images': images,
          if (isActive != null) 'isActive': isActive,
          if (isFeatured != null) 'isFeatured': isFeatured,
        },
      );
      final data = response.data['data'] as Map<String, dynamic>;
      return ProductModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<void> deleteProduct(String productId) async {
    try {
      await _api.delete(ApiEndpoints.productById(productId));
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<List<ProductModel>> searchProducts(
    String storeId, {
    required String query,
  }) async {
    try {
      final response = await _api.get(
        ApiEndpoints.searchProducts(storeId),
        queryParameters: {'q': query},
      );
      final data = response.data['data'] as List<dynamic>;
      return data
          .map((e) => ProductModel.fromJson(e as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  // ── Categories ────────────────────────────────────────────

  Future<List<CategoryModel>> getCategories(String storeId) async {
    try {
      final response = await _api.get(
        ApiEndpoints.storeCategories(storeId),
      );
      final data = response.data['data'] as List<dynamic>;
      return data
          .map((e) => CategoryModel.fromJson(e as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<CategoryModel> createCategory(
    String storeId, {
    required String name,
    String? description,
    String? parentId,
  }) async {
    try {
      final response = await _api.post(
        ApiEndpoints.storeCategories(storeId),
        data: {
          'name': name,
          if (description != null) 'description': description,
          if (parentId != null) 'parentId': parentId,
        },
      );
      final data = response.data['data'] as Map<String, dynamic>;
      return CategoryModel.fromJson(data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }
}
