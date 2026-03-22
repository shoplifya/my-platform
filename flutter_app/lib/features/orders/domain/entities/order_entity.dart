import 'package:equatable/equatable.dart';

class OrderEntity extends Equatable {
  const OrderEntity({
    required this.id,
    required this.storeId,
    required this.orderNumber,
    required this.status,
    required this.totalAmount,
    required this.currency,
    required this.createdAt,
    this.customerId,
    this.customerName,
    this.customerEmail,
    this.items,
    this.shippingAddress,
    this.paymentStatus,
    this.paymentMethod,
    this.notes,
  });

  final String id;
  final String storeId;
  final String orderNumber;
  final String? customerId;
  final String? customerName;
  final String? customerEmail;
  final String status;
  final double totalAmount;
  final String currency;
  final List<OrderItemEntity>? items;
  final String? shippingAddress;
  final String? paymentStatus;
  final String? paymentMethod;
  final String? notes;
  final DateTime createdAt;

  bool get isPending => status == 'PENDING';
  bool get isProcessing => status == 'PROCESSING';
  bool get isCompleted => status == 'COMPLETED';
  bool get isCancelled => status == 'CANCELLED';
  bool get isPaid => paymentStatus == 'PAID';

  @override
  List<Object?> get props => [id, orderNumber, status, totalAmount];
}

class OrderItemEntity extends Equatable {
  const OrderItemEntity({
    required this.id,
    required this.productId,
    required this.productName,
    required this.quantity,
    required this.unitPrice,
    required this.totalPrice,
    this.productImage,
    this.variant,
  });

  final String id;
  final String productId;
  final String productName;
  final String? productImage;
  final int quantity;
  final double unitPrice;
  final double totalPrice;
  final String? variant;

  @override
  List<Object?> get props => [id, productId, quantity, unitPrice];
}
