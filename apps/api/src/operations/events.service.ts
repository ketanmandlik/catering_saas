import { BookingStatus, InquiryStatus, PaymentType } from '@caterly/contracts';
import { Injectable } from '@nestjs/common';
import { Between, DataSource, EntityManager, In, LessThanOrEqual } from 'typeorm';
import type { z } from 'zod';
import { ApiError } from '../api-errors';
import { auditLogEntity, phoneEntity } from '../auth/auth.entities';
import type { Principal } from '../auth/session.service';
import { TenantsService } from '../auth/tenants.service';
import { EntitlementService } from '../subscriptions/entitlement.service';
import { missingResource, operators, tenantLock } from './catalog.service';
import type { confirmationInput, eventFields, inquiryInput, paymentInput, quoteInput } from './input';
import { assignmentEntity, bookingEntity, checklistEntity, customerEntity, inquiryEntity,
  itemEntity, packageEntity, paymentEntity, quoteEntity, staffEntity, type QuoteSnapshot } from './operations.entities';
import { calculateQuote } from './quotation';

const active = [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS];
const transitions: Partial<Record<BookingStatus, readonly BookingStatus[]>> = {
  CONFIRMED: [BookingStatus.IN_PROGRESS, BookingStatus.CANCELLED],
  IN_PROGRESS: [BookingStatus.COMPLETED, BookingStatus.CANCELLED],
};
const inquiryTransitions: Partial<Record<InquiryStatus, readonly InquiryStatus[]>> = {
  NEW_INQUIRY: [InquiryStatus.NEGOTIATION, InquiryStatus.CANCELLED],
  QUOTATION_SENT: [InquiryStatus.NEGOTIATION, InquiryStatus.AWAITING_CONFIRMATION, InquiryStatus.CANCELLED],
  NEGOTIATION: [InquiryStatus.QUOTATION_SENT, InquiryStatus.AWAITING_CONFIRMATION, InquiryStatus.CANCELLED],
  AWAITING_CONFIRMATION: [InquiryStatus.NEGOTIATION, InquiryStatus.CANCELLED],
};

@Injectable()
export class EventsService {
  constructor(
    private readonly database: DataSource,
    private readonly tenants: TenantsService,
    private readonly entitlements: EntitlementService,
  ) {}

  async inquiries(principal: Principal, tenantId: string, page: number, pageSize: number, status?: InquiryStatus) {
    await this.tenants.requireTenant(principal, tenantId, operators);
    const [items, total] = await this.database.getRepository(inquiryEntity).findAndCount({
      where: { tenantId, ...(status && { status }) }, order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * pageSize, take: pageSize,
    });
    const customers = items.length ? await this.database.getRepository(customerEntity).findBy({
      tenantId, id: In([...new Set(items.map((row) => row.customerId))]),
    }) : [];
    const names = new Map(customers.map(({ id, name }) => [id, name]));
    return { items: items.map((item) => ({ ...item, customerName: names.get(item.customerId) })), total };
  }

  async createInquiry(principal: Principal, tenantId: string, dto: z.infer<typeof inquiryInput>, key: string) {
    await this.tenants.requireTenant(principal, tenantId, operators);
    return this.database.transaction(async (manager) => {
      await tenantLock(manager, tenantId);
      await this.entitlements.require(tenantId, 'CORE', undefined, manager);
      const existing = await manager.getRepository(inquiryEntity).findOneBy({ tenantId, requestKey: key });
      if (existing) return existing;
      return this.saveInquiry(manager, tenantId, dto, key);
    });
  }

  async inquiry(principal: Principal, tenantId: string, id: string) {
    await this.tenants.requireTenant(principal, tenantId, operators);
    const inquiry = await this.database.getRepository(inquiryEntity).findOneBy({ tenantId, id });
    if (!inquiry) throw missingResource();
    const customer = await this.database.getRepository(customerEntity).findOneByOrFail({ tenantId, id: inquiry.customerId });
    return { ...inquiry, customerName: customer.name };
  }

  async editInquiry(principal: Principal, tenantId: string, id: string, changes: z.infer<typeof eventFields>) {
    return this.mutation(principal, tenantId, async (manager) => {
      const inquiries = manager.getRepository(inquiryEntity);
      const current = await inquiries.findOneBy({ tenantId, id });
      if (!current) throw missingResource();
      if ([InquiryStatus.CONFIRMED, InquiryStatus.CANCELLED].includes(current.status)) {
        throw new ApiError(409, 'INVALID_INQUIRY_TRANSITION', 'This inquiry has already closed.');
      }
      if (changes.packageId && !await manager.getRepository(packageEntity).existsBy({ tenantId, id: changes.packageId, archived: false })) {
        throw missingResource();
      }
      const { eventDate, eventType, guestCount, timeSlot, venue, packageId } = current;
      const updated = await inquiries.save({ ...current, ...changes });
      await this.audit(manager, principal.sub, tenantId, 'INQUIRY_UPDATED', 'Inquiry', id,
        { eventDate, eventType, guestCount, timeSlot, venue, packageId }, changes);
      return updated;
    });
  }

  async saveInquiry(manager: EntityManager, tenantId: string,
    dto: z.infer<typeof eventFields> & { customerId: string; source: string }, key: string, consentAt?: Date) {
    if (!await manager.getRepository(customerEntity).existsBy({ tenantId, id: dto.customerId, archived: false })) throw missingResource();
    if (dto.packageId && !await manager.getRepository(packageEntity).existsBy({ tenantId, id: dto.packageId, archived: false })) throw missingResource();
    const inquiries = manager.getRepository(inquiryEntity);
    return inquiries.save(inquiries.create({
      tenantId, ...dto, requestKey: key, consentAt: consentAt ?? null, status: InquiryStatus.NEW_INQUIRY,
    }));
  }

  async inquiryStatus(principal: Principal, tenantId: string, id: string, status: InquiryStatus) {
    return this.mutation(principal, tenantId, async (manager) => {
      const inquiries = manager.getRepository(inquiryEntity);
      const row = await inquiries.findOneBy({ tenantId, id });
      if (!row) throw missingResource();
      if (row.status === status) return row;
      if (!inquiryTransitions[row.status]?.includes(status)) {
        throw new ApiError(409, 'INVALID_INQUIRY_TRANSITION', 'This inquiry cannot move to that status.');
      }
      const result = await inquiries.save({ ...row, status });
      await this.audit(manager, principal.sub, tenantId, 'INQUIRY_STATUS_CHANGED', 'Inquiry', id, row.status, status);
      return result;
    });
  }

  async quoteList(principal: Principal, tenantId: string, inquiryId: string) {
    await this.tenants.requireTenant(principal, tenantId, operators);
    if (!await this.database.getRepository(inquiryEntity).existsBy({ tenantId, id: inquiryId })) throw missingResource();
    return this.database.getRepository(quoteEntity).find({ where: { tenantId, inquiryId }, order: { version: 'DESC' }, take: 50 });
  }

  async quote(principal: Principal, tenantId: string, id: string) {
    await this.tenants.requireTenant(principal, tenantId, operators);
    const record = await this.database.getRepository(quoteEntity).findOneBy({ tenantId, id });
    if (!record) throw missingResource();
    return record;
  }

  async createQuote(principal: Principal, tenantId: string, inquiryId: string, dto: z.infer<typeof quoteInput>) {
    const { tenant } = await this.tenants.requireTenant(principal, tenantId, operators);
    return this.database.transaction(async (manager) => {
      await tenantLock(manager, tenantId);
      await this.entitlements.require(tenantId, 'CORE', undefined, manager);
      const inquiries = manager.getRepository(inquiryEntity);
      const inquiry = await inquiries.findOneBy({ tenantId, id: inquiryId });
      if (!inquiry) throw missingResource();
      if ([InquiryStatus.CANCELLED, InquiryStatus.CONFIRMED].includes(inquiry.status)) {
        throw new ApiError(409, 'QUOTATION_LOCKED', 'This inquiry is closed.');
      }

      const lines: QuoteSnapshot['lines'] = [];
      const addLine = (label: string, quantity: number, unitPaise: number) =>
        lines.push({ label, quantity, unitPaise, linePaise: quantity * unitPaise });
      if (dto.packageId) {
        const selected = await manager.getRepository(packageEntity).findOneBy({ tenantId, id: dto.packageId, archived: false });
        if (!selected) throw missingResource();
        addLine(selected.name, dto.guestCount, selected.pricePaise);
      } else {
        if (dto.unitPaise === undefined) throw new ApiError(422, 'VALIDATION_FAILED', 'Choose a package or enter a per-guest price.');
        addLine('Catering per guest', dto.guestCount, dto.unitPaise);
      }
      for (const item of dto.addOns) {
        const found = await manager.getRepository(itemEntity).findOneBy({ tenantId, id: item.itemId, isAddOn: true, archived: false });
        if (!found) throw missingResource();
        addLine(found.name, item.quantity, found.pricePaise);
      }
      for (const charge of dto.charges) addLine(charge.label, 1, charge.amountPaise);
      const totals = calculateQuote(lines, dto.discountPaise, dto.taxBps);
      const customer = await manager.getRepository(customerEntity).findOneByOrFail({ tenantId, id: inquiry.customerId });
      const snapshot: QuoteSnapshot = {
        tenantName: tenant.name, customerName: customer.name, eventDate: inquiry.eventDate, guestCount: dto.guestCount,
        lines, ...totals, validUntil: dto.validUntil, terms: dto.terms,
      };
      const quotes = manager.getRepository(quoteEntity);
      const previous = await quotes.findOne({ where: { tenantId, inquiryId }, order: { version: 'DESC' } });
      return quotes.save(quotes.create({
        tenantId, inquiryId, version: (previous?.version ?? 0) + 1, snapshot, totalPaise: totals.totalPaise,
      }));
    });
  }

  async markQuoteSent(principal: Principal, tenantId: string, id: string) {
    return this.mutation(principal, tenantId, async (manager) => {
      const quote = await manager.getRepository(quoteEntity).findOneBy({ tenantId, id });
      if (!quote) throw missingResource();
      const inquiries = manager.getRepository(inquiryEntity);
      const inquiry = await inquiries.findOneByOrFail({ tenantId, id: quote.inquiryId });
      if ([InquiryStatus.CANCELLED, InquiryStatus.CONFIRMED].includes(inquiry.status)) {
        throw new ApiError(409, 'QUOTATION_LOCKED', 'This inquiry is closed.');
      }
      if (inquiry.status !== InquiryStatus.QUOTATION_SENT) {
        await inquiries.update({ tenantId, id: inquiry.id }, { status: InquiryStatus.QUOTATION_SENT });
        await this.audit(manager, principal.sub, tenantId, 'QUOTATION_SENT', 'Quotation', id, inquiry.status, InquiryStatus.QUOTATION_SENT);
      }
      return { quotationId: id, inquiryStatus: InquiryStatus.QUOTATION_SENT };
    });
  }

  async convert(principal: Principal, tenantId: string, id: string, dto: z.infer<typeof confirmationInput>, key: string) {
    return this.mutation(principal, tenantId, async (manager) => {
      const inquiries = manager.getRepository(inquiryEntity);
      const inquiry = await inquiries.findOneBy({ tenantId, id });
      if (!inquiry) throw missingResource();
      const bookings = manager.getRepository(bookingEntity);
      const previous = await bookings.findOneBy({ tenantId, inquiryId: id });
      if (previous) return this.bookingSummary(manager, tenantId, previous);
      if (inquiry.status === InquiryStatus.CANCELLED) {
        throw new ApiError(409, 'INVALID_INQUIRY_TRANSITION', 'This inquiry is cancelled.');
      }
      const month = inquiry.eventDate.slice(0, 7);
      const usage = await bookings.createQueryBuilder('booking')
        .where('booking.tenantId = :tenantId AND booking.status IN (:...active)', { tenantId, active })
        .andWhere("to_char(booking.eventDate, 'YYYY-MM') = :month", { month }).getCount();
      await this.entitlements.require(tenantId, 'ACTIVE_EVENTS', usage, manager);
      let totalPaise = dto.totalPaise ?? 0;
      if (dto.quoteId) {
        const quote = await manager.getRepository(quoteEntity).findOneBy({ tenantId, id: dto.quoteId, inquiryId: id });
        if (!quote) throw missingResource();
        totalPaise = quote.totalPaise;
      }
      const booking = await bookings.save(bookings.create({
        tenantId, totalPaise, inquiryId: id, eventDate: inquiry.eventDate, venue: inquiry.venue, timeSlot: inquiry.timeSlot,
      }));
      if (dto.advance) {
        if (dto.advance.paymentType !== PaymentType.ADVANCE) throw new ApiError(422, 'VALIDATION_FAILED', 'Record an advance payment when confirming.');
        await this.recordPayment(manager, principal.sub, tenantId, booking, dto.advance, key);
      }
      await inquiries.update({ tenantId, id }, { status: InquiryStatus.CONFIRMED });
      await this.audit(manager, principal.sub, tenantId, 'BOOKING_CONFIRMED', 'Booking', booking.id, null, BookingStatus.CONFIRMED);
      return this.bookingSummary(manager, tenantId, booking);
    });
  }

  async bookings(principal: Principal, tenantId: string, page: number, pageSize: number, month?: string, day?: string) {
    await this.tenants.requireTenant(principal, tenantId, operators);
    const query = this.database.getRepository(bookingEntity).createQueryBuilder('booking')
      .where('booking.tenantId = :tenantId', { tenantId });
    if (day) query.andWhere('booking.eventDate = :day', { day });
    else if (month) query.andWhere("to_char(booking.eventDate, 'YYYY-MM') = :month", { month });
    const [items, total] = await query.orderBy('booking.eventDate', 'ASC').addOrderBy('booking.id', 'ASC')
      .skip((page - 1) * pageSize).take(pageSize).getManyAndCount();
    return { items, total };
  }

  async booking(principal: Principal, tenantId: string, id: string) {
    await this.tenants.requireTenant(principal, tenantId, operators);
    const record = await this.database.getRepository(bookingEntity).findOneBy({ tenantId, id });
    if (!record) throw missingResource();
    return this.bookingSummary(this.database.manager, tenantId, record);
  }

  async assignedBookings(principal: Principal, tenantId: string) {
    await this.tenants.requireTenant(principal, tenantId);
    const manager = this.database.manager;
    const ids = await this.assignedBookingIds(manager, principal.sub, tenantId);
    if (!ids.length) return [];
    const bookings = await manager.getRepository(bookingEntity).find({
      where: { tenantId, id: In(ids), status: In(active) }, order: { eventDate: 'ASC' }, take: 50,
    });
    const tasks = bookings.length ? await manager.getRepository(checklistEntity).find({
      where: { tenantId, bookingId: In(bookings.map(({ id }) => id)) }, order: { createdAt: 'ASC' },
    }) : [];
    return bookings.map(({ id, eventDate, timeSlot, venue, status }) => ({
      id, eventDate, timeSlot, venue, status, tasks: tasks.filter((task) => task.bookingId === id)
        .map(({ id, label, completedAt }) => ({ id, label, completedAt })),
    }));
  }

  async reminders(principal: Principal, tenantId: string) {
    await this.tenants.requireTenant(principal, tenantId, operators);
    const now = Date.now();
    const day = 86400000;
    const ist = 19800000;
    const today = new Date(now + ist).toISOString().slice(0, 10);
    const nextWeek = new Date(now + ist + 7 * day).toISOString().slice(0, 10);
    const inquiries = this.database.getRepository(inquiryEntity);
    const bookings = this.database.getRepository(bookingEntity);
    const [newInquiries, quoteFollowUps, upcomingEvents, due] = await Promise.all([
      inquiries.countBy({ tenantId, status: InquiryStatus.NEW_INQUIRY }),
      inquiries.countBy({ tenantId, status: In([InquiryStatus.QUOTATION_SENT, InquiryStatus.AWAITING_CONFIRMATION]),
        updatedAt: LessThanOrEqual(new Date(now - 2 * day)) }),
      bookings.countBy({ tenantId, status: In(active), eventDate: Between(today, nextWeek) }),
      this.database.query<Array<{ count: string }>>(`
        SELECT count(*) FROM bookings AS b
        LEFT JOIN (
          SELECT booking_id, sum(amount_paise) AS paid
          FROM payment_entries WHERE tenant_id = $1 GROUP BY booking_id
        ) AS payments ON payments.booking_id = b.id
        WHERE b.tenant_id = $1 AND b.status <> 'CANCELLED' AND b.event_date <= $2
          AND b.total_paise > COALESCE(payments.paid, 0)
      `, [tenantId, today]),
    ]);
    return { newInquiries, quoteFollowUps, upcomingEvents, balancesDue: Number(due[0].count) };
  }

  async bookingStatus(principal: Principal, tenantId: string, id: string, status: BookingStatus) {
    return this.mutation(principal, tenantId, async (manager) => {
      const bookings = manager.getRepository(bookingEntity);
      const record = await bookings.findOneBy({ tenantId, id });
      if (!record) throw missingResource();
      if (record.status === status) return this.bookingSummary(manager, tenantId, record);
      if (!transitions[record.status]?.includes(status)) {
        throw new ApiError(409, 'INVALID_BOOKING_TRANSITION', 'This booking cannot move to that status.');
      }
      const updated = await bookings.save({ ...record, status });
      await this.audit(manager, principal.sub, tenantId, 'BOOKING_STATUS_CHANGED', 'Booking', id, record.status, status);
      return this.bookingSummary(manager, tenantId, updated);
    });
  }

  async payment(principal: Principal, tenantId: string, id: string, dto: z.infer<typeof paymentInput>, key: string) {
    return this.mutation(principal, tenantId, async (manager) => {
      const booking = await manager.getRepository(bookingEntity).findOneBy({ tenantId, id });
      if (!booking) throw missingResource();
      await this.recordPayment(manager, principal.sub, tenantId, booking, dto, key);
      return this.bookingSummary(manager, tenantId, booking);
    });
  }

  async checklist(principal: Principal, tenantId: string, id: string, label: string) {
    return this.mutation(principal, tenantId, async (manager) => {
      await this.entitlements.require(tenantId, 'CHECKLISTS', undefined, manager);
      if (!await manager.getRepository(bookingEntity).existsBy({ tenantId, id })) throw missingResource();
      const tasks = manager.getRepository(checklistEntity);
      return tasks.save(tasks.create({ tenantId, bookingId: id, label }));
    });
  }

  async completeTask(principal: Principal, tenantId: string, bookingId: string, id: string, done: boolean) {
    await this.tenants.requireTenant(principal, tenantId);
    return this.database.transaction(async (manager) => {
      await tenantLock(manager, tenantId);
      await this.entitlements.require(tenantId, 'CHECKLISTS', undefined, manager);
      const { membership } = await this.tenants.requireTenant(principal, tenantId, undefined, manager);
      if (!operators.some((role) => role === membership.role)
        && !(await this.assignedBookingIds(manager, principal.sub, tenantId)).includes(bookingId)) {
        throw missingResource();
      }
      if (!await manager.getRepository(bookingEntity).existsBy({ tenantId, id: bookingId, status: In(active) })) {
        throw missingResource();
      }
      const tasks = manager.getRepository(checklistEntity);
      const task = await tasks.findOneBy({ tenantId, bookingId, id });
      if (!task) throw missingResource();
      return tasks.save({ ...task, completedAt: done ? new Date() : null, completedBy: done ? principal.sub : null });
    });
  }

  private async assignedBookingIds(manager: EntityManager, userId: string, tenantId: string) {
    const phone = await manager.getRepository(phoneEntity).findOneBy({ userId, primary: true });
    if (!phone) return [];
    const staff = await manager.getRepository(staffEntity).findBy({ tenantId, phone: phone.phone, archived: false });
    if (!staff.length) return [];
    const assignments = await manager.getRepository(assignmentEntity).findBy({ tenantId, staffId: In(staff.map(({ id }) => id)) });
    return [...new Set(assignments.map(({ bookingId }) => bookingId))];
  }

  async assign(principal: Principal, tenantId: string, bookingId: string, staffId: string, allowOverlap: boolean) {
    return this.mutation(principal, tenantId, async (manager) => {
      await this.entitlements.require(tenantId, 'STAFF_SCHEDULING', undefined, manager);
      const booking = await manager.getRepository(bookingEntity).findOneBy({ tenantId, id: bookingId });
      const staff = await manager.getRepository(staffEntity).findOneBy({ tenantId, id: staffId, archived: false });
      if (!booking || !staff) throw missingResource();
      if (!active.includes(booking.status)) throw new ApiError(409, 'BOOKING_CLOSED', 'This booking is closed.');
      if (!staff.available) throw new ApiError(409, 'STAFF_UNAVAILABLE', 'This staff member is unavailable.');
      const assignments = manager.getRepository(assignmentEntity);
      const current = await assignments.findOneBy({ tenantId, bookingId, staffId });
      if (current) return { assignment: current, overlap: false };
      const otherIds = (await assignments.findBy({ tenantId, staffId })).map((row) => row.bookingId);
      const overlap = otherIds.length > 0 && await manager.getRepository(bookingEntity).existsBy({
        tenantId, id: In(otherIds), eventDate: booking.eventDate, status: In(active),
        ...(booking.timeSlot ? { timeSlot: booking.timeSlot } : {}),
      });
      if (overlap && !allowOverlap) throw new ApiError(409, 'STAFF_OVERLAP', 'This staff member is assigned to another event.');
      const assignment = await assignments.save(assignments.create({ tenantId, bookingId, staffId }));
      return { assignment, overlap };
    });
  }

  private async mutation<T>(principal: Principal, tenantId: string, action: (manager: EntityManager) => Promise<T>): Promise<T> {
    await this.tenants.requireTenant(principal, tenantId, operators);
    return this.database.transaction(async (manager) => {
      await tenantLock(manager, tenantId);
      await this.entitlements.require(tenantId, 'CORE', undefined, manager);
      return action(manager);
    });
  }

  private async bookingSummary(manager: EntityManager, tenantId: string,
    record: { id: string; inquiryId: string; eventDate: string; totalPaise: number; timeSlot: string | null }) {
    const payments = await manager.getRepository(paymentEntity).find({ where: { tenantId, bookingId: record.id }, order: { createdAt: 'ASC' } });
    const paidPaise = payments.reduce((paid, entry) => paid + entry.amountPaise, 0);
    const tasks = await manager.getRepository(checklistEntity).find({ where: { tenantId, bookingId: record.id }, order: { createdAt: 'ASC' } });
    const assignments = await manager.getRepository(assignmentEntity).findBy({ tenantId, bookingId: record.id });
    const staff = assignments.length ? await manager.getRepository(staffEntity).findBy({ tenantId, id: In(assignments.map((row) => row.staffId)) }) : [];
    const bookings = manager.getRepository(bookingEntity);
    const sameDay = await bookings.findBy({ tenantId, eventDate: record.eventDate, status: In(active) });
    const conflict = sameDay.some((booking) => booking.id !== record.id && (!record.timeSlot || !booking.timeSlot || booking.timeSlot === record.timeSlot));
    const inquiry = await manager.getRepository(inquiryEntity).findOneByOrFail({ tenantId, id: record.inquiryId });
    const customer = await manager.getRepository(customerEntity).findOneByOrFail({ tenantId, id: inquiry.customerId });
    return { ...record, customer: { name: customer.name, phone: customer.phone }, paidPaise, balancePaise: record.totalPaise - paidPaise,
      payments, tasks, staff, conflict };
  }

  private async recordPayment(manager: EntityManager, userId: string, tenantId: string,
    booking: { id: string; totalPaise: number; status: BookingStatus }, dto: z.infer<typeof paymentInput>, key: string) {
    const amountPaise = dto.paymentType === PaymentType.REFUND
      || (dto.paymentType === PaymentType.ADJUSTMENT && dto.subtractAdjustment) ? -dto.amountPaise : dto.amountPaise;
    const entries = manager.getRepository(paymentEntity);
    const prior = await entries.findOneBy({ tenantId, requestKey: key });
    if (prior) {
      if (prior.bookingId !== booking.id || prior.amountPaise !== amountPaise || prior.method !== dto.method
        || prior.reference !== dto.reference || prior.paymentType !== dto.paymentType || prior.notes !== dto.notes) {
        throw new ApiError(409, 'IDEMPOTENCY_CONFLICT', 'Use a new request key when the payment details change.');
      }
      return prior;
    }
    if (booking.status === BookingStatus.CANCELLED && amountPaise > 0) {
      throw new ApiError(409, 'BOOKING_CLOSED', 'Only reversals can be recorded for a cancelled booking.');
    }
    const ledger = await entries.findBy({ tenantId, bookingId: booking.id });
    const total = ledger.reduce((sum, row) => sum + row.amountPaise, 0) + amountPaise;
    if (total < 0 || total > booking.totalPaise) throw new ApiError(422, 'INVALID_PAYMENT_AMOUNT', 'Amount exceeds the available balance.');
    const entry = await entries.save(entries.create({
      tenantId, bookingId: booking.id, recordedByUserId: userId, amountPaise, paymentType: dto.paymentType,
      method: dto.method, reference: dto.reference, notes: dto.notes, requestKey: key,
    }));
    await this.audit(manager, userId, tenantId, 'PAYMENT_RECORDED', 'Payment', entry.id, null, `${dto.paymentType}:${amountPaise}`);
    return entry;
  }

  private async audit(manager: EntityManager, actorUserId: string, tenantId: string, action: string, entityName: string,
    entityId: string, before: string | object | null, after: string | object) {
    await manager.getRepository(auditLogEntity).insert({
      actorUserId, tenantId, surface: 'MOBILE', action, entityName, entityId,
      beforeState: typeof before === 'string' ? { value: before } : before,
      afterState: typeof after === 'string' ? { value: after } : after,
    });
  }
}
