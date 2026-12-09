"use server";

import { strapiWriteToken } from "@/lib/payments/strapi-token";
import { requireAdmin } from "@/lib/auth/guards";
import { cookies } from "next/headers";
import { updatePayment, deletePayment } from "@/lib/services/payment.service";
import type { CreatePaymentInput } from "@/lib/services/payment.service";

export async function updatePaymentAction(
  documentId: string,
  paymentData: Partial<CreatePaymentInput>
) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return { success: false, message: guard.message };
    const cookieStore = await cookies();
    const token = cookieStore.get("auth_token")?.value;

    if (!token) {
      return { success: false, message: "Unauthorized" };
    }

    if (!documentId) {
      return { success: false, message: "Payment document ID is required" };
    }

    const result = await updatePayment(documentId, paymentData, strapiWriteToken(guard.token));

    return {
      success: true,
      message: "Payment updated successfully",
      data: result,
    };
  } catch (error) {
    console.error("Update payment error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to update payment",
    };
  }
}

export async function deletePaymentAction(documentId: string) {
  try {
    const guard = await requireAdmin();
    if (!guard.ok) return { success: false, message: guard.message };
    const cookieStore = await cookies();
    const token = cookieStore.get("auth_token")?.value;

    if (!token) {
      return { success: false, message: "Unauthorized" };
    }

    if (!documentId) {
      return { success: false, message: "Payment document ID is required" };
    }

    await deletePayment(documentId, strapiWriteToken(guard.token));

    return {
      success: true,
      message: "Payment deleted successfully",
    };
  } catch (error) {
    console.error("Delete payment error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to delete payment",
    };
  }
}
