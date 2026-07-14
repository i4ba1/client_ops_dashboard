import { Injectable } from '@nestjs/common';
import { Prisma, Invoice, InvoiceStatus, TaskStatus } from '@prisma/client';
import { PrismaService } from '../../../config/prisma.service';
import {
  IInvoiceRepository,
  InvoiceWithLines,
  ListInvoicesFilter,
  ListInvoicesResult,
} from '../../domain/entities/invoice.entity';

type IncludeShape = { lineItems: true; client: { select: { id: true; name: true } } };
const INCLUDE: IncludeShape = { lineItems: true, client: { select: { id: true, name: true } } };

@Injectable()
export class PrismaInvoiceRepository implements IInvoiceRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<InvoiceWithLines | null> {
    return this.prisma.invoice.findUnique({
      where: { id },
      include: INCLUDE,
    }) as unknown as Promise<InvoiceWithLines | null>;
  }

  findByNumber(invoiceNumber: string): Promise<Invoice | null> {
    return this.prisma.invoice.findUnique({ where: { invoiceNumber } });
  }

  async list(filter: ListInvoicesFilter): Promise<ListInvoicesResult> {
    const where: Prisma.InvoiceWhereInput = {};
    if (filter.clientId) where.clientId = filter.clientId;
    if (filter.status) where.status = filter.status;
    if (filter.search) {
      where.OR = [
        { invoiceNumber: { contains: filter.search, mode: 'insensitive' } },
      ];
    }
    const skip = (filter.page - 1) * filter.limit;
    const [items, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: filter.limit,
        include: INCLUDE,
      }),
      this.prisma.invoice.count({ where }),
    ]);
    return {
      items: items as unknown as InvoiceWithLines[],
      total,
      page: filter.page,
      limit: filter.limit,
      totalPages: Math.ceil(total / filter.limit),
    };
  }

  createWithLines(input: {
    clientId: string;
    projectId: string | null;
    invoiceNumber: string;
    status: InvoiceStatus;
    subtotal: Prisma.Decimal;
    tax: Prisma.Decimal;
    total: Prisma.Decimal;
    dueDate: Date;
    notes?: string | null;
    lineItems: Array<{ description: string; quantity: number; unitPrice: Prisma.Decimal }>;
  }): Promise<InvoiceWithLines> {
    return this.prisma.invoice.create({
      data: {
        clientId: input.clientId,
        projectId: input.projectId,
        invoiceNumber: input.invoiceNumber,
        status: input.status,
        subtotal: input.subtotal,
        tax: input.tax,
        total: input.total,
        dueDate: input.dueDate,
        notes: input.notes ?? null,
        lineItems: { create: input.lineItems },
      },
      include: INCLUDE,
    }) as unknown as Promise<InvoiceWithLines>;
  }

  update(
    id: string,
    patch: Partial<{
      status: InvoiceStatus;
      dueDate: Date;
      notes: string | null;
    }>,
  ): Promise<InvoiceWithLines> {
    return this.prisma.invoice.update({
      where: { id },
      data: patch,
      include: INCLUDE,
    }) as unknown as Promise<InvoiceWithLines>;
  }

  /**
   * Flags every SENT invoice whose dueDate has passed as OVERDUE.
   * Returns the IDs of rows that actually changed status so the caller
   * can dedupe downstream side effects (webhook notifications).
   *
   * Implementation: we read the candidate set first, then attempt an
   * update per row filtered on `status = SENT` so a concurrent flip
   * (e.g. an admin clicking "mark paid") doesn't double-notify. The
   * `update` returns the row only if the WHERE matched, so we know we
   * were the writer.
   *
   * Note: we use this two-step approach instead of
   * `updateManyAndReturn` because that helper is Prisma 5.22+; we
   * are on 5.20.
   */
  async flagOverdue(now: Date): Promise<Array<{ id: string; invoiceNumber: string; clientId: string }>> {
    const candidates = await this.prisma.invoice.findMany({
      where: { status: 'SENT', dueDate: { lt: now } },
      select: { id: true, invoiceNumber: true, clientId: true },
    });
    const flipped: Array<{ id: string; invoiceNumber: string; clientId: string }> = [];
    for (const c of candidates) {
      const updated = await this.prisma.invoice.updateMany({
        where: { id: c.id, status: 'SENT' },
        data: { status: 'OVERDUE' },
      });
      if (updated.count === 1) flipped.push(c);
    }
    return flipped;
  }

  async findOverdueTasks(
    now: Date,
  ): Promise<Array<{ id: string; title: string; projectName: string; dueDate: Date }>> {
    const rows = await this.prisma.task.findMany({
      where: {
        dueDate: { lt: now },
        status: { not: TaskStatus.DONE },
        notifiedOverdue: false,
      },
      include: { project: { select: { name: true } } },
    });
    const ids = rows.map((r) => r.id);
    if (ids.length > 0) {
      // Atomically flip the flag so a second run in the same window
      // doesn't re-notify. The flag is what the WHERE clause checks
      // next time.
      await this.prisma.task.updateMany({ where: { id: { in: ids } }, data: { notifiedOverdue: true } });
    }
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      projectName: r.project?.name ?? '?',
      dueDate: r.dueDate as Date,
    }));
  }
}
