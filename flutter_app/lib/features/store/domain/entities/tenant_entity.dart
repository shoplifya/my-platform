import 'package:equatable/equatable.dart';

class TenantEntity extends Equatable {
  const TenantEntity({
    required this.id,
    required this.name,
    required this.slug,
    required this.ownerId,
    required this.isActive,
    required this.createdAt,
    this.logo,
  });

  final String id;
  final String name;
  final String slug;
  final String? logo;
  final String ownerId;
  final bool isActive;
  final DateTime createdAt;

  @override
  List<Object?> get props => [id, name, slug, logo, ownerId, isActive];
}
