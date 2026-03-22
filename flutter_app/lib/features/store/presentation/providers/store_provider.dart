import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/storage/secure_storage_service.dart';
import '../../../../core/theme/app_theme.dart';
import 'package:flutter/material.dart';
import '../../data/datasources/store_remote_datasource.dart';
import '../../domain/entities/store_entity.dart';
import '../../domain/entities/store_theme_config.dart';
import '../../domain/entities/tenant_entity.dart';
import '../../../auth/presentation/providers/auth_provider.dart';

// Data source provider
final storeRemoteDataSourceProvider = Provider<StoreRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return StoreRemoteDataSource(apiClient: apiClient);
});

// ── Tenant State ──────────────────────────────────────────

class TenantState {
  const TenantState({
    this.tenants = const [],
    this.selectedTenant,
    this.isLoading = false,
    this.error,
  });

  final List<TenantEntity> tenants;
  final TenantEntity? selectedTenant;
  final bool isLoading;
  final String? error;

  TenantState copyWith({
    List<TenantEntity>? tenants,
    TenantEntity? selectedTenant,
    bool? isLoading,
    String? error,
  }) =>
      TenantState(
        tenants: tenants ?? this.tenants,
        selectedTenant: selectedTenant ?? this.selectedTenant,
        isLoading: isLoading ?? this.isLoading,
        error: error,
      );
}

class TenantNotifier extends StateNotifier<TenantState> {
  TenantNotifier({
    required StoreRemoteDataSource remote,
    required ApiClient apiClient,
    required SecureStorageService storage,
  })  : _remote = remote,
        _apiClient = apiClient,
        _storage = storage,
        super(const TenantState());

  final StoreRemoteDataSource _remote;
  final ApiClient _apiClient;
  final SecureStorageService _storage;

  Future<void> loadTenants() async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final models = await _remote.getMyTenants();
      final tenants = models.map((m) => m.toEntity()).toList();
      state = state.copyWith(tenants: tenants, isLoading: false);

      // Restore previously selected tenant
      final savedTenantId = await _storage.getCurrentTenantId();
      if (savedTenantId != null) {
        final match = tenants.where((t) => t.id == savedTenantId);
        if (match.isNotEmpty) {
          await selectTenant(match.first);
          return;
        }
      }
      // Auto-select first tenant if available
      if (tenants.isNotEmpty) {
        await selectTenant(tenants.first);
      }
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
    } catch (e) {
      state = state.copyWith(isLoading: false, error: e.toString());
    }
  }

  Future<void> selectTenant(TenantEntity tenant) async {
    state = state.copyWith(selectedTenant: tenant);
    _apiClient.setTenantId(tenant.id);
    await _storage.saveCurrentTenantId(tenant.id);
  }

  Future<void> createTenant(String name) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final model = await _remote.createTenant(name: name);
      final tenant = model.toEntity();
      state = state.copyWith(
        tenants: [...state.tenants, tenant],
        isLoading: false,
      );
      await selectTenant(tenant);
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
    }
  }
}

final tenantProvider = StateNotifierProvider<TenantNotifier, TenantState>(
  (ref) {
    final remote = ref.watch(storeRemoteDataSourceProvider);
    final apiClient = ref.watch(apiClientProvider);
    final storage = ref.watch(secureStorageProvider);
    return TenantNotifier(
      remote: remote,
      apiClient: apiClient,
      storage: storage,
    );
  },
);

// ── Store State ───────────────────────────────────────────

class StoreState {
  const StoreState({
    this.stores = const [],
    this.selectedStore,
    this.isLoading = false,
    this.error,
  });

  final List<StoreEntity> stores;
  final StoreEntity? selectedStore;
  final bool isLoading;
  final String? error;

  StoreState copyWith({
    List<StoreEntity>? stores,
    StoreEntity? selectedStore,
    bool? isLoading,
    String? error,
  }) =>
      StoreState(
        stores: stores ?? this.stores,
        selectedStore: selectedStore ?? this.selectedStore,
        isLoading: isLoading ?? this.isLoading,
        error: error,
      );
}

class StoreNotifier extends StateNotifier<StoreState> {
  StoreNotifier({
    required StoreRemoteDataSource remote,
    required SecureStorageService storage,
  })  : _remote = remote,
        _storage = storage,
        super(const StoreState());

  final StoreRemoteDataSource _remote;
  final SecureStorageService _storage;

  Future<void> loadStores() async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final models = await _remote.getStoresByTenant();
      final stores = models.map((m) => m.toEntity()).toList();
      state = state.copyWith(stores: stores, isLoading: false);

      // Restore previously selected store
      final savedStoreId = await _storage.getCurrentStoreId();
      if (savedStoreId != null) {
        final match = stores.where((s) => s.id == savedStoreId);
        if (match.isNotEmpty) {
          selectStore(match.first);
          return;
        }
      }
      if (stores.isNotEmpty) {
        selectStore(stores.first);
      }
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
    } catch (e) {
      state = state.copyWith(isLoading: false, error: e.toString());
    }
  }

  void selectStore(StoreEntity store) {
    state = state.copyWith(selectedStore: store);
    _storage.saveCurrentStoreId(store.id);
  }

  Future<void> createStore({
    required String name,
    required String storeType,
    String? description,
  }) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final model = await _remote.createStore(
        name: name,
        storeType: storeType,
        description: description,
      );
      final store = model.toEntity();
      state = state.copyWith(
        stores: [...state.stores, store],
        selectedStore: store,
        isLoading: false,
      );
      await _storage.saveCurrentStoreId(store.id);
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
    }
  }
}

final storeProvider = StateNotifierProvider<StoreNotifier, StoreState>(
  (ref) {
    final remote = ref.watch(storeRemoteDataSourceProvider);
    final storage = ref.watch(secureStorageProvider);
    return StoreNotifier(remote: remote, storage: storage);
  },
);

// ── Dynamic Theme Provider ────────────────────────────────

final storeThemeConfigProvider = StateProvider<StoreThemeConfig?>(
  (ref) => null,
);

/// Provides a dynamic ThemeData based on the current store's theme config.
final dynamicThemeProvider = Provider<ThemeData>((ref) {
  final config = ref.watch(storeThemeConfigProvider);
  if (config == null) return AppTheme.lightTheme;
  return AppTheme.fromStoreConfig(
    primaryColorHex: config.primaryColor,
    secondaryColorHex: config.secondaryColor,
    fontFamily: config.fontFamily,
    isDark: config.isDarkMode,
  );
});
