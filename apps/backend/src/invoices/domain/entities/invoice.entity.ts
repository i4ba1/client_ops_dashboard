import { Invoice, InvoiceStatus, InvoiceLineItem, Prisma } from '@prisma/client';

export type InvoiceWithLines = Invoice & {
  lineItems: InvoiceLineItem[];
  client?: { id: string; name: string } | null;
};

export type { InvoiceStatus, InvoiceLineItem, Prisma };

export interface ListInvoicesFilter {
  clientId?: string;
  status?: InvoiceStatus;
  search?: string;
  page: number;
  limit: number;
}

export interface ListInvoicesResult {
  items: InvoiceWithLines[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IInvoiceRepository {
  findById(id: string): Promise<InvoiceWithLines | null>;
  findByNumber(invoiceNumber: string): Promise<Invoice | null>;
  list(filter: ListInvoicesFilter): Promise<ListInvoicesResult>;
  /**
   * Creates an invoice plus its line items in a single transaction.
   * Totals are computed server-side and the persisted `subtotal`/`total`
   * come from the line items, never from the request body.
   */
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
  }): Promise<InvoiceWithLines>;
  update(id: string, patch: Partial<{
    status: InvoiceStatus;
    dueDate: Date;
    notes: string | null;
  }>): Promise<InvoiceWithLines>;
  /**
   * Atomically flags every non-PAID invoice whose `dueDate < now` as
   * OVERDUE. Returns the IDs that actually changed status (i.e. the
   * "newly overdue" set, used to dedupe webhook notifications).
   */
  flagOverdue(now: Date): Promise<Array<{ id: string; invoiceNumber: string; clientId: string }>>;
  findOverdueTasks(now: Date): Promise<Array<{ id: string; title: string; projectName: string; dueDate: Date }>>;
}

export interface IInvoiceLineItemRepository {
  // Reserved for future line-item-only operations. v1 uses
  // `createWithLines` which creates the invoice + lines atomically.
}
