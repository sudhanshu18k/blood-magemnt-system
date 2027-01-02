import "server-only";

import { getAdminDb } from "@/lib/firebase/admin";
import { toInventoryItemDTO } from "@/lib/services/inventory-service";
import { toAppointmentDTOFromDoc } from "@/lib/services/patient-service";
import { formatDisplayTime, getTodayIstDateString } from "@/lib/utils/date";
import type {
  AppointmentDTO,
  AppointmentDoc,
  ClinicNotificationDTO,
  InventoryItemDTO,
  InventoryItemDoc,
} from "@/types/domain";

export function buildClinicNotifications(params: {
  lowStockItems: InventoryItemDTO[];
  todaysAppointments: AppointmentDTO[];
}): ClinicNotificationDTO[] {
  const notifications: ClinicNotificationDTO[] = [];

  const sortedLowStock = [...params.lowStockItems].sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  for (const item of sortedLowStock) {
    notifications.push({
      id: `low-stock:${item.id}`,
      kind: "low_stock",
      title: `Low stock: ${item.name}`,
      description: `${item.availableQuantity} ${item.unit} available (min ${item.minimumStockQuantity} ${item.unit})`,
      meta: item.category,
      href: "/inventory?lowStock=1",
    });
  }

  const upcomingAppointments = params.todaysAppointments
    .filter((appt) => appt.status === "scheduled")
    .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

  for (const appt of upcomingAppointments) {
    const timeLabel = formatDisplayTime(appt.scheduledTime);
    notifications.push({
      id: `appt:${appt.id}`,
      kind: "appointment",
      title: `${appt.patientNameSnapshot} · ${timeLabel}`,
      description: `${appt.visitType === "walk_in" ? "Walk-in" : "Scheduled"} visit (${appt.patientCodeSnapshot})`,
      meta: timeLabel,
      href: "/appointments",
    });
  }

  return notifications;
}

export async function getClinicNotifications(
  clinicId: string
): Promise<ClinicNotificationDTO[]> {
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);
  const todayDateIst = getTodayIstDateString();

  const [lowStockSnap, todaysApptsSnap] = await Promise.all([
    clinicRef
      .collection("inventoryItems")
      .where("isLowStock", "==", true)
      .get(),
    clinicRef
      .collection("appointments")
      .where("scheduledDate", "==", todayDateIst)
      .get(),
  ]);

  const lowStockItems = lowStockSnap.docs.map((d) =>
    toInventoryItemDTO(d.data() as InventoryItemDoc)
  );
  const todaysAppointments = todaysApptsSnap.docs.map((d) =>
    toAppointmentDTOFromDoc(d.data() as AppointmentDoc)
  );

  return buildClinicNotifications({ lowStockItems, todaysAppointments });
}
