import { db, schema } from '../lib/db';
import { eq } from 'drizzle-orm';
import { env } from '../lib/config';

export async function seedSandbox(sandboxId: string, sandboxName = 'Sandbox Mặc định'): Promise<void> {
  // 1. Ensure sandbox record exists
  await db
    .insert(schema.sandboxes)
    .values({
      id: sandboxId,
      code: sandboxId,
      name: sandboxName,
    })
    .onConflictDoNothing();

  // 2. Clear old data for this sandbox
  await db.delete(schema.transactions).where(eq(schema.transactions.sandboxId, sandboxId));
  await db.delete(schema.customers).where(eq(schema.customers.sandboxId, sandboxId));
  await db.delete(schema.accounts).where(eq(schema.accounts.sandboxId, sandboxId));
  await db.delete(schema.onboardingSessions).where(eq(schema.onboardingSessions.sandboxId, sandboxId));
  await db.delete(schema.phoneLocks).where(eq(schema.phoneLocks.sandboxId, sandboxId));
  await db.delete(schema.smsOutbox).where(eq(schema.smsOutbox.sandboxId, sandboxId));
  await db.delete(schema.apiLogs).where(eq(schema.apiLogs.sandboxId, sandboxId));
  await db.delete(schema.settings).where(eq(schema.settings.sandboxId, sandboxId));

  // 3. Reset sandbox settings
  await db.insert(schema.settings).values([
    { sandboxId, key: 'profile', value: env.DEFAULT_PROFILE },
    { sandboxId, key: 'today', value: env.DEFAULT_TODAY },
    { sandboxId, key: 'dropAfterCoreCommit', value: 'false' },
    { sandboxId, key: 'coreDown', value: 'false' },
  ]);

  // 4. Seed existing customers
  await db.insert(schema.customers).values([
    {
      sandboxId,
      cifNumber: '88001001',
      idNumber: '001088000001',
      fullName: 'NGUYEN HOANG NAM',
      dob: '1988-10-10',
      expiryDate: '2038-10-10',
      phoneNumber: '0911111111',
      email: 'nam.nh@example.com',
      address: '123 Pho Hue, Hai Ba Trung, Ha Noi',
      passwordHash: 'dummy_hash_1',
      tier: 'STANDARD',
    },
    {
      sandboxId,
      cifNumber: '88001002',
      idNumber: '001090000003', // Persona P06
      fullName: 'HOANG VAN GIANG',
      dob: '1990-03-03',
      expiryDate: '2030-03-03',
      phoneNumber: '0922222222',
      email: 'giang.hv@example.com',
      address: '456 Le Duan, Da Nang',
      passwordHash: 'dummy_hash_2',
      tier: 'VIP',
    },
    {
      sandboxId,
      cifNumber: '88001003',
      idNumber: '079095000005',
      fullName: 'TRAN THI MAI',
      dob: '1995-12-12',
      expiryDate: '2035-12-12',
      phoneNumber: '0933333333',
      email: 'mai.tt@example.com',
      address: '789 Nguyen Hue, Quan 1, TP Ho Chi Minh',
      passwordHash: 'dummy_hash_3',
      tier: 'STANDARD',
    },
    {
      sandboxId,
      cifNumber: '88001245',
      idNumber: '001098005555', // Khách hàng sở hữu TK 1903456789012 (SRS Buổi 2)
      fullName: 'NGUYEN VAN AN',
      dob: '1998-05-15',
      expiryDate: '2038-05-15',
      phoneNumber: '0912345678',
      email: 'khachhang@example.com',
      address: '123 Nguyen Trai, Thanh Xuan, Ha Noi',
      passwordHash: 'dummy_hash_p01',
      tier: 'GOLD',
    },
    {
      sandboxId,
      cifNumber: '88001888',
      idNumber: '001085000888',
      fullName: 'LE VAN TAM',
      dob: '1985-08-08',
      expiryDate: '2035-08-08',
      phoneNumber: '0988888888',
      email: 'tam.lv@example.com',
      address: '88 Phan Chu Trinh, Hoan Kiem, Ha Noi',
      passwordHash: 'dummy_hash_tam',
      tier: 'STANDARD',
    },
    {
      sandboxId,
      cifNumber: '88001999',
      idNumber: '001082000999',
      fullName: 'PHAM VAN KHOA',
      dob: '1982-09-09',
      expiryDate: '2032-09-09',
      phoneNumber: '0999999999',
      email: 'khoa.pv@example.com',
      address: '99 Tran Phu, Ba Dinh, Ha Noi',
      passwordHash: 'dummy_hash_khoa',
      tier: 'STANDARD',
    },
  ]);

  // 5. Seed CASA accounts
  await db.insert(schema.accounts).values([
    {
      sandboxId,
      accountNumber: '1903456789012', // Tài khoản chuẩn Buổi 2
      cifNumber: '88001245',
      product: 'CASA',
      status: 'ACTIVE',
      balance: 15500000,
      holdAmount: 500000,
      minBalance: 50000,
      overdraftLimit: 0,
    },
    {
      sandboxId,
      accountNumber: '1903000000001',
      cifNumber: '88001001',
      product: 'CASA',
      status: 'ACTIVE',
      balance: 5000000,
      holdAmount: 0,
      minBalance: 50000,
      overdraftLimit: 0,
    },
    {
      sandboxId,
      accountNumber: '1903000000002',
      cifNumber: '88001002',
      product: 'CASA',
      status: 'ACTIVE',
      balance: 12500000,
      holdAmount: 0,
      minBalance: 50000,
      overdraftLimit: 0,
    },
    {
      sandboxId,
      accountNumber: '1903000000003',
      cifNumber: '88001003',
      product: 'CASA',
      status: 'ACTIVE',
      balance: 50000000,
      holdAmount: 0,
      minBalance: 50000,
      overdraftLimit: 0,
    },
    {
      sandboxId,
      accountNumber: '1903888888888', // Tài khoản DORMANT (> 12 tháng không GD)
      cifNumber: '88001888',
      product: 'CASA',
      status: 'DORMANT',
      balance: 2500000,
      holdAmount: 0,
      minBalance: 50000,
      overdraftLimit: 0,
    },
    {
      sandboxId,
      accountNumber: '1903999999999', // Tài khoản LOCKED
      cifNumber: '88001999',
      product: 'CASA',
      status: 'LOCKED',
      balance: 1000000,
      holdAmount: 0,
      minBalance: 50000,
      overdraftLimit: 0,
    },
  ]);

  // 6. Seed Transactions (Phục vụ truy vấn, lọc lịch sử và đối soát SQL Buổi 2)
  await db.insert(schema.transactions).values([
    {
      sandboxId,
      txnId: 'TXN9901',
      accountNumber: '1903456789012',
      dcFlag: 'C',
      amount: 20000000,
      txnDate: new Date('2026-10-05T08:30:00+07:00'),
      valueDate: '2026-10-05',
      status: 'SUCCESS',
      channel: 'MOBILE',
      description: 'NHAN LUONG THANG 10',
    },
    {
      sandboxId,
      txnId: 'TXN9902',
      accountNumber: '1903456789012',
      dcFlag: 'D',
      amount: 4500000,
      txnDate: new Date('2026-10-10T14:20:00+07:00'),
      valueDate: '2026-10-10',
      status: 'SUCCESS',
      channel: 'MOBILE',
      description: 'THANH TOAN TIEN NHA',
    },
    {
      sandboxId,
      txnId: 'TXN9903',
      accountNumber: '1903456789012',
      dcFlag: 'D',
      amount: 150000,
      txnDate: new Date('2026-10-15T19:45:00+07:00'),
      valueDate: '2026-10-15',
      status: 'SUCCESS',
      channel: 'MOBILE',
      description: 'THANH TOAN TIEN DIEN',
    },
    {
      sandboxId,
      txnId: 'TXN9904',
      accountNumber: '1903456789012',
      dcFlag: 'C',
      amount: 500000,
      txnDate: new Date('2026-10-20T10:15:00+07:00'),
      valueDate: '2026-10-20',
      status: 'SUCCESS',
      channel: 'INTERNET',
      description: 'CHUYEN TIEN TU NGUYEN VAN B',
    },
    {
      sandboxId,
      txnId: 'TXN9905',
      accountNumber: '1903456789012',
      dcFlag: 'D',
      amount: 80000,
      txnDate: new Date('2026-10-25T12:00:00+07:00'),
      valueDate: '2026-10-25',
      status: 'SUCCESS',
      channel: 'MOBILE',
      description: 'THANH TOAN CAFE HIGHLANDS',
    },
    {
      sandboxId,
      txnId: 'TXN9906',
      accountNumber: '1903456789012',
      dcFlag: 'D',
      amount: 200000,
      txnDate: new Date('2026-10-31T23:59:59+07:00'),
      valueDate: '2026-10-31',
      status: 'SUCCESS',
      channel: 'MOBILE',
      description: 'THANH TOAN CUOI THANG 10',
    },
    {
      sandboxId,
      txnId: 'TXN9907',
      accountNumber: '1903456789012',
      dcFlag: 'C',
      amount: 20000000,
      txnDate: new Date('2026-11-05T08:30:00+07:00'),
      valueDate: '2026-11-05',
      status: 'SUCCESS',
      channel: 'MOBILE',
      description: 'NHAN LUONG THANG 11',
    },
    {
      sandboxId,
      txnId: 'TXN9908',
      accountNumber: '1903456789012',
      dcFlag: 'D',
      amount: 1000000,
      txnDate: new Date('2026-11-12T15:30:00+07:00'),
      valueDate: '2026-11-12',
      status: 'FAILED',
      channel: 'MOBILE',
      description: 'CHUYEN TIEN NGOAI HE THONG (THAT BAI)',
    },
    {
      sandboxId,
      txnId: 'TXN9909',
      accountNumber: '1903456789012',
      dcFlag: 'D',
      amount: 500000,
      txnDate: new Date('2026-11-20T21:30:00+07:00'),
      valueDate: '2026-11-21',
      status: 'PENDING',
      channel: 'MOBILE',
      description: 'GIAO DICH SAU CUT-OFF TIME 21:00',
    },
    {
      sandboxId,
      txnId: 'TXN8801',
      accountNumber: '1903888888888',
      dcFlag: 'C',
      amount: 2500000,
      txnDate: new Date('2025-05-10T09:00:00+07:00'),
      valueDate: '2025-05-10',
      status: 'SUCCESS',
      channel: 'COUNTER',
      description: 'GUI TIEN MAT TAI QUAY',
    },
  ]);
}

// When executed directly via `npm run db:reset` or `tsx db/seed.ts`
if (require.main === module) {
  (async () => {
    try {
      console.log('Seeding DEMO01 sandbox...');
      await seedSandbox('DEMO01', 'Demo Sandbox (Khóa học)');
      console.log('✓ Seeding complete.');
      process.exit(0);
    } catch (err) {
      console.error('Seeding failed:', err);
      process.exit(1);
    }
  })();
}
