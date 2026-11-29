import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SkipThrottle } from '@nestjs/throttler';
import type { EvidenceResponse } from '@spk-r5-parking-log/shared-types';
import { IsUUID } from 'class-validator';

import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { toAuditActor } from '../audit/audit-log';
import { ViolationRouteDto } from '../violations/violation-route.dto';
import { MAX_EVIDENCE_UPLOAD_BYTES } from './evidence-image';
import { EvidenceService } from './evidence.service';

export class EvidenceRouteDto extends ViolationRouteDto {
  @IsUUID()
  evidenceId!: string;
}

@Roles('ADMIN', 'STAFF')
@SkipThrottle({ auth: true })
@Controller('houses/:houseCode/violations/:violationId/evidence')
export class EvidenceController {
  constructor(private readonly evidence: EvidenceService) {}

  @Get()
  list(@Param() params: ViolationRouteDto): Promise<EvidenceResponse[]> {
    return this.evidence.list(params.houseCode, params.violationId);
  }

  @Post()
  @UseInterceptors(
    // No `dest` or `storage`, so multer keeps the file in memory.
    FileInterceptor('file', {
      // One file field and nothing else; larger files are refused with 413
      // while still streaming in, before they fill memory.
      limits: {
        fileSize: MAX_EVIDENCE_UPLOAD_BYTES,
        files: 1,
        fields: 0,
        parts: 1,
      },
    }),
  )
  upload(
    @Param() params: ViolationRouteDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<EvidenceResponse> {
    return this.evidence.upload(
      params.houseCode,
      params.violationId,
      file?.buffer,
      toAuditActor(user),
    );
  }

  @Delete(':evidenceId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param() params: EvidenceRouteDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    return this.evidence.remove(
      params.houseCode,
      params.violationId,
      params.evidenceId,
      toAuditActor(user),
    );
  }
}
