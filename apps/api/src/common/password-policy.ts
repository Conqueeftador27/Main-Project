import { BadRequestException } from '@nestjs/common';

const MIN_PASSWORD_LENGTH = 12;
const COMMON_PASSWORDS = new Set([
  'password1234',
  'password12345',
  'qwerty123456',
  '123456789012',
  'letmein12345',
  'admin123456',
  'welcome12345',
]);

/**
 * Password policy for new or changed passwords. Existing seeded passwords are
 * not re-validated at sign-in; they are upgraded when the owner changes them.
 */
export function assertStrongPassword(password: string, identifiers: Array<string | undefined> = []): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new BadRequestException(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new BadRequestException('Password must include at least one letter and one number.');
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    throw new BadRequestException('Choose a less common password.');
  }
  const normalized = password.toLowerCase();
  for (const identifier of identifiers) {
    const value = identifier?.trim().toLowerCase();
    if (value && value.length >= 3 && normalized.includes(value)) {
      throw new BadRequestException('Password must not contain your username, email, or employee number.');
    }
  }
}
