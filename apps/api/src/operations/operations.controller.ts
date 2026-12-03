import { BookingStatus, InquiryStatus } from '@caterly/contracts';
import { Body, Controller, Delete, Get, Header, Headers, Ip, Param, Patch, Post, Put, Query, StreamableFile, UseGuards } from '@nestjs/common';
import QRCode from 'qrcode';
import { z } from 'zod';
import { ApiError, success, validate } from '../api-errors';
import { CurrentPrincipal, SessionGuard } from '../auth/session.guard';
import type { Principal } from '../auth/session.service';
import { CatalogService } from './catalog.service';
import { EventsService } from './events.service';
import { BusinessMediaService } from './media.service';
import {
  businessInput, categoryInput, confirmationInput, customerInput, date, eventFields, inquiryInput, itemInput, label,
  packageInput, paging, paymentInput, publicInquiryInput, quoteInput, staffInput, uuid,
} from './input';
import { categoryEntity, checklistTemplateEntity, customerEntity, itemEntity, packageEntity, staffEntity } from './operations.entities';
import { PublicBookingService } from './public-booking.service';
import { createQuotationPdf } from './quotation-pdf';

function tenant(principal: Principal): string {
  if (!principal.tenant) throw new ApiError(403, 'TENANT_REQUIRED', 'Choose a business to continue.');
  return principal.tenant;
}

@Controller()
@UseGuards(SessionGuard)
export class CatalogController {
  constructor(private readonly catalog: CatalogService, private readonly media: BusinessMediaService) {}

  @Get('business')
  async profile(@CurrentPrincipal() principal: Principal) {
    return success(await this.catalog.profile(principal, tenant(principal)));
  }

  @Put('business')
  async profileUpdate(@CurrentPrincipal() principal: Principal, @Body() input: unknown) {
    return success(await this.catalog.updateProfile(principal, tenant(principal), validate(businessInput, input)));
  }

  @Get('business/qr')
  async qr(@CurrentPrincipal() principal: Principal) {
    const profile = await this.catalog.profile(principal, tenant(principal));
    if (!profile.published) throw new ApiError(409, 'PAGE_UNPUBLISHED', 'Publish the booking page first.');
    const url = `${profile.publicUrl}?source=qr`;
    const dataUrl = await QRCode.toDataURL(url, { width: 768, margin: 4, errorCorrectionLevel: 'M',
      color: { dark: '#452829', light: '#FFFFFF' } });
    return success({ url, dataUrl });
  }

  @Get('business/media')
  async listMedia(@CurrentPrincipal() principal: Principal) {
    return success(await this.media.list(principal, tenant(principal)));
  }

  @Post('business/media')
  async saveMedia(@CurrentPrincipal() principal: Principal, @Body() input: unknown) {
    const dto = validate(z.object({ kind: z.enum(['LOGO', 'GALLERY']), base64: z.string().min(24).max(436908) }), input);
    return success(await this.media.save(principal, tenant(principal), dto.kind, dto.base64));
  }

  @Delete('business/media/:id')
  async removeMedia(@CurrentPrincipal() principal: Principal, @Param('id') id: string) {
    return success(await this.media.remove(principal, tenant(principal), validate(uuid, id)));
  }

  @Get('customers')
  async customers(@CurrentPrincipal() principal: Principal, @Query() input: unknown) {
    return success(await this.catalog.list(principal, tenant(principal), customerEntity, validate(paging, input)));
  }

  @Post('customers')
  async createCustomer(@CurrentPrincipal() principal: Principal, @Body() input: unknown) {
    return success(await this.catalog.save(principal, tenant(principal), customerEntity, validate(customerInput, input)));
  }

  @Put('customers/:id')
  async updateCustomer(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Body() input: unknown) {
    return success(await this.catalog.save(principal, tenant(principal), customerEntity, validate(customerInput, input), validate(uuid, id)));
  }

  @Get('menu/categories')
  async categories(@CurrentPrincipal() principal: Principal, @Query() input: unknown) {
    return success(await this.catalog.list(principal, tenant(principal), categoryEntity, validate(paging, input)));
  }

  @Post('menu/categories')
  async createCategory(@CurrentPrincipal() principal: Principal, @Body() input: unknown) {
    return success(await this.catalog.save(principal, tenant(principal), categoryEntity, validate(categoryInput, input)));
  }

  @Put('menu/categories/:id')
  async updateCategory(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Body() input: unknown) {
    return success(await this.catalog.save(principal, tenant(principal), categoryEntity, validate(categoryInput, input), validate(uuid, id)));
  }

  @Get('menu/items')
  async items(@CurrentPrincipal() principal: Principal, @Query() input: unknown) {
    return success(await this.catalog.list(principal, tenant(principal), itemEntity, validate(paging, input)));
  }

  @Post('menu/items')
  async createItem(@CurrentPrincipal() principal: Principal, @Body() input: unknown) {
    return success(await this.catalog.save(principal, tenant(principal), itemEntity, validate(itemInput, input), undefined, 'MENU_ITEMS'));
  }

  @Put('menu/items/:id')
  async updateItem(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Body() input: unknown) {
    return success(await this.catalog.save(principal, tenant(principal), itemEntity, validate(itemInput, input), validate(uuid, id), 'MENU_ITEMS'));
  }

  @Get('menu/packages')
  async packages(@CurrentPrincipal() principal: Principal, @Query() input: unknown) {
    return success(await this.catalog.list(principal, tenant(principal), packageEntity, validate(paging, input)));
  }

  @Post('menu/packages')
  async createPackage(@CurrentPrincipal() principal: Principal, @Body() input: unknown) {
    return success(await this.catalog.save(principal, tenant(principal), packageEntity, validate(packageInput, input)));
  }

  @Put('menu/packages/:id')
  async updatePackage(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Body() input: unknown) {
    return success(await this.catalog.save(principal, tenant(principal), packageEntity, validate(packageInput, input), validate(uuid, id)));
  }

  @Get('staff')
  async staff(@CurrentPrincipal() principal: Principal, @Query() input: unknown) {
    return success(await this.catalog.list(principal, tenant(principal), staffEntity, validate(paging, input), 'STAFF_SCHEDULING'));
  }

  @Post('staff')
  async createStaff(@CurrentPrincipal() principal: Principal, @Body() input: unknown) {
    return success(await this.catalog.save(principal, tenant(principal), staffEntity, validate(staffInput, input), undefined, 'STAFF_SCHEDULING'));
  }

  @Put('staff/:id')
  async updateStaff(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Body() input: unknown) {
    return success(await this.catalog.save(principal, tenant(principal), staffEntity, validate(staffInput, input), validate(uuid, id), 'STAFF_SCHEDULING'));
  }

  @Get('checklist/templates')
  async checklistTemplates(@CurrentPrincipal() principal: Principal, @Query() input: unknown) {
    return success(await this.catalog.list(principal, tenant(principal), checklistTemplateEntity, validate(paging, input), 'CHECKLISTS'));
  }

  @Post('checklist/templates')
  async createTemplate(@CurrentPrincipal() principal: Principal, @Body() input: unknown) {
    const dto = validate(z.object({ name: label(180) }), input);
    return success(await this.catalog.save(principal, tenant(principal), checklistTemplateEntity, dto, undefined, 'CHECKLISTS'));
  }

  @Put('checklist/templates/:id')
  async updateTemplate(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Body() input: unknown) {
    const dto = validate(z.object({ name: label(180), archived: z.boolean().default(false) }), input);
    return success(await this.catalog.save(principal, tenant(principal), checklistTemplateEntity, dto, validate(uuid, id), 'CHECKLISTS'));
  }
}

@Controller()
@UseGuards(SessionGuard)
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get('inquiries')
  async inquiries(@CurrentPrincipal() principal: Principal, @Query() input: unknown) {
    const dto = validate(paging.extend({ status: z.nativeEnum(InquiryStatus).optional() }), input);
    return success(await this.events.inquiries(principal, tenant(principal), dto.page, dto.pageSize, dto.status));
  }

  @Get('reminders')
  async reminders(@CurrentPrincipal() principal: Principal) {
    return success(await this.events.reminders(principal, tenant(principal)));
  }

  @Post('inquiries')
  async createInquiry(@CurrentPrincipal() principal: Principal, @Body() input: unknown, @Headers('idempotency-key') key: string) {
    return success(await this.events.createInquiry(principal, tenant(principal), validate(inquiryInput, input), validate(uuid, key)));
  }

  @Get('inquiries/:id')
  async inquiry(@CurrentPrincipal() principal: Principal, @Param('id') id: string) {
    return success(await this.events.inquiry(principal, tenant(principal), validate(uuid, id)));
  }

  @Put('inquiries/:id')
  async editInquiry(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Body() body: unknown) {
    return success(await this.events.editInquiry(principal, tenant(principal), validate(uuid, id), validate(eventFields, body)));
  }

  @Patch('inquiries/:id/status')
  async inquiryStatus(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Body() input: unknown) {
    const dto = validate(z.object({ status: z.nativeEnum(InquiryStatus) }), input);
    return success(await this.events.inquiryStatus(principal, tenant(principal), validate(uuid, id), dto.status));
  }

  @Post('inquiries/:id/convert')
  async convert(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Body() input: unknown,
    @Headers('idempotency-key') key: string) {
    return success(await this.events.convert(principal, tenant(principal), validate(uuid, id), validate(confirmationInput, input), validate(uuid, key)));
  }

  @Get('inquiries/:id/quotations')
  async quotes(@CurrentPrincipal() principal: Principal, @Param('id') id: string) {
    return success(await this.events.quoteList(principal, tenant(principal), validate(uuid, id)));
  }

  @Post('inquiries/:id/quotations')
  async createQuote(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Body() input: unknown) {
    return success(await this.events.createQuote(principal, tenant(principal), validate(uuid, id), validate(quoteInput, input)));
  }

  @Post('quotations/:id/sent')
  async sent(@CurrentPrincipal() principal: Principal, @Param('id') id: string) {
    return success(await this.events.markQuoteSent(principal, tenant(principal), validate(uuid, id)));
  }

  @Get('quotations/:id/pdf')
  @Header('Cache-Control', 'private, no-store')
  async pdf(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Query('format') format?: string) {
    const quote = await this.events.quote(principal, tenant(principal), validate(uuid, id));
    const document = createQuotationPdf(quote.snapshot, quote.version);
    const filename = `caterly-quotation-${quote.id}-v${quote.version}.pdf`;
    document.end();
    if (format === 'base64') {
      const chunks: Buffer[] = [];
      for await (const chunk of document) chunks.push(Buffer.from(chunk));
      return success({ filename, dataUrl: `data:application/pdf;base64,${Buffer.concat(chunks).toString('base64')}` });
    }
    return new StreamableFile(document, {
      type: 'application/pdf', disposition: `attachment; filename="${filename}"`,
    });
  }

  @Get('bookings')
  async bookings(@CurrentPrincipal() principal: Principal, @Query() input: unknown) {
    const dto = validate(paging.extend({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(), day: date.optional() }), input);
    return success(await this.events.bookings(principal, tenant(principal), dto.page, dto.pageSize, dto.month, dto.day));
  }

  @Get('assigned-events')
  async assigned(@CurrentPrincipal() principal: Principal) {
    return success(await this.events.assignedBookings(principal, tenant(principal)));
  }

  @Get('bookings/:id')
  async booking(@CurrentPrincipal() principal: Principal, @Param('id') id: string) {
    return success(await this.events.booking(principal, tenant(principal), validate(uuid, id)));
  }

  @Patch('bookings/:id/status')
  async bookingStatus(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Body() input: unknown) {
    const dto = validate(z.object({ status: z.nativeEnum(BookingStatus) }), input);
    return success(await this.events.bookingStatus(principal, tenant(principal), validate(uuid, id), dto.status));
  }

  @Post('bookings/:id/payments')
  async payment(@CurrentPrincipal() principal: Principal, @Param('id') id: string,
    @Body() input: unknown, @Headers('idempotency-key') key: string) {
    return success(await this.events.payment(principal, tenant(principal), validate(uuid, id), validate(paymentInput, input), validate(uuid, key)));
  }

  @Post('bookings/:id/checklist')
  async checklist(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Body() input: unknown) {
    const dto = validate(z.object({ label: label(180) }), input);
    return success(await this.events.checklist(principal, tenant(principal), validate(uuid, id), dto.label));
  }

  @Patch('bookings/:id/checklist/:taskId')
  async task(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Param('taskId') taskId: string, @Body() input: unknown) {
    const dto = validate(z.object({ done: z.boolean() }), input);
    return success(await this.events.completeTask(principal, tenant(principal), validate(uuid, id), validate(uuid, taskId), dto.done));
  }

  @Post('bookings/:id/staff')
  async assign(@CurrentPrincipal() principal: Principal, @Param('id') id: string, @Body() input: unknown) {
    const dto = validate(z.object({ staffId: uuid, allowOverlap: z.boolean().default(false) }), input);
    return success(await this.events.assign(principal, tenant(principal), validate(uuid, id), dto.staffId, dto.allowOverlap));
  }
}

@Controller('public/caterers')
export class PublicBookingController {
  constructor(private readonly booking: PublicBookingService) {}

  private readonly slugFormat = z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

  @Get()
  async directory(@Query('search') search?: string) {
    const term = validate(z.string().trim().max(100).optional(), search);
    return success(await this.booking.directory(term));
  }

  @Get(':slug')
  async page(@Param('slug') slug: string) {
    return success(await this.booking.page(validate(this.slugFormat, slug)));
  }

  @Get(':slug/media/:id')
  @Header('Cache-Control', 'no-store')
  async media(@Param('slug') slug: string, @Param('id') id: string) {
    const media = await this.booking.publicMedia(validate(this.slugFormat, slug), validate(uuid, id));
    return new StreamableFile(media.bytes, { type: media.mimeType });
  }

  @Post(':slug/inquiries')
  async submit(@Param('slug') slug: string, @Body() input: unknown, @Ip() ip: string, @Headers('idempotency-key') key: string) {
    return success(await this.booking.submit(validate(this.slugFormat, slug), ip, validate(publicInquiryInput, input), validate(uuid, key)));
  }
}
