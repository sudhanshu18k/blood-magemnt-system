import { describe, expect, it } from "vitest";
import {
  computeInvoiceTotals,
  createInvoiceSchema,
  formatInvoiceNumber,
  formatReceiptNumber,
  recordPaymentSchema,
} from "../billing";
import {
  adjustStockSchema,
  computeStockAfterAdjustment,
  createInventoryItemSchema,
} from "../inventory";

describe("billing integer-paise arithmetic & validation", () => {
  it("computes exact subtotal, discount, net, and status transitions", () => {
    const unpaid = computeInvoiceTotals({
      lineItems: [{ amountPaise: 45000 }, { amountPaise: 30000 }],
      discountPaise: 5000,
      paidAmountPaise: 0,
    });
    expect(unpaid.subtotalPaise).toBe(75000);
    expect(unpaid.netAmountPaise).toBe(70000);
    expect(unpaid.balanceDuePaise).toBe(70000);
    expect(unpaid.status).toBe("unpaid");

    const partial = computeInvoiceTotals({
      lineItems: [{ amountPaise: 75000 }],
      discountPaise: 5000,
      paidAmountPaise: 25000,
    });
    expect(partial.balanceDuePaise).toBe(45000);
    expect(partial.status).toBe("partial");

    const paid = computeInvoiceTotals({
      lineItems: [{ amountPaise: 75000 }],
      discountPaise: 5000,
      paidAmountPaise: 70000,
    });
    expect(paid.balanceDuePaise).toBe(0);
    expect(paid.status).toBe("paid");
  });

  it("rejects overpayment, excessive discounts, and non-integer paise", () => {
    expect(() =>
      computeInvoiceTotals({
        lineItems: [{ amountPaise: 50000 }],
        discountPaise: 60000,
        paidAmountPaise: 0,
      })
    ).toThrow();

    expect(() =>
      computeInvoiceTotals({
        lineItems: [{ amountPaise: 50000 }],
        discountPaise: 0,
        paidAmountPaise: 50001,
      })
    ).toThrow();

    expect(() =>
      computeInvoiceTotals({
        lineItems: [{ amountPaise: 100.5 }],
        discountPaise: 0,
        paidAmountPaise: 0,
      })
    ).toThrow();
  });

  it("validates invoice & cash/UPI payment schemas strictly", () => {
    expect(
      createInvoiceSchema.safeParse({
        patientId: "pat_1",
        invoiceDate: "2027-01-01",
        lineItems: [{ description: "CBC", amountPaise: 35000 }],
        discountPaise: 5000,
        notes: "",
      }).success
    ).toBe(true);

    expect(
      recordPaymentSchema.safeParse({
        invoiceId: "inv_1",
        amountPaise: 20000,
        method: "upi",
        upiReference: "UTR123456",
        paymentDate: "2027-01-01",
        notes: "",
      }).success
    ).toBe(true);

    expect(
      recordPaymentSchema.safeParse({
        invoiceId: "inv_1",
        amountPaise: 0,
        method: "cash",
        upiReference: "",
        paymentDate: "2027-01-01",
        notes: "",
      }).success
    ).toBe(false);
  });

  it("formats invoice and receipt sequential numbers", () => {
    expect(formatInvoiceNumber("2027-01-01", 12)).toBe("INV-20270101-0012");
    expect(formatReceiptNumber("2027-01-01", 3)).toBe("RCPT-20270101-0003");
  });
});

describe("inventory & stock adjustment guards", () => {
  it("computes low-stock status transitions and blocks negative stock", () => {
    const low = computeStockAfterAdjustment(10, -5, 5);
    expect(low.newQuantity).toBe(5);
    expect(low.isLowStock).toBe(true);

    const ok = computeStockAfterAdjustment(5, 10, 5);
    expect(ok.newQuantity).toBe(15);
    expect(ok.isLowStock).toBe(false);

    expect(() => computeStockAfterAdjustment(3, -5, 2)).toThrow();
  });

  it("validates inventory item and adjustment schemas", () => {
    expect(
      createInventoryItemSchema.safeParse({
        name: "EDTA Tubes",
        category: "Vacutainers",
        unit: "pcs",
        availableQuantity: 50,
        minimumStockQuantity: 10,
        notes: "",
      }).success
    ).toBe(true);

    expect(
      adjustStockSchema.safeParse({
        delta: 0,
        reason: "No change",
      }).success
    ).toBe(false);
  });
});
