/* @jest-environment node */
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

// Expose mocks via global to avoid hoisting issues

jest.mock('@/lib/auth', () => ({
  auth: jest.fn()
}));
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('next/navigation', () => ({ redirect: jest.fn() }));

jest.mock('@/lib/db', () => {
  const actual = jest.requireActual('@/lib/db');
  const mockReturning = jest.fn().mockResolvedValue([{ id: 1 }]);
  const mockValues = jest.fn(() => ({ returning: mockReturning }));
  const mockInsert = jest.fn(() => ({ values: mockValues }));
  const mockWhere = jest.fn(() => ({ returning: mockReturning }));
  const mockSet = jest.fn(() => ({ where: mockWhere }));
  const mockUpdate = jest.fn(() => ({ set: mockSet }));

  (global as any).dbTestMocks = {
    mockInsert,
    mockValues,
    mockReturning,
    mockUpdate,
    mockSet,
    mockWhere
  };

  return {
    ...actual,
    db: { insert: mockInsert, update: mockUpdate },
    events: actual.events
  };
});

import { addEvent, editEvent, archiveEvent, unarchiveEvent } from '../actions';
import { events } from '@/lib/db';
const mockAuth = auth as jest.MockedFunction<typeof auth>;

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.mockResolvedValue({ user: { email: 'user@example.com' } } as any);
});

describe('addEvent', () => {
  it('creates event with reminderDays when provided', async () => {
    const formData = new FormData();
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');
    formData.append('reminderDays', '10');

    await addEvent(formData);

    expect((global as any).dbTestMocks.mockInsert).toHaveBeenCalledWith(events);
    expect((global as any).dbTestMocks.mockValues).toHaveBeenCalledWith(
      expect.objectContaining({ reminderDays: 10 })
    );
    expect(redirect).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('creates event with null reminderDays when not provided', async () => {
    const formData = new FormData();
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');

    await addEvent(formData);

    expect((global as any).dbTestMocks.mockValues).toHaveBeenCalledWith(
      expect.objectContaining({ reminderDays: null })
    );
  });

  it('throws error for invalid reminderDays', async () => {
    const formData = new FormData();
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');
    formData.append('reminderDays', '0');

    await expect(addEvent(formData)).rejects.toThrow(
      'Please specify a valid number of days for the reminder'
    );
    expect((global as any).dbTestMocks.mockInsert).not.toHaveBeenCalled();
  });
});

describe('editEvent', () => {
  it('updates event with reminderDays when provided', async () => {
    const formData = new FormData();
    formData.append('id', '1');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');
    formData.append('reminderDays', '5');

    await editEvent(formData);

    expect((global as any).dbTestMocks.mockUpdate).toHaveBeenCalledWith(events);
    expect((global as any).dbTestMocks.mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ reminderDays: 5 })
    );
    expect(redirect).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('sets reminderDays to null when not provided', async () => {
    const formData = new FormData();
    formData.append('id', '1');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');

    await editEvent(formData);

    expect((global as any).dbTestMocks.mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ reminderDays: null })
    );
  });

  it('updates event with isArchived when provided', async () => {
    const formData = new FormData();
    formData.append('id', '1');
    formData.append('name', 'Event');
    formData.append('date', '2025-06-01');
    formData.append('isArchived', 'true');

    await editEvent(formData);

    expect((global as any).dbTestMocks.mockUpdate).toHaveBeenCalledWith(events);
    expect((global as any).dbTestMocks.mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ isArchived: true })
    );
  });
});

describe('archiveEvent', () => {
  it('archives an event by id', async () => {
    const formData = new FormData();
    formData.append('id', '1');

    await archiveEvent(formData);

    expect((global as any).dbTestMocks.mockUpdate).toHaveBeenCalledWith(events);
    expect((global as any).dbTestMocks.mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ isArchived: true })
    );
    expect(revalidatePath).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/events/1');
  });

  it('throws error when user is not logged in', async () => {
    mockAuth.mockResolvedValue(null as any);
    const formData = new FormData();
    formData.append('id', '1');

    await expect(archiveEvent(formData)).rejects.toThrow(
      'You must be logged in to archive an event'
    );
  });
});

describe('unarchiveEvent', () => {
  it('unarchives an event by id', async () => {
    const formData = new FormData();
    formData.append('id', '1');

    await unarchiveEvent(formData);

    expect((global as any).dbTestMocks.mockUpdate).toHaveBeenCalledWith(events);
    expect((global as any).dbTestMocks.mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ isArchived: false })
    );
    expect(revalidatePath).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/events/1');
  });

  it('throws error when user is not logged in', async () => {
    mockAuth.mockResolvedValue(null as any);
    const formData = new FormData();
    formData.append('id', '1');

    await expect(unarchiveEvent(formData)).rejects.toThrow(
      'You must be logged in to unarchive an event'
    );
  });
});
