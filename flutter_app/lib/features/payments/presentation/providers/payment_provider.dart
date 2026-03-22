import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/api_exception.dart';
import '../../../auth/presentation/providers/auth_provider.dart';
import '../../data/datasources/payment_remote_datasource.dart';
import '../../domain/entities/payment_entity.dart';

final paymentRemoteDataSourceProvider =
    Provider<PaymentRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return PaymentRemoteDataSource(apiClient: apiClient);
});

class PaymentState {
  const PaymentState({
    this.isLoading = false,
    this.error,
    this.approvalUrl,
    this.lastPayment,
  });

  final bool isLoading;
  final String? error;
  final String? approvalUrl;
  final PaymentEntity? lastPayment;

  PaymentState copyWith({
    bool? isLoading,
    String? error,
    String? approvalUrl,
    PaymentEntity? lastPayment,
  }) =>
      PaymentState(
        isLoading: isLoading ?? this.isLoading,
        error: error,
        approvalUrl: approvalUrl,
        lastPayment: lastPayment ?? this.lastPayment,
      );
}

class PaymentNotifier extends StateNotifier<PaymentState> {
  PaymentNotifier({required PaymentRemoteDataSource remote})
      : _remote = remote,
        super(const PaymentState());

  final PaymentRemoteDataSource _remote;

  /// Initiate a PayPal payment. Returns the approval URL for the user.
  Future<String?> initiatePaypalPayment({
    required String orderId,
    required double amount,
    required String currency,
    String? returnUrl,
    String? cancelUrl,
  }) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final result = await _remote.createPaypalPayment(
        orderId: orderId,
        amount: amount,
        currency: currency,
        returnUrl: returnUrl,
        cancelUrl: cancelUrl,
      );
      final approvalUrl = result['approvalUrl'] as String?;
      state = state.copyWith(isLoading: false, approvalUrl: approvalUrl);
      return approvalUrl;
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
      return null;
    }
  }

  /// Capture a PayPal payment after user approval.
  Future<PaymentEntity?> capturePaypalPayment({
    required String paymentId,
    required String payerId,
  }) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final model = await _remote.capturePaypalPayment(
        paymentId: paymentId,
        payerId: payerId,
      );
      final payment = model.toEntity();
      state = state.copyWith(isLoading: false, lastPayment: payment);
      return payment;
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
      return null;
    }
  }

  /// Create a local/manual payment.
  Future<PaymentEntity?> createLocalPayment({
    required String orderId,
    required double amount,
    required String currency,
    String method = 'CASH',
    String? notes,
  }) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final model = await _remote.createLocalPayment(
        orderId: orderId,
        amount: amount,
        currency: currency,
        method: method,
        notes: notes,
      );
      final payment = model.toEntity();
      state = state.copyWith(isLoading: false, lastPayment: payment);
      return payment;
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
      return null;
    }
  }

  void clearError() {
    state = state.copyWith(error: null);
  }
}

final paymentProvider =
    StateNotifierProvider<PaymentNotifier, PaymentState>((ref) {
  final remote = ref.watch(paymentRemoteDataSourceProvider);
  return PaymentNotifier(remote: remote);
});
