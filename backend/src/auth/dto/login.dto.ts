import { IsString, MaxLength, MinLength } from 'class-validator';

/** Login input. Only shape limits here — the password policy applies when passwords are set. */
export class LoginDto {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  username!: string;

  /** Capped so a huge body cannot make Argon2 do unbounded work. */
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}
