import '../../domain/entities/payment_entity.dart';

class PaymentModel {
  PaymentModel({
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

  factory PaymentModel.fromJson(Map<String, dynamic> json) {
    return PaymentModel(
      id: json['id'] as String,
      orderId: json['orderId'] as String,
      amount: (json['amount'] as num).toDouble(),
      currency: json['currency'] as String? ?? 'USD',
      status: json['status'] as String? ?? 'PENDING',
      method: json['method'] as String? ?? 'PAYPAL',
      transactionId: json['transactionId'] as String?,
      gatewayResponse: json['gatewayResponse'] as Map<String, dynamic>?,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }

  final String id;
  final String orderId;
  final double amount;
  final String currency;
  final String status;
  final String method;
  final String? transactionId;
  final Map<String, dynamic>? gatewayResponse;
  final DateTime createdAt;

  PaymentEntity toEntity() => PaymentEntity(
        id: id,
        orderId: orderId,
        amount: amount,
        currency: currency,
        status: status,
        method: method,
        transactionId: transactionId,
        gatewayResponse: gatewayResponse,
        createdAt: createdAt,
      );
}
