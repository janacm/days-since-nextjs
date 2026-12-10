'use server';

import {
  checkEventNameExists,
  deleteEventById,
  deleteProductById,
  db,
  events,
  eventResets
} from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { and, eq, sql } from 'drizzle-orm';
import nodemailer from 'nodemailer';

// Initialize Nodemailer transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST as string,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: {
    user: process.env.SMTP_USER as string,
    pass: process.env.SMTP_PASS as string
  }
});

// 'use server' files may only export async functions, so this stays private.
const DUPLICATE_EVENT_NAME_ERROR =
  'You already have an event with this name. Please choose a different name.';

/** Returned by addEvent/editEvent for errors the form should show inline. */
export type EventFormResult = { error: string } | undefined;

export async function addEvent(
  formData: FormData
): Promise<EventFormResult> {
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error('You must be logged in to add an event');
  }

  const name = ((formData.get('name') as string | null) ?? '').trim();
  const dateStr = formData.get('date') as string;
  const reminderDaysStr = formData.get('reminderDays') as string | null;
  const isPrivateRaw = formData.get('isPrivate');
  const isPrivate =
    isPrivateRaw === 'on' || isPrivateRaw === 'true' || isPrivateRaw === '1';
  const disableResetsRaw = formData.get('disableResets');
  const disableResets =
    disableResetsRaw === 'on' ||
    disableResetsRaw === 'true' ||
    disableResetsRaw === '1';
  const resettable = !disableResets;
  const reminderDays = reminderDaysStr ? Number(reminderDaysStr) : null;

  if (!name || !dateStr) {
    return { error: 'Name and date are required' };
  }

  if (reminderDays !== null && reminderDays < 1) {
    throw new Error('Please specify a valid number of days for the reminder');
  }

  const date = new Date(dateStr);

  if (await checkEventNameExists(session.user.email, name)) {
    return { error: DUPLICATE_EVENT_NAME_ERROR };
  }

  await db
    .insert(events)
    .values({
      userId: session.user.email,
      name,
      date: date.toISOString(),
      reminderDays,
      reminderSent: false,
      lastReminderSentAt: null,
      isPrivate,
      resettable
    });

  revalidatePath('/');
  redirect('/');
}

export async function deleteEvent(formData: FormData) {
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error('You must be logged in to delete an event');
  }

  const id = Number(formData.get('id'));

  // Deletion is allowed regardless of reset settings

  await deleteEventById(id);
  revalidatePath('/');
}

async function setEventArchived(
  formData: FormData,
  isArchived: boolean,
  errorMessage: string
) {
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error(errorMessage);
  }

  const id = Number(formData.get('id'));
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new Error('Invalid event id');
  }

  // Only the owner may archive or unarchive an event.
  await db
    .update(events)
    .set({ isArchived })
    .where(and(eq(events.id, id), eq(events.userId, session.user.email)));

  revalidatePath('/');
  revalidatePath(`/events/${id}`);
}

export async function archiveEvent(formData: FormData) {
  await setEventArchived(
    formData,
    true,
    'You must be logged in to archive an event'
  );
}

export async function unarchiveEvent(formData: FormData) {
  await setEventArchived(
    formData,
    false,
    'You must be logged in to unarchive an event'
  );
}

export async function duplicateEvent(formData: FormData) {
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error('You must be logged in to duplicate an event');
  }

  const rawId = formData.get('id');
  const id = rawId ? Number(rawId) : NaN;

  if (!Number.isInteger(id)) {
    throw new Error('Invalid event ID');
  }

  const existingEvents = await db
    .select()
    .from(events)
    .where(eq(events.id, id))
    .limit(1);

  const originalEvent = existingEvents[0];

  if (!originalEvent || originalEvent.userId !== session.user.email) {
    throw new Error('Event not found or access denied');
  }

  await db.insert(events).values({
    userId: session.user.email,
    name: `${originalEvent.name} (Copy)`,
    date: originalEvent.date,
    reminderDays: originalEvent.reminderDays,
    reminderSent: false,
    lastReminderSentAt: null,
    isPrivate: originalEvent.isPrivate,
    resettable: originalEvent.resettable
  });

  revalidatePath('/');
}

export async function deleteProduct(formData: FormData) {
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error('You must be logged in to delete a product');
  }

  const id = Number(formData.get('id'));

  await deleteProductById(id);
  revalidatePath('/products');
}

export async function editEvent(
  formData: FormData
): Promise<EventFormResult> {
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error('You must be logged in to edit an event');
  }

  const id = Number(formData.get('id'));
  if (!Number.isInteger(id)) {
    throw new Error('Invalid event id');
  }
  const name = ((formData.get('name') as string | null) ?? '').trim();
  const dateStr = formData.get('date') as string;
  const reminderDaysStr = formData.get('reminderDays') as string | null;
  const isPrivateRaw = formData.get('isPrivate');
  const isPrivate =
    isPrivateRaw === 'on' || isPrivateRaw === 'true' || isPrivateRaw === '1';
  const disableResetsRaw = formData.get('disableResets');
  const disableResets =
    disableResetsRaw === 'on' ||
    disableResetsRaw === 'true' ||
    disableResetsRaw === '1';
  const resettable = !disableResets;
  const reminderDays = reminderDaysStr ? Number(reminderDaysStr) : null;
  // Like isPrivate, an unchecked checkbox is omitted from FormData, so absence
  // means "not archived". The edit form always renders this checkbox.
  const isArchivedRaw = formData.get('isArchived');
  const isArchived = isArchivedRaw === 'on' || isArchivedRaw === 'true';

  if (!name || !dateStr) {
    return { error: 'Name and date are required' };
  }

  if (reminderDays !== null && reminderDays < 1) {
    throw new Error('Please specify a valid number of days for the reminder');
  }

  const date = new Date(dateStr);

  if (await checkEventNameExists(session.user.email, name, id)) {
    return { error: DUPLICATE_EVENT_NAME_ERROR };
  }

  const updateValues: {
    name: string;
    date: string;
    reminderDays: number | null;
    reminderSent: boolean;
    lastReminderSentAt: null;
    isPrivate: boolean;
    resettable: boolean;
    isArchived: boolean;
  } = {
    name,
    date: date.toISOString(),
    reminderDays,
    reminderSent: false, // Reset reminder status when updating reminder settings
    lastReminderSentAt: null,
    isPrivate,
    resettable,
    isArchived
  };

  const updated = await db
    .update(events)
    .set(updateValues)
    // Only the owner may edit; the page checks this too, but the action can be
    // called directly.
    .where(and(eq(events.id, id), eq(events.userId, session.user.email)))
    .returning({ id: events.id });

  if (updated.length === 0) {
    return { error: 'Event not found' };
  }

  revalidatePath('/');
  redirect('/');
}

export async function updateEventReminder(
  formData: FormData
): Promise<EventFormResult> {
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error('You must be logged in to update a reminder');
  }

  const id = Number(formData.get('id'));
  if (!Number.isSafeInteger(id) || id < 1) {
    return { error: 'Invalid event id' };
  }

  const reminderEnabled = formData.get('reminder') === 'on';
  const reminderDays = reminderEnabled
    ? Number(formData.get('reminderDays'))
    : null;

  if (
    reminderDays !== null &&
    (!Number.isInteger(reminderDays) || reminderDays < 1 || reminderDays > 2_147_483_647)
  ) {
    return { error: 'Enter a whole number of days for the reminder' };
  }

  const [updated] = await db
    .update(events)
    .set({ reminderDays, reminderSent: false, lastReminderSentAt: null })
    .where(and(eq(events.id, id), eq(events.userId, session.user.email)))
    .returning({ id: events.id });

  if (!updated) {
    return { error: 'Event not found' };
  }

  revalidatePath(`/events/${id}`);
  revalidatePath('/');
}

export async function resetEvent(formData: FormData) {
  'use server';
  const id = formData.get('id') as string;
  const numericId = parseInt(id, 10);
  const now = new Date();
  const dateStr = now.toISOString();

  // ---- RESET PROTECTION ----------------------------------------------------
  // Ensure resets are allowed before mutating the event.
  const ev = await db
    .select()
    .from(events)
    .where(eq(events.id, numericId))
    .limit(1);
  if (ev[0] && ev[0].resettable === false) {
    throw new Error('Resets are disabled for this event');
  }
  // --------------------------------------------------------------------------

  try {
    // 1. Update the event's date and increment reset count
    await db
      .update(events)
      .set({
        date: dateStr,
        resetCount: sql`COALESCE(reset_count, 0) + 1`
      })
      .where(eq(events.id, numericId));

    // 2. Add a record to the event_resets table
    await db.insert(eventResets).values({
      eventId: numericId,
      resetAt: now
    });

    revalidatePath('/');
  } catch (error) {
    console.error('Error resetting event:', error);
    throw error;
  }
}

export async function resetEventWithDate(formData: FormData) {
  'use server';
  const id = formData.get('id') as string;
  const customDate = formData.get('resetDate') as string;
  const numericId = parseInt(id, 10);

  if (!customDate) {
    throw new Error('Reset date is required');
  }

  const resetDate = new Date(customDate);
  const dateStr = resetDate.toISOString();

  // ---- RESET PROTECTION ----------------------------------------------------
  const ev = await db
    .select()
    .from(events)
    .where(eq(events.id, numericId))
    .limit(1);
  if (ev[0] && ev[0].resettable === false) {
    throw new Error('Resets are disabled for this event');
  }
  // --------------------------------------------------------------------------

  try {
    // 1. Update the event's date and increment reset count
    await db
      .update(events)
      .set({
        date: dateStr,
        resetCount: sql`COALESCE(reset_count, 0) + 1`
      })
      .where(eq(events.id, numericId));

    // 2. Add a record to the event_resets table
    await db.insert(eventResets).values({
      eventId: numericId,
      resetAt: resetDate
    });

    revalidatePath('/');
  } catch (error) {
    console.error('Error resetting event with custom date:', error);
    throw error;
  }
}

export async function sendTestEmail() {
  console.log('🔍 sendTestEmail: Function called');
  const session = await auth();
  console.log('🔍 sendTestEmail: Session check', {
    hasSession: !!session,
    hasEmail: !!session?.user?.email
  });

  if (!session?.user?.email) {
    console.error('🔍 sendTestEmail: No user email found in session');
    throw new Error('You must be logged in to send test emails');
  }

  console.log('🔍 sendTestEmail: User email found', {
    email: session.user.email
  });

  // Ensure SMTP is configured
  if (
    !process.env.SMTP_HOST ||
    !process.env.SMTP_USER ||
    !process.env.SMTP_PASS ||
    !process.env.SMTP_FROM
  ) {
    console.error('🔍 sendTestEmail: SMTP config is not configured');
    throw new Error('Email service is not configured properly');
  }

  console.log('🔍 sendTestEmail: Transporter configured', {
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT
  });

  try {
    console.log(
      '🔍 sendTestEmail: Attempting to send email to',
      session.user.email
    );

    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: session.user.email,
      subject: 'Test Email from Days Since App',
      html: `
        <h1>Test Email</h1>
        <p>This is a test email from the Days Since App.</p>
        <p>If you're receiving this, email sending is working correctly!</p>
      `
    });

    console.log('🔍 sendTestEmail: Email sent successfully', { info });

    // Redirect back to the admin page
    revalidatePath('/admin');
  } catch (error) {
    console.error('🔍 sendTestEmail: Error sending test email', {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      email: session.user.email
    });
    throw error;
  }
}
