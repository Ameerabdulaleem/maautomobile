"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  addUser,
  checkOwnPassword,
  clearSession,
  createFirstAdmin,
  currentUser,
  login,
  normaliseUsername,
  removeUser,
  type Role,
  setPassword,
} from "@/lib/invoice/auth";
import { deleteInvoice, saveInvoice, validId } from "@/lib/invoice/records";
import { saveDefaults } from "@/lib/invoice/settings";

export type FormState = { error?: string; ok?: string };

const text = (form: FormData, key: string, max = 200) => {
  const v = form.get(key);
  return typeof v === "string" ? v.slice(0, max) : "";
};

export async function setupAction(_: FormState, form: FormData): Promise<FormState> {
  const password = text(form, "password");
  if (password !== text(form, "confirm")) return { error: "The two passwords don't match." };
  const error = await createFirstAdmin(normaliseUsername(form.get("username")), text(form, "name", 80).trim(), password);
  if (error) return { error };
  redirect("/invoice");
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const error = await login(normaliseUsername(form.get("username")), text(form, "password"));
  if (error) return { error };
  redirect("/invoice");
}

export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect("/invoice/login");
}

async function admin() {
  const me = await currentUser();
  if (!me || me.role !== "admin") throw new Error("Only the admin can do this.");
  return me;
}

export async function addUserAction(_: FormState, form: FormData): Promise<FormState> {
  await admin();
  const password = text(form, "password");
  if (password !== text(form, "confirm")) return { error: "The two passwords don't match." };
  const role: Role = form.get("role") === "admin" ? "admin" : "user";
  const username = normaliseUsername(form.get("username"));
  const error = await addUser(username, text(form, "name", 80).trim(), password, role);
  if (error) return { error };
  revalidatePath("/invoice/users");
  return { ok: `Account "${username}" is ready. Share the password with them in person, not by text.` };
}

export async function resetPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const me = await admin();
  const userId = text(form, "userId", 60);
  const password = text(form, "password");
  if (password !== text(form, "confirm")) return { error: "The two passwords don't match." };
  const error = await setPassword(userId, password, userId === me.id);
  if (error) return { error };
  return { ok: "Password changed. That person has been signed out on other devices." };
}

export async function removeUserAction(form: FormData): Promise<void> {
  const me = await admin();
  await removeUser(text(form, "userId", 60), me.id);
  revalidatePath("/invoice/users");
}

export async function changeOwnPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const me = await currentUser();
  if (!me) redirect("/invoice/login");
  if (!(await checkOwnPassword(me.id, text(form, "current")))) return { error: "Your current password is not right." };
  const password = text(form, "password");
  if (password !== text(form, "confirm")) return { error: "The two new passwords don't match." };
  const error = await setPassword(me.id, password, true);
  if (error) return { error };
  return { ok: "Your password has been changed." };
}

export async function saveDefaultsAction(defaults: unknown): Promise<FormState> {
  await admin();
  await saveDefaults(defaults);
  return { ok: "Saved. New invoices will start with these details." };
}

export async function saveInvoiceAction(id: string | null, invoice: unknown): Promise<{ id?: string; invoiceNo?: string; error?: string }> {
  const me = await currentUser();
  if (!me) return { error: "Please sign in again." };
  try {
    const saved = await saveInvoice(id && validId(id) ? id : null, invoice, me.username);
    revalidatePath("/invoice/history");
    return { id: saved.id, invoiceNo: saved.invoiceNo };
  } catch {
    return { error: "The invoice could not be saved. Please try again." };
  }
}

export async function deleteInvoiceAction(form: FormData): Promise<void> {
  const me = await currentUser();
  if (!me) redirect("/invoice/login");
  const id = text(form, "id", 60);
  if (validId(id)) await deleteInvoice(id);
  revalidatePath("/invoice/history");
}
