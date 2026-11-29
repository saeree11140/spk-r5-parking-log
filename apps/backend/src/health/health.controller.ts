import type { HealthCheckResponse } from '@spk-r5-parking-log/shared-types';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';

import { Public } from '../auth/decorators/public.decorator';

// apps/backend/package.json, which the image copies next to dist/. Read once:
// it only changes with a new build.
const RELEASE = (
  JSON.parse(
    readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8'),
  ) as { version: string }
).version;

@Public()
@SkipThrottle({ auth: true })
@Controller('health')
export class HealthController {
  @Get()
  check(): HealthCheckResponse {
    return {
      status: 'ok',
      service: 'spk-r5-parking-log-api',
      // Commit SHA baked into the image by CI; the deploy job waits for it.
      version: process.env.APP_VERSION?.trim() || 'dev',
      release: RELEASE,
    };
  }
}
