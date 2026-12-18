/**
 * Verification specification for The Flames Calendar Firestore Security Rules.
 * Covers all 12 adversarial "Dirty Dozen" payloads against DRAFT_firestore.rules / firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on events',
    path: '/events/evt_1',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email create on events',
    path: '/events/evt_1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: false },
    payload: { ownerId: 'userA', name: 'Festival Verano' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Identity spoofing ownerId on create',
    path: '/events/evt_1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB', name: 'Evento Ajeno' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection on create',
    path: '/events/evt_1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', name: 'Feria', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-owner list scraping on events',
    path: '/events',
    operation: 'list',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Cross-owner update on event owned by userA',
    path: '/events/evt_owned_by_A',
    operation: 'update',
    auth: { uid: 'userB', email_verified: true },
    payload: { name: 'Modificado' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immortal ownerId mutation on update',
    path: '/events/evt_1',
    operation: 'update',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Forged client timestamp on create',
    path: '/events/evt_1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Path ID poisoning with invalid characters',
    path: '/events/invalid$id!space',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', name: 'Test' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Array type poisoning in eventDates',
    path: '/events/evt_1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', eventDates: [12345] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value poisoning on contactStatus update',
    path: '/events/evt_1',
    operation: 'update',
    auth: { uid: 'userA', email_verified: true },
    payload: { contactStatus: 'invalid_enum' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'PII profile read by non-owner',
    path: '/users/userA',
    operation: 'get',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
