import { Injectable } from '@nestjs/common';

/** Current time for watch crediting; replaced by a controllable clock in e2e tests. */
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }
}
