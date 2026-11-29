import { describe, it, expect, beforeAll } from 'vitest';
import { seedSandbox } from '@/db/seed';
import { setSandboxSettings } from '@/lib/settings';
import { GET as getTransactions } from '@/app/api/v1/accounts/[accountNo]/transactions/route';
import { NextRequest } from 'next/server';
import { signCustomerToken } from '@/lib/auth';

const SANDBOX_B2 = 'TEST_BUOI2';

function makeGetRequest(
  url: string,
  token?: string,
  sandboxId = SANDBOX_B2
): NextRequest {
  const headers = new Headers();
  headers.set('Accept', 'application/json');
  headers.set('X-Sandbox-Id', sandboxId);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  return new NextRequest(url, {
    method: 'GET',
    headers,
  });
}

describe('Buổi 02: Quản Lý Tài Khoản CASA & Tra Cứu Lịch Sử (SRS-NB-002 v2.2)', () => {
  let validTokenP01: string;
  let otherCifToken: string;

  beforeAll(async () => {
    // Seed sandbox with default accounts and transactions
    await seedSandbox(SANDBOX_B2, 'Buổi 2 Sandbox Testing');
    await setSandboxSettings(SANDBOX_B2, {
      profile: 'reference',
      today: '2026-11-23',
      dropAfterCoreCommit: false,
      coreDown: false,
    });

    // Generate JWT token for CIF 88001245 (Owner of 1903456789012)
    validTokenP01 = await signCustomerToken({
      cifNo: '88001245',
      sandboxId: SANDBOX_B2,
      role: 'customer',
    });

    // Generate JWT token for CIF 88001001 (Other customer)
    otherCifToken = await signCustomerToken({
      cifNo: '88001001',
      sandboxId: SANDBOX_B2,
      role: 'customer',
    });
  });

  // ---------------------------------------------------------------------------
  // 1. HAPPY PATHS & BUSINESS RULES (BR-201, BR-203, BR-204, BR-205, BR-206)
  // ---------------------------------------------------------------------------
  it('TC-B2-01: Default 30-day query returns account info and transactions (B1)', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903456789012/transactions',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903456789012' }) });
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.responseCode).toBe('00');
    expect(json.message).toBe('Thanh cong');

    // Verify account info
    const info = json.data.accountInfo;
    expect(info.accountNo).toBe('1903456789012');
    expect(info.cifNo).toBe('88001245');
    expect(info.status).toBe('ACTIVE');
    expect(info.currency).toBe('VND');
    expect(info.currentBalance).toBe(15500000);
    expect(info.holdAmount).toBe(500000);
    expect(info.minBalance).toBe(50000);
    expect(info.overdraftLimit).toBe(0);

    // BR-201: Available = 15.500.000 - 500.000 - 50.000 + 0 = 14.950.000 VND
    expect(info.availableBalance).toBe('14.950.000 VND');
    expect(info.availableBalanceRaw).toBe(14950000);

    // Verify transactions returned
    expect(Array.isArray(json.data.transactions)).toBe(true);
    expect(json.data.pagination.totalRecords).toBeGreaterThan(0);
  });

  it('TC-B2-02: Query October 2026 returns TXN9901 and TXN9902 (Spec 6.2 sample)', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903456789012/transactions?fromDate=2026-10-01&toDate=2026-10-31&minAmount=50000&dcFlag=ALL',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903456789012' }) });
    expect(res.status).toBe(200);

    const json = await res.json();
    const txns = json.data.transactions;
    expect(txns.length).toBeGreaterThanOrEqual(2);

    const txn9901 = txns.find((t: any) => t.txnId === 'TXN9901');
    expect(txn9901).toBeDefined();
    expect(txn9901.dcFlag).toBe('C');
    expect(txn9901.amount).toBe(20000000);
    expect(txn9901.desc).toBe('NHAN LUONG THANG 10');

    const txn9902 = txns.find((t: any) => t.txnId === 'TXN9902');
    expect(txn9902).toBeDefined();
    expect(txn9902.dcFlag).toBe('D');
    expect(txn9902.amount).toBe(4500000);
    expect(txn9902.desc).toBe('THANH TOAN TIEN NHA');
  });

  it('TC-B2-03: Filter by dcFlag = D only returns Debit transactions', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903456789012/transactions?fromDate=2026-10-01&toDate=2026-10-31&dcFlag=D',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903456789012' }) });
    expect(res.status).toBe(200);

    const json = await res.json();
    for (const t of json.data.transactions) {
      expect(t.dcFlag).toBe('D');
    }
  });

  it('TC-B2-04: Filter by dcFlag = C only returns Credit transactions', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903456789012/transactions?fromDate=2026-10-01&toDate=2026-10-31&dcFlag=C',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903456789012' }) });
    expect(res.status).toBe(200);

    const json = await res.json();
    for (const t of json.data.transactions) {
      expect(t.dcFlag).toBe('C');
    }
  });

  // ---------------------------------------------------------------------------
  // 2. EXCEPTION & ALTERNATE FLOWS (3A, 4A, 5A)
  // ---------------------------------------------------------------------------
  it('TC-B2-05: Luồng 3A - Empty transactions returns 200 OK with [] (Not 404 or 500)', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903456789012/transactions?fromDate=2026-08-01&toDate=2026-08-15',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903456789012' }) });
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.responseCode).toBe('00');
    expect(json.data.transactions).toEqual([]);
    expect(json.data.pagination.totalRecords).toBe(0);
  });

  it('TC-B2-06: Luồng 5A - IDOR protection blocks accessing another CIF account with 403 ACC-04', async () => {
    // Attempting to access account 1903000000002 (owned by 88001002) using token for 88001245
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903000000002/transactions',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903000000002' }) });
    expect(res.status).toBe(403);

    const json = await res.json();
    expect(json.responseCode).toBe('ACC-04');
    expect(json.message).toContain('Bạn không có quyền truy cập thông tin tài khoản này');
  });

  it('TC-B2-07: AUTH-01 - Missing Authorization header returns 401', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903456789012/transactions'
      // No token passed
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903456789012' }) });
    expect(res.status).toBe(401);

    const json = await res.json();
    expect(json.responseCode).toBe('AUTH-01');
    expect(json.message).toContain('Phiên đăng nhập đã hết hạn');
  });

  it('TC-B2-08: ACC-05 - Account with valid numeric format but non-existent returns 404', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903999999991/transactions',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903999999991' }) });
    expect(res.status).toBe(404);

    const json = await res.json();
    expect(json.responseCode).toBe('ACC-05');
    expect(json.message).toContain('Không tìm thấy tài khoản trên hệ thống');
  });

  // ---------------------------------------------------------------------------
  // 3. BOUNDARY VALUE ANALYSIS (BVA) & CLIENT/SERVER VALIDATION (ACC-01, ACC-02, ACC-03)
  // ---------------------------------------------------------------------------
  it('TC-B2-09: ACC-01 - Invalid accountNo format (containing letters) returns 400', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/19034ABC99/transactions',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '19034ABC99' }) });
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.responseCode).toBe('ACC-01');
    expect(json.message).toContain('Số tài khoản không hợp lệ');
  });

  it('TC-B2-10: ACC-02 - minAmount = -5000 (< 1000đ) returns 400 (Nhiệm vụ 3b)', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903456789012/transactions?minAmount=-5000',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903456789012' }) });
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.responseCode).toBe('ACC-02');
    expect(json.message).toContain('Số tiền lọc tối thiểu từ 1.000đ');
  });

  it('TC-B2-11: ACC-02 - maxAmount = 500.000.001đ (vượt 500 triệu) returns 400', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903456789012/transactions?maxAmount=500000001',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903456789012' }) });
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.responseCode).toBe('ACC-02');
  });

  it('TC-B2-12: ACC-02 - Cross check minAmount > maxAmount returns 400', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903456789012/transactions?minAmount=10000000&maxAmount=5000000',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903456789012' }) });
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.responseCode).toBe('ACC-02');
    expect(json.message).toContain('Số tiền từ không được lớn hơn số tiền đến');
  });

  it('TC-B2-13: ACC-03 - Date range > 90 days returns 400', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903456789012/transactions?fromDate=2026-07-01&toDate=2026-10-01',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903456789012' }) });
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.responseCode).toBe('ACC-03');
    expect(json.message).toContain('Khoảng thời gian tìm kiếm tối đa 90 ngày');
  });

  it('TC-B2-14: ACC-03 - fromDate > toDate returns 400', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903456789012/transactions?fromDate=2026-10-25&toDate=2026-10-10',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903456789012' }) });
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.responseCode).toBe('ACC-03');
  });

  it('TC-B2-15: ACC-03 - Invalid dcFlag returns 400', async () => {
    const req = makeGetRequest(
      'http://localhost:3000/api/v1/accounts/1903456789012/transactions?dcFlag=INVALID',
      validTokenP01
    );
    const res = await getTransactions(req, { params: Promise.resolve({ accountNo: '1903456789012' }) });
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.responseCode).toBe('ACC-03');
  });
});
