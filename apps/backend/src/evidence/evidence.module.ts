import { Module } from '@nestjs/common';

import { EvidenceController } from './evidence.controller';
import { EVIDENCE_STORAGE, createEvidenceStorage } from './evidence-storage';
import { EvidenceService } from './evidence.service';

@Module({
  controllers: [EvidenceController],
  providers: [
    EvidenceService,
    { provide: EVIDENCE_STORAGE, useFactory: () => createEvidenceStorage() },
  ],
})
export class EvidenceModule {}
