import { Inject, Injectable, Logger } from '@nestjs/common';
import { IInvoiceRepository } from '../../domain/entities/invoice.entity';
import { IClientRepository } from '../../../clients/domain/repositories/client.repository.interface';
import { IEventPublisher } from '../../../shared/domain/events';
import {
  CLIENT_REPOSITORY,
  EVENT_PUBLISHER,
  INVOICE_REPOSITORY,
} from '../../../config/tokens';
import { AppError, Result, err, ok } from '../../../shared/domain/result';
import { RequestUser } from '../../../common/decorators/current-user.decorator';
import { Prisma, InvoiceStatus } from '@prisma/client';
import { PrismaService } from '../../../config/prisma.service';

export interface InvoiceLineItemInput {
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface CreateInvoiceInput {
  clientId: string;
  projectId?: string | null;
  dueDate: Date;
  taxRate?: number; // 0–1, e.g. 0.07 for 7%
  notes?: string;
  lineItems: InvoiceLineItemInput[];
}

@Injectable()
export class CreateInvoiceUseCase {
  private readonly logger = new Logger(CreateInvoiceUseCase.name);

  constructor(
    @Inject(INVOICE_REPOSITORY) private readonly repo: IInvoiceRepository,
    @Inject(CLIENT_REPOSITORY) private readonly clients: IClientRepository,
    @Inject(EVENT_PUBLISHER) private readonly events: IEventPublisher,
    private readonly prisma: PrismaService,
  ) {}

  async execute(input: CreateInvoiceInput, actor: RequestUser) {
    if (input.lineItems.length === 0) {
      return err(AppError.validation('At least one line item is required'));
    }
    for (const li of input.lineItems) {
      if (!li.description?.trim()) {
        return err(AppError.validation('Every line item needs a description'));
      }
      if (!Number.isFinite(li.quantity) || li.quantity <= 0) {
        return err(AppError.validation('Quantity must be a positive number'));
      }
      if (!Number.isFinite(li.unitPrice) || li.unitPrice < 0) {
        return err(AppError.validation('Unit price must be >= 0'));
      }
    }
    const taxRate = input.taxRate ?? 0;
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 1) {
      return err(AppError.validation('Tax rate must be between 0 and 1'));
    }

    const client = await this.clients.findById(input.clientId);
    if (!client) return err(AppError.notFound(`Client ${input.clientId} not found`));

    // Recompute totals server-side. Never trust client-supplied subtotal/total.
    const subtotal = input.lineItems.reduce(
      (sum, li) => sum + Math.round(li.quantity * li.unitPrice * 100) / 100,
      0,
    );
    const tax = Math.round(subtotal * taxRate * 100) / 100;
    const total = Math.round((subtotal + tax) * 100) / 100;

    // Sequential invoice number scoped to the year. We allocate it inside
    // a Prisma transaction with an `upsert` on InvoiceCounter so two
    // concurrent invoice creations can't collide.
    const year = input.dueDate.getUTCFullYear();
    const invoiceNumber = await this.allocateInvoiceNumber(year);

    const invoice = await this.repo.createWithLines({
      clientId: input.clientId,
      projectId: input.projectId ?? null,
      invoiceNumber,
      status: InvoiceStatus.DRAFT,
      subtotal: new Prisma.Decimal(subtotal.toFixed(2)),
      tax: new Prisma.Decimal(tax.toFixed(2)),
      total: new Prisma.Decimal(total.toFixed(2)),
      dueDate: input.dueDate,
      notes: input.notes ?? null,
      lineItems: input.lineItems.map((li) => ({
        description: li.description,
        quantity: Math.round(li.quantity),
        unitPrice: new Prisma.Decimal(li.unitPrice.toFixed(2)),
      })),
    });

    await this.events.publish({
      type: 'invoice.created',
      payload: {
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        clientId: invoice.clientId,
        clientName: client.name,
        total: Number(invoice.total),
        actorId: actor.id,
      },
    });
    return ok(invoice);
  }

  /**
   * Atomically reserve the next invoice number for the year using a
   * Prisma upsert on the InvoiceCounter table. Two concurrent calls
   * are serialised by the unique primary key on `year`.
   */
  private async allocateInvoiceNumber(year: number): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.invoiceCounter.upsert({
        where: { year },
        create: { year, value: 1n },
        update: { value: { increment: 1n } },
      });
      // BigInt -> string with leading zeros, e.g. "INV-2026-000001".
      const padded = String(row.value).padStart(6, '0');
      return `INV-${year}-${padded}`;
    });
  }
}
