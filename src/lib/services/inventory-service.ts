import "server-only";

import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { NotFoundError, ValidationError } from "@/lib/utils/errors";
import {
  computeStockAfterAdjustment,
  type AdjustStockInput,
  type CreateInventoryItemInput,
  type UpdateInventoryItemInput,
} from "@/lib/validation/inventory";
import type {
  InventoryItemDTO,
  InventoryItemDoc,
  StockAdjustmentDTO,
  StockAdjustmentDoc,
} from "@/types/domain";

export function toInventoryItemDTO(doc: InventoryItemDoc): InventoryItemDTO {
  return {
    id: doc.id,
    name: doc.name,
    category: doc.category,
    unit: doc.unit,
    availableQuantity: doc.availableQuantity,
    minimumStockQuantity: doc.minimumStockQuantity,
    isLowStock: doc.isLowStock,
    notes: doc.notes,
    createdAtIso: doc.createdAt.toDate().toISOString(),
    updatedAtIso: doc.updatedAt.toDate().toISOString(),
  };
}

export function toStockAdjustmentDTO(
  doc: StockAdjustmentDoc
): StockAdjustmentDTO {
  return {
    id: doc.id,
    itemId: doc.itemId,
    itemNameSnapshot: doc.itemNameSnapshot,
    delta: doc.delta,
    previousQuantity: doc.previousQuantity,
    newQuantity: doc.newQuantity,
    reason: doc.reason,
    adjustedByUserId: doc.adjustedByUserId,
    createdAtIso: doc.createdAt.toDate().toISOString(),
  };
}

export async function listInventoryForClinic(
  clinicId: string,
  options?: { lowStockOnly?: boolean; query?: string }
): Promise<InventoryItemDTO[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("inventoryItems")
    .orderBy("nameLower", "asc")
    .limit(250)
    .get();

  let items = snap.docs.map((d) =>
    toInventoryItemDTO(d.data() as InventoryItemDoc)
  );

  if (options?.lowStockOnly) {
    items = items.filter((item) => item.isLowStock);
  }

  const q = options?.query?.trim().toLowerCase();
  if (q) {
    items = items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }

  return items;
}

export async function listRecentStockAdjustments(
  clinicId: string,
  limit = 25
): Promise<StockAdjustmentDTO[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("clinics")
    .doc(clinicId)
    .collection("stockAdjustments")
    .orderBy("createdAt", "desc")
    .limit(limit)
    .get();

  return snap.docs.map((d) =>
    toStockAdjustmentDTO(d.data() as StockAdjustmentDoc)
  );
}

export async function createInventoryItemForClinic(params: {
  clinicId: string;
  actorUserId: string;
  input: CreateInventoryItemInput;
}): Promise<InventoryItemDTO> {
  const { clinicId, actorUserId, input } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);

  const created = await db.runTransaction(async (tx) => {
    const itemRef = clinicRef.collection("inventoryItems").doc();
    const now = Timestamp.now();
    const isLowStock = input.availableQuantity <= input.minimumStockQuantity;

    const doc: InventoryItemDoc = {
      id: itemRef.id,
      name: input.name,
      nameLower: input.name.toLowerCase(),
      category: input.category,
      unit: input.unit,
      availableQuantity: input.availableQuantity,
      minimumStockQuantity: input.minimumStockQuantity,
      isLowStock,
      notes: input.notes.trim() || null,
      createdAt: now,
      updatedAt: now,
    };

    tx.set(itemRef, doc);

    if (input.availableQuantity > 0) {
      const adjRef = clinicRef.collection("stockAdjustments").doc();
      tx.set(adjRef, {
        id: adjRef.id,
        itemId: itemRef.id,
        itemNameSnapshot: input.name,
        delta: input.availableQuantity,
        previousQuantity: 0,
        newQuantity: input.availableQuantity,
        reason: "Initial opening stock",
        adjustedByUserId: actorUserId,
        createdAt: now,
      });
    }

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "inventory",
      entityId: itemRef.id,
      action: "inventory.item_created",
      metadata: {
        name: input.name,
        availableQuantity: input.availableQuantity,
        minimumStockQuantity: input.minimumStockQuantity,
      },
      createdAt: now,
    });

    return doc;
  });

  return toInventoryItemDTO(created);
}

export async function updateInventoryItemForClinic(params: {
  clinicId: string;
  actorUserId: string;
  itemId: string;
  input: UpdateInventoryItemInput;
}): Promise<InventoryItemDTO> {
  const { clinicId, actorUserId, itemId, input } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);
  const itemRef = clinicRef.collection("inventoryItems").doc(itemId);

  const updated = await db.runTransaction(async (tx) => {
    const snap = await tx.get(itemRef);
    if (!snap.exists) {
      throw new NotFoundError("Inventory item not found.");
    }
    const existing = snap.data() as InventoryItemDoc;
    const now = Timestamp.now();
    const isLowStock = existing.availableQuantity <= input.minimumStockQuantity;

    const updates: Partial<InventoryItemDoc> = {
      name: input.name,
      nameLower: input.name.toLowerCase(),
      category: input.category,
      unit: input.unit,
      minimumStockQuantity: input.minimumStockQuantity,
      isLowStock,
      notes: input.notes.trim() || null,
      updatedAt: now,
    };

    tx.update(itemRef, updates);

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "inventory",
      entityId: itemId,
      action: "inventory.item_updated",
      metadata: {
        name: input.name,
        minimumStockQuantity: input.minimumStockQuantity,
      },
      createdAt: now,
    });

    return { ...existing, ...updates };
  });

  return toInventoryItemDTO(updated);
}

export async function adjustInventoryStockForClinic(params: {
  clinicId: string;
  actorUserId: string;
  itemId: string;
  input: AdjustStockInput;
}): Promise<{ item: InventoryItemDTO; adjustment: StockAdjustmentDTO }> {
  const { clinicId, actorUserId, itemId, input } = params;
  const db = getAdminDb();
  const clinicRef = db.collection("clinics").doc(clinicId);
  const itemRef = clinicRef.collection("inventoryItems").doc(itemId);

  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(itemRef);
    if (!snap.exists) {
      throw new NotFoundError("Inventory item not found.");
    }
    const existing = snap.data() as InventoryItemDoc;

    let nextState: { newQuantity: number; isLowStock: boolean };
    try {
      nextState = computeStockAfterAdjustment(
        existing.availableQuantity,
        input.delta,
        existing.minimumStockQuantity
      );
    } catch (err) {
      throw new ValidationError(
        err instanceof Error ? err.message : "Invalid stock adjustment."
      );
    }

    const now = Timestamp.now();
    tx.update(itemRef, {
      availableQuantity: nextState.newQuantity,
      isLowStock: nextState.isLowStock,
      updatedAt: now,
    });

    const adjRef = clinicRef.collection("stockAdjustments").doc();
    const adjustmentDoc: StockAdjustmentDoc = {
      id: adjRef.id,
      itemId: existing.id,
      itemNameSnapshot: existing.name,
      delta: input.delta,
      previousQuantity: existing.availableQuantity,
      newQuantity: nextState.newQuantity,
      reason: input.reason.trim(),
      adjustedByUserId: actorUserId,
      createdAt: now,
    };
    tx.set(adjRef, adjustmentDoc);

    const auditRef = clinicRef.collection("auditLogs").doc();
    tx.set(auditRef, {
      id: auditRef.id,
      actorUserId,
      entityType: "inventory",
      entityId: existing.id,
      action: "inventory.stock_adjusted",
      metadata: {
        delta: input.delta,
        previousQuantity: existing.availableQuantity,
        newQuantity: nextState.newQuantity,
        isLowStock: nextState.isLowStock,
      },
      createdAt: now,
    });

    const updatedDoc: InventoryItemDoc = {
      ...existing,
      availableQuantity: nextState.newQuantity,
      isLowStock: nextState.isLowStock,
      updatedAt: now,
    };

    return { updatedDoc, adjustmentDoc };
  });

  return {
    item: toInventoryItemDTO(result.updatedDoc),
    adjustment: toStockAdjustmentDTO(result.adjustmentDoc),
  };
}
