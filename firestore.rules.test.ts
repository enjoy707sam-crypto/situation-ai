/**
 * Phase 0 Adversarial Security Test Specification ("Dirty Dozen" Payloads)
 * Run against Firebase Rules Unit Testing (`@firebase/rules-unit-testing`) when emulator is configured.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update';
  authUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated create on situations',
    collectionPath: 'users/userA/situations/sit_1',
    operation: 'create',
    authUid: null,
    emailVerified: false,
    payload: { id: 'sit_1', ownerId: 'userA', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email create on situations',
    collectionPath: 'users/userA/situations/sit_2',
    operation: 'create',
    authUid: 'userA',
    emailVerified: false,
    payload: { id: 'sit_2', ownerId: 'userA', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-user ownership spoof',
    collectionPath: 'users/userA/situations/sit_3',
    operation: 'create',
    authUid: 'userB',
    emailVerified: true,
    payload: { id: 'sit_3', ownerId: 'userA', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Orphaned situation write without parent user profile',
    collectionPath: 'users/orphanUser/situations/sit_4',
    operation: 'create',
    authUid: 'orphanUser',
    emailVerified: true,
    payload: { id: 'sit_4', ownerId: 'orphanUser', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow field injection (isAdmin: true)',
    collectionPath: 'users/userA/situations/sit_5',
    operation: 'create',
    authUid: 'userA',
    emailVerified: true,
    payload: { id: 'sit_5', ownerId: 'userA', status: 'active', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID poisoning with invalid characters',
    collectionPath: 'users/userA/situations/bad$id..hack',
    operation: 'create',
    authUid: 'userA',
    emailVerified: true,
    payload: { id: 'bad$id..hack', ownerId: 'userA', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Oversized title string (Denial of Wallet)',
    collectionPath: 'users/userA/situations/sit_7',
    operation: 'create',
    authUid: 'userA',
    emailVerified: true,
    payload: { id: 'sit_7', ownerId: 'userA', title: 'X'.repeat(5000) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Unbounded attachmentNames array (> 5)',
    collectionPath: 'users/userA/situations/sit_8',
    operation: 'create',
    authUid: 'userA',
    emailVerified: true,
    payload: {
      id: 'sit_8',
      ownerId: 'userA',
      attachmentNames: ['1', '2', '3', '4', '5', '6'],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client-forged createdAt timestamp',
    collectionPath: 'users/userA/situations/sit_9',
    operation: 'create',
    authUid: 'userA',
    emailVerified: true,
    payload: { id: 'sit_9', ownerId: 'userA', createdAt: new Date(0) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable createdAt tampering on update',
    collectionPath: 'users/userA/situations/sit_10',
    operation: 'update',
    authUid: 'userA',
    emailVerified: true,
    payload: { createdAt: new Date(0), completedSteps: [1] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal state bypass on archived report',
    collectionPath: 'users/userA/situations/sit_archived',
    operation: 'update',
    authUid: 'userA',
    emailVerified: true,
    payload: { completedSteps: [1, 2], status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-tenant PII read on private info',
    collectionPath: 'users/userA/private/info',
    operation: 'get',
    authUid: 'userB',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
];
