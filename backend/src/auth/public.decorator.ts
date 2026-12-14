import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'ck:isPublic';

/** Opts a route out of the global default-deny AccessTokenGuard. Use sparingly. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
