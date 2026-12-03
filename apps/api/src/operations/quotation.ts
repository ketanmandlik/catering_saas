import { ApiError } from '../api-errors';
import type { QuoteSnapshot } from './operations.entities';

export function calculateQuote(lines: QuoteSnapshot['lines'], discountPaise: number, taxBps: number) {
  const subtotal = lines.reduce((total, item) => total + BigInt(item.unitPaise) * BigInt(item.quantity), 0n);
  const discount = BigInt(discountPaise);
  if (discount > subtotal) throw new ApiError(422, 'VALIDATION_FAILED', 'The discount exceeds the subtotal.');
  const taxable = subtotal - discount;
  const tax = (taxable * BigInt(taxBps) + 5000n) / 10000n;
  const total = taxable + tax;
  if (subtotal > 999999999999n || total > 999999999999n) {
    throw new ApiError(422, 'VALIDATION_FAILED', 'The amount exceeds the supported total.');
  }
  return {
    subtotalPaise: Number(subtotal), discountPaise, taxablePaise: Number(taxable),
    taxBps, taxPaise: Number(tax), totalPaise: Number(total),
  };
}
