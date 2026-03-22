import '../../../../core/utils/result.dart';
import '../entities/user_entity.dart';

abstract class AuthRepository {
  Future<Result<UserEntity>> login({
    required String email,
    required String password,
  });

  Future<Result<UserEntity>> register({
    required String email,
    required String password,
    required String firstName,
    required String lastName,
  });

  Future<Result<void>> logout();

  Future<Result<UserEntity>> getProfile();

  Future<Result<void>> forgotPassword({required String email});

  Future<Result<void>> resetPassword({
    required String token,
    required String password,
  });

  Future<Result<void>> verifyEmail({required String token});

  Future<bool> isAuthenticated();
}
