import 'package:equatable/equatable.dart';

class PaymentEntity extends Equatable {
  const PaymentEntity({
    required this.id,
    required this.orderId,
    required this.amount,
    required this.currency,
    required this.status,
    required this.method,
    required this.createdAt,
    this.transactionId,
    this.gatewayResponse,
  });

  final String id;
  final String orderId;
  final double amount;
  final String currency;
  final String status; // PENDING, COMPLETED, FAILED, REFUNDED
  final String method; // PAYPAL, LOCAL, BANK_TRANSFER, CASH
  final String? transactionId;
  final Map<String, dynamic>? gatewayResponse;
  final DateTime createdAt;

  bool get isPending => status == 'PENDING';
  bool get isCompleted => status == 'COMPLETED';
  bool get isFailed => status == 'FAILED';
  bool get isRefunded => status == 'REFUNDED';

  @override
  List<Object?> get props => [id, orderId, amount, status, method];
}
