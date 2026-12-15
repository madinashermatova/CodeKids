import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
/** "2026-12-15" or a full ISO timestamp. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2})?)?$/;

/** `GET /admin/audit-logs` filters (docs/API.md "Admin — audit log"). */
export class ListAuditLogsQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = 50;

  /** Exact action, e.g. STUDENT_CREATED. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  @Matches(/^[A-Z_]+$/, { message: 'must be an action name like STUDENT_CREATED' })
  action?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  @Matches(/^[A-Za-z]+$/, { message: 'must be an entity type like User or Lesson' })
  entityType?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  entityId?: string;

  @IsOptional()
  @IsUUID('all', { message: 'must be a UUID' })
  actorId?: string;

  /** Inclusive lower bound (UTC). A date alone means its start. */
  @IsOptional()
  @Matches(ISO_DATE, { message: 'must be a date like 2026-12-15' })
  from?: string;

  /** Inclusive upper bound (UTC). A date alone means the whole day. */
  @IsOptional()
  @Matches(ISO_DATE, { message: 'must be a date like 2026-12-15' })
  to?: string;
}

