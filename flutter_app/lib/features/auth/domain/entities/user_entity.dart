import 'package:equatable/equatable.dart';

class UserEntity extends Equatable {
  const UserEntity({
    required this.id,
    required this.email,
    required this.firstName,
    required this.lastName,
    required this.role,
    required this.emailVerified,
    this.avatar,
  });

  final String id;
  final String email;
  final String firstName;
  final String lastName;
  final String role;
  final bool emailVerified;
  final String? avatar;

  String get fullName => '$firstName $lastName';

  bool get isAdmin => role == 'PLATFORM_ADMIN';
  bool get isTenantOwner => role == 'TENANT_OWNER';
  bool get isEmployee => role == 'TENANT_EMPLOYEE';
  bool get isCustomer => role == 'CUSTOMER';

  @override
  List<Object?> get props =>
      [id, email, firstName, lastName, role, emailVerified, avatar];
}
