import 'package:equatable/equatable.dart';

class StoreEntity extends Equatable {
  const StoreEntity({
    required this.id,
    required this.tenantId,
    required this.name,
    required this.slug,
    required this.storeType,
    required this.isActive,
    required this.verificationStatus,
    required this.createdAt,
    this.description,
    this.logo,
    this.favicon,
    this.metadata,
  });

  final String id;
  final String tenantId;
  final String name;
  final String slug;
  final String? description;
  final String storeType;
  final String? logo;
  final String? favicon;
  final bool isActive;
  final String verificationStatus;
  final Map<String, dynamic>? metadata;
  final DateTime createdAt;

  @override
  List<Object?> get props => [id, tenantId, name, slug, storeType, isActive];
}
