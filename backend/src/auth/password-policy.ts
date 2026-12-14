import { Role } from '../generated/prisma/enums';

/** Same rule as the DB CHECK "User_username_format". */
export const USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,32}$/;

export const MIN_PASSWORD_LENGTH: Record<Role, number> = {
  SUPER_ADMIN: 12,
  STUDENT: 8,
};
export const MAX_PASSWORD_LENGTH = 128;

/**
 * Returns the problems with a password (empty = acceptable). Kept simple and explainable for
 * children: length, not containing the username, not one repeated character.
 */
export function passwordProblems(password: string, username: string, role: Role): string[] {
  const problems: string[] = [];
  const min = MIN_PASSWORD_LENGTH[role];
  if (password.length < min) problems.push(`must be at least ${min} characters`);
  if (password.length > MAX_PASSWORD_LENGTH) problems.push(`must be at most ${MAX_PASSWORD_LENGTH} characters`);
  if (username && password.toLowerCase().includes(username.toLowerCase())) {
    problems.push('must not contain the username');
  }
  if (/^(.)\1*$/.test(password)) problems.push('must not be one repeated character');
  return problems;
}
