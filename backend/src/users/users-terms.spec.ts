import { CreateUserDto } from './dto/create-user.dto';
import { User, UserSchema } from './schemas/user.schema';

describe('Terms and Conditions Acceptance', () => {
  it('should accept acceptedTerms in CreateUserDto', () => {
    const dto = CreateUserDto.create({
      email: 'user@example.com',
      password: 'password123',
      name: 'Test User',
      acceptedTerms: true,
    });
    expect(dto.email).toBe('user@example.com');
    expect(dto.acceptedTerms).toBe(true);
  });

  it('should allow acceptedTerms to be optional in CreateUserDto for backwards compatibility', () => {
    const dto = CreateUserDto.create({
      email: 'user@example.com',
      password: 'password123',
    });
    expect(dto.email).toBe('user@example.com');
    expect(dto.acceptedTerms).toBeUndefined();
  });

  it('should support termsAccepted alias in CreateUserDto', () => {
    const dto = CreateUserDto.create({
      email: 'user@example.com',
      password: 'password123',
      termsAccepted: true,
    });
    expect(dto.termsAccepted).toBe(true);
  });
});
