import { DynamicModule, Module } from '@nestjs/common';
import { ApplicationRole } from '../../app.module';
import { AuditModule } from '../audit/audit.module';
import { ProcessingService } from './processing.service';
import { DeduplicationEngine } from './services/deduplication.engine';
import { ParsingService } from './services/parsing.service';
import { StorageService } from './services/storage.service';
import { TransformationService } from './services/transformation.service';
import { ValidationService } from './services/validation.service';
import { ProcessingWorker } from './workers/processing.worker';

@Module({})
export class ProcessingModule {
  static register(role: ApplicationRole): DynamicModule {
    return {
      module: ProcessingModule,
      global: true,
      imports: [AuditModule],
      providers: [
        ProcessingService,
        ParsingService,
        ValidationService,
        TransformationService,
        DeduplicationEngine,
        StorageService,
        ...(role === 'worker' ? [ProcessingWorker] : []),
      ],
      exports: [ProcessingService, ParsingService, ValidationService],
    };
  }
}
