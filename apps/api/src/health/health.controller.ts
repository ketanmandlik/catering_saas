import { Controller, Get, Optional } from '@nestjs/common';
import type { ApiResponse } from '@caterly/contracts';
import { DataSource } from 'typeorm';
import { ApiError } from '../api-errors';

@Controller('health')
export class HealthController {
  constructor(@Optional() private readonly database?: DataSource) {}

  @Get()
  check(): ApiResponse<{ status: string; service: string; timestamp: string }> {
    return {
      success: true,
      data: {
        status: 'ok',
        service: 'Caterly API',
        timestamp: new Date().toISOString(),
      },
    };
  }

  @Get('ready')
  async ready() {
    if (!this.database?.isInitialized) {
      throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'Database is unavailable.');
    }
    try {
      await this.database.query('SELECT 1');
      if (await this.database.showMigrations()) {
        throw new ApiError(503, 'MIGRATIONS_PENDING', 'Database migrations are pending.');
      }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'Database is unavailable.');
    }
    return { success: true, data: { status: 'ready' } };
  }
}

