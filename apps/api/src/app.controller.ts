import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get('health')
  health(): { status: 'ok'; service: 'acolhe-api' } {
    return { status: 'ok', service: 'acolhe-api' };
  }
}
