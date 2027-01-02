import { describe, expect, it } from "vitest";
import { buildClinicNotifications } from "../notification-service";
import type { AppointmentDTO, InventoryItemDTO } from "@/types/domain";

function makeItem(overrides: Partial<InventoryItemDTO> = {}): InventoryItemDTO {
  return {
    id: "inv_1",
    name: "EDTA Tubes",
    category: "Tubes",
    unit: "pcs",
    availableQuantity: 3,
    minimumStockQuantity: 10,
    isLowStock: true,
    notes: "",
    createdAtIso: "2027-01-01T00:00:00.000Z",
    updatedAtIso: "2027-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeAppt(overrides: Partial<AppointmentDTO> = {}): AppointmentDTO {
  return {
    id: "appt_1",
    patientId: "pat_1",
    patientCodeSnapshot: "PAT-00001",
    patientNameSnapshot: "Ramesh Kulkarni",
    patientMobileSnapshot: "9876543210",
    visitType: "scheduled",
    scheduledDate: "2027-01-01",
    scheduledTime: "10:30",
    scheduledAtIso: "2027-01-01T05:00:00.000Z",
    status: "scheduled",
    notes: "",
    convertedVisitId: null,
    convertedOrderId: null,
    createdAtIso: "2027-01-01T00:00:00.000Z",
    updatedAtIso: "2027-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("buildClinicNotifications", () => {
  it("builds low-stock inventory alerts and upcoming scheduled appointments", () => {
    const notifications = buildClinicNotifications({
      lowStockItems: [
        makeItem({ id: "inv_b", name: "Vacutainer Needles", availableQuantity: 2 }),
        makeItem({ id: "inv_a", name: "Alcohol Swabs", availableQuantity: 1 }),
      ],
      todaysAppointments: [
        makeAppt({
          id: "appt_late",
          patientNameSnapshot: "Sita Nair",
          scheduledTime: "15:00",
          visitType: "walk_in",
          status: "scheduled",
        }),
        makeAppt({
          id: "appt_done",
          patientNameSnapshot: "Done Patient",
          scheduledTime: "08:00",
          status: "completed",
        }),
        makeAppt({
          id: "appt_cancelled",
          patientNameSnapshot: "Cancelled Patient",
          scheduledTime: "09:00",
          status: "cancelled",
        }),
        makeAppt({
          id: "appt_early",
          patientNameSnapshot: "Asha Patil",
          scheduledTime: "09:30",
          visitType: "scheduled",
          status: "scheduled",
        }),
      ],
    });

    expect(notifications).toHaveLength(4);
    expect(notifications[0]).toMatchObject({
      id: "low-stock:inv_a",
      kind: "low_stock",
      href: "/inventory?lowStock=1",
    });
    expect(notifications[1]).toMatchObject({
      id: "low-stock:inv_b",
      kind: "low_stock",
    });
    expect(notifications[2]).toMatchObject({
      id: "appt:appt_early",
      kind: "appointment",
      href: "/appointments",
    });
    expect(notifications[3]).toMatchObject({
      id: "appt:appt_late",
      kind: "appointment",
      description: "Walk-in visit (PAT-00001)",
    });
  });

  it("returns empty list when there are no low-stock items or scheduled appointments", () => {
    const notifications = buildClinicNotifications({
      lowStockItems: [],
      todaysAppointments: [makeAppt({ status: "no_show" })],
    });

    expect(notifications).toEqual([]);
  });
});
