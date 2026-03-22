import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/api_exception.dart';
import '../../../auth/presentation/providers/auth_provider.dart';
import '../../data/datasources/product_remote_datasource.dart';
import '../../domain/entities/product_entity.dart';

final productRemoteDataSourceProvider =
    Provider<ProductRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return ProductRemoteDataSource(apiClient: apiClient);
});

// ── Product List State ────────────────────────────────────

class ProductListState {
  const ProductListState({
    this.products = const [],
    this.categories = const [],
    this.isLoading = false,
    this.error,
    this.currentPage = 1,
    this.hasMore = true,
  });

  final List<ProductEntity> products;
  final List<CategoryEntity> categories;
  final bool isLoading;
  final String? error;
  final int currentPage;
  final bool hasMore;

  ProductListState copyWith({
    List<ProductEntity>? products,
    List<CategoryEntity>? categories,
    bool? isLoading,
    String? error,
    int? currentPage,
    bool? hasMore,
  }) =>
      ProductListState(
        products: products ?? this.products,
        categories: categories ?? this.categories,
        isLoading: isLoading ?? this.isLoading,
        error: error,
        currentPage: currentPage ?? this.currentPage,
        hasMore: hasMore ?? this.hasMore,
      );
}

class ProductNotifier extends StateNotifier<ProductListState> {
  ProductNotifier({required ProductRemoteDataSource remote})
      : _remote = remote,
        super(const ProductListState());

  final ProductRemoteDataSource _remote;

  Future<void> loadProducts(String storeId, {bool refresh = false}) async {
    if (state.isLoading) return;
    final page = refresh ? 1 : state.currentPage;
    state = state.copyWith(isLoading: true, error: null);
    try {
      final models = await _remote.getProducts(storeId, page: page);
      final products = models.map((m) => m.toEntity()).toList();
      state = state.copyWith(
        products: refresh ? products : [...state.products, ...products],
        isLoading: false,
        currentPage: page + 1,
        hasMore: products.length >= 20,
      );
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
    } catch (e) {
      state = state.copyWith(isLoading: false, error: e.toString());
    }
  }

  Future<void> loadCategories(String storeId) async {
    try {
      final models = await _remote.getCategories(storeId);
      final categories = models.map((m) => m.toEntity()).toList();
      state = state.copyWith(categories: categories);
    } catch (_) {
      // Categories are supplementary; don't block the UI
    }
  }

  Future<void> deleteProduct(String productId) async {
    try {
      await _remote.deleteProduct(productId);
      state = state.copyWith(
        products: state.products.where((p) => p.id != productId).toList(),
      );
    } on ApiException catch (e) {
      state = state.copyWith(error: e.message);
    }
  }

  Future<ProductEntity?> createProduct(
    String storeId, {
    required String name,
    required double price,
    String? description,
    String? categoryId,
    double? salePrice,
    String? sku,
    int quantity = 0,
    List<String>? images,
  }) async {
    try {
      final model = await _remote.createProduct(
        storeId,
        name: name,
        price: price,
        description: description,
        categoryId: categoryId,
        salePrice: salePrice,
        sku: sku,
        quantity: quantity,
        images: images,
      );
      final product = model.toEntity();
      state = state.copyWith(
        products: [product, ...state.products],
      );
      return product;
    } on ApiException catch (e) {
      state = state.copyWith(error: e.message);
      return null;
    }
  }
}

final productProvider =
    StateNotifierProvider<ProductNotifier, ProductListState>((ref) {
  final remote = ref.watch(productRemoteDataSourceProvider);
  return ProductNotifier(remote: remote);
});

// Single product detail provider
final productDetailProvider =
    FutureProvider.family<ProductEntity, String>((ref, productId) async {
  final remote = ref.watch(productRemoteDataSourceProvider);
  final model = await remote.getProductById(productId);
  return model.toEntity();
});
