import { Module } from '@nestjs/common';
import { VideoProviders } from './video-providers';

/** Video provider adapters (P3-1). Progress tracking joins this module in Phase 4. */
@Module({
  providers: [VideoProviders],
  exports: [VideoProviders],
})
export class VideoModule {}
