import bcrypt from 'bcryptjs';
import { IUserRepository } from '../../domain/repositories/user.repository';
import { KafkaProducer, KAFKA_TOPICS, logger } from '@saas-platform/shared';
import { RegisterInput } from '../dtos/auth.dto';
import { UserRegisteredEvent } from '../../domain/events/auth.events';
import { AppError } from '@saas-platform/shared/dist/middleware/error-handler';

interface RegisterResult {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
}

export class RegisterUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly kafkaProducer: KafkaProducer,
  ) {}

  async execute(input: RegisterInput): Promise<RegisterResult> {
    // Check if user already exists
    const existingUser = await this.userRepository.findByEmail(input.email);
    if (existingUser) {
      throw new AppError('User with this email already exists', 409, 'USER_EXISTS');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(input.password, 12);

    // Create user
    const user = await this.userRepository.create({
      email: input.email.toLowerCase(),
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      avatarUrl: null,
      emailVerified: false,
      isActive: true,
      lastLoginAt: null,
    });

    // Publish event
    const event: UserRegisteredEvent = {
      userId: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
    };

    await this.kafkaProducer.publish(
      KAFKA_TOPICS.USER_REGISTERED,
      event,
      user.id, // tenantId will be the userId until a tenant is created
      user.id,
    );

    logger.info('User registered successfully', { userId: user.id, email: user.email });

    return {
      userId: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
    };
  }
}
