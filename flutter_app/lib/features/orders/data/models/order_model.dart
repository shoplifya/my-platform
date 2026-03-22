import '../../domain/entities/order_entity.dart';

class OrderModel {
  OrderModel({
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

  factory OrderModel.fromJson(Map<String, dynamic> json) {
    return OrderModel(
      id: json['id'] as String,
      storeId: json['storeId'] as String,
      orderNumber: json['orderNumber'] as String? ?? json['id'] as String,
      customerId: json['customerId'] as String?,
      customerName: json['customerName'] as String?,
      customerEmail: json['customerEmail'] as String?,
      status: json['status'] as String? ?? 'PENDING',
      totalAmount: (json['totalAmount'] as num).toDouble(),
      currency: json['currency'] as String? ?? 'USD',
      items: json['items'] != null
          ? (json['items'] as List)
              .map((e) =>
                  OrderItemModel.fromJson(e as Map<String, dynamic>))
              .toList()
          : null,
      shippingAddress: json['shippingAddress'] is String
          ? json['shippingAddress'] as String
          : json['shippingAddress']?.toString(),
      paymentStatus: json['paymentStatus'] as String?,
      paymentMethod: json['paymentMethod'] as String?,
      notes: json['notes'] as String?,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }

  final String id;
  final String storeId;
  final String orderNumber;
  final String? customerId;
  final String? customerName;
  final String? customerEmail;
  final String status;
  final double totalAmount;
  final String currency;
  final List<OrderItemModel>? items;
  final String? shippingAddress;
  final String? paymentStatus;
  final String? paymentMethod;
  final String? notes;
  final DateTime createdAt;

  OrderEntity toEntity() => OrderEntity(
        id: id,
        storeId: storeId,
        orderNumber: orderNumber,
        customerId: customerId,
        customerName: customerName,
        customerEmail: customerEmail,
        status: status,
        totalAmount: totalAmount,
        currency: currency,
        items: items?.map((i) => i.toEntity()).toList(),
        shippingAddress: shippingAddress,
        paymentStatus: paymentStatus,
        paymentMethod: paymentMethod,
        notes: notes,
        createdAt: createdAt,
      );
}

class OrderItemModel {
  OrderItemModel({
    required this.id,
    required this.productId,
    required this.productName,
    required this.quantity,
    required this.unitPrice,
    required this.totalPrice,
    this.productImage,
    this.variant,
  });

  factory OrderItemModel.fromJson(Map<String, dynamic> json) {
    return OrderItemModel(
      id: json['id'] as String,
      productId: json['productId'] as String,
      productName: json['productName'] as String? ?? 'Unknown Product',
      productImage: json['productImage'] as String?,
      quantity: json['quantity'] as int,
      unitPrice: (json['unitPrice'] as num).toDouble(),
      totalPrice: (json['totalPrice'] as num).toDouble(),
      variant: json['variant'] as String?,
    );
  }

  final String id;
  final String productId;
  final String productName;
  final String? productImage;
  final int quantity;
  final double unitPrice;
  final double totalPrice;
  final String? variant;

  OrderItemEntity toEntity() => OrderItemEntity(
        id: id,
        productId: productId,
        productName: productName,
        productImage: productImage,
        quantity: quantity,
        unitPrice: unitPrice,
        totalPrice: totalPrice,
        variant: variant,
      );
}
