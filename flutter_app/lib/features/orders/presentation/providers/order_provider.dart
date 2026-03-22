import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/api_exception.dart';
import '../../../auth/presentation/providers/auth_provider.dart';
import '../../data/datasources/order_remote_datasource.dart';
import '../../domain/entities/order_entity.dart';

final orderRemoteDataSourceProvider = Provider<OrderRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return OrderRemoteDataSource(apiClient: apiClient);
});

class OrderListState {
  const OrderListState({
    this.orders = const [],
    this.isLoading = false,
    this.error,
    this.currentPage = 1,
    this.hasMore = true,
    this.statusFilter,
  });

  final List<OrderEntity> orders;
  final bool isLoading;
  final String? error;
  final int currentPage;
  final bool hasMore;
  final String? statusFilter;

  OrderListState copyWith({
    List<OrderEntity>? orders,
    bool? isLoading,
    String? error,
    int? currentPage,
    bool? hasMore,
    String? statusFilter,
  }) =>
      OrderListState(
        orders: orders ?? this.orders,
        isLoading: isLoading ?? this.isLoading,
        error: error,
        currentPage: currentPage ?? this.currentPage,
        hasMore: hasMore ?? this.hasMore,
        statusFilter: statusFilter ?? this.statusFilter,
      );
}

class OrderNotifier extends StateNotifier<OrderListState> {
  OrderNotifier({required OrderRemoteDataSource remote})
      : _remote = remote,
        super(const OrderListState());

  final OrderRemoteDataSource _remote;

  Future<void> loadOrders(String storeId, {bool refresh = false}) async {
    if (state.isLoading) return;
    final page = refresh ? 1 : state.currentPage;
    state = state.copyWith(isLoading: true, error: null);
    try {
      final models = await _remote.getOrders(
        storeId,
        page: page,
        status: state.statusFilter,
      );
      final orders = models.map((m) => m.toEntity()).toList();
      state = state.copyWith(
        orders: refresh ? orders : [...state.orders, ...orders],
        isLoading: false,
        currentPage: page + 1,
        hasMore: orders.length >= 20,
      );
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
    } catch (e) {
      state = state.copyWith(isLoading: false, error: e.toString());
    }
  }

  void setStatusFilter(String? status) {
    state = state.copyWith(
      statusFilter: status,
      orders: [],
      currentPage: 1,
      hasMore: true,
    );
  }

  Future<void> updateOrderStatus(String orderId, String status) async {
    try {
      final model = await _remote.updateOrderStatus(orderId, status: status);
      final updated = model.toEntity();
      state = state.copyWith(
        orders:
            state.orders.map((o) => o.id == orderId ? updated : o).toList(),
      );
    } on ApiException catch (e) {
      state = state.copyWith(error: e.message);
    }
  }
}

final orderProvider =
    StateNotifierProvider<OrderNotifier, OrderListState>((ref) {
  final remote = ref.watch(orderRemoteDataSourceProvider);
  return OrderNotifier(remote: remote);
});

final orderDetailProvider =
    FutureProvider.family<OrderEntity, String>((ref, orderId) async {
  final remote = ref.watch(orderRemoteDataSourceProvider);
  final model = await remote.getOrderById(orderId);
  return model.toEntity();
});
