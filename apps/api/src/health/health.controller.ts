import { Controller, Get } from '@nestjs/common';
import type { ApiResponse } from '@caterly/contracts';

@Controller('health')
export class HealthController {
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
}

