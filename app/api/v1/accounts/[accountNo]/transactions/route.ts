import { NextRequest, NextResponse } from 'next/server';
import { db, schema } from '@/lib/db';
import { eq, and, gte, lte, desc, sql } from 'drizzle-orm';
import {
  generateRequestId,
  createErrorResponse,
  createSuccessResponse,
  authenticateCustomer,
} from '@/lib/api-helper';
import { extractSandboxFromRequest } from '@/lib/sandbox';
import { getSandboxSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/accounts/{accountNo}/transactions
 * Specification: SRS-NB-002 v2.2 (Buổi 02)
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ accountNo: string }> }
) {
  const requestId = generateRequestId();
  const sandboxId = extractSandboxFromRequest(req);

  // Next.js 15 params resolution
  const { accountNo: rawAccountNo } = await params;
  const accountNo = rawAccountNo?.trim() || '';

  // 1. Validate accountNo (BR-202 & ACC-01)
  if (!accountNo || !/^\d{10,14}$/.test(accountNo)) {
    return createErrorResponse(
      req,
      requestId,
      'ACC-01',
      'Số tài khoản không hợp lệ',
      400
    );
  }

  // 2. Authentication check (AUTH-01: 401 Unauthorized)
  const customer = await authenticateCustomer(req);
  if (!customer) {
    return createErrorResponse(
      req,
      requestId,
      'AUTH-01',
      'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại',
      401
    );
  }

  // 3. Query Core Banking Account (ACCOUNTS table)
  const accountRows = await db
    .select()
    .from(schema.accounts)
    .where(
      and(
        eq(schema.accounts.sandboxId, sandboxId),
        eq(schema.accounts.accountNumber, accountNo)
      )
    );

  // ACC-05 (404 Not Found): Account not found in database
  if (accountRows.length === 0) {
    return createErrorResponse(
      req,
      requestId,
      'ACC-05',
      'Không tìm thấy tài khoản trên hệ thống',
      404
    );
  }

  const account = accountRows[0];

  // 4. Security IDOR check (Luồng ngoại lệ 5A & ACC-04: 403 Forbidden)
  // Ensure token holder owns this account
  if (customer.cifNo !== account.cifNumber) {
    return createErrorResponse(
      req,
      requestId,
      'ACC-04',
      'Bạn không có quyền truy cập thông tin tài khoản này',
      403
    );
  }

  // 5. Parse Query Parameters
  const { searchParams } = new URL(req.url);
  const fromDateParam = searchParams.get('fromDate')?.trim();
  const toDateParam = searchParams.get('toDate')?.trim();
  const minAmountParam = searchParams.get('minAmount')?.trim();
  const maxAmountParam = searchParams.get('maxAmount')?.trim();
  const dcFlagParam = searchParams.get('dcFlag')?.trim();
  const pageParam = searchParams.get('page')?.trim();
  const pageSizeParam = searchParams.get('pageSize')?.trim();

  // Get simulated today from sandbox settings
  const settings = await getSandboxSettings(sandboxId);
  const todayStr = settings.today || '2026-11-23';

  // 5.1 Date Defaults & Validation (BR-203 & ACC-03)
  const toDate = toDateParam || todayStr;
  let fromDate = fromDateParam;
  if (!fromDate) {
    // Default: Today - 30 days
    const d = new Date(toDate);
    d.setDate(d.getDate() - 30);
    fromDate = d.toISOString().split('T')[0];
  }

  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(fromDate) || !dateRegex.test(toDate)) {
    return createErrorResponse(
      req,
      requestId,
      'ACC-03',
      'Khoảng thời gian tìm kiếm tối đa 90 ngày',
      400
    );
  }

  // Check fromDate <= toDate
  if (fromDate > toDate) {
    return createErrorResponse(
      req,
      requestId,
      'ACC-03',
      'Khoảng thời gian tìm kiếm tối đa 90 ngày',
      400
    );
  }

  // Check toDate <= today
  if (toDate > todayStr) {
    return createErrorResponse(
      req,
      requestId,
      'ACC-03',
      'Khoảng thời gian tìm kiếm tối đa 90 ngày',
      400
    );
  }

  // Check difference <= 90 days
  const fromTime = new Date(`${fromDate}T00:00:00Z`).getTime();
  const toTime = new Date(`${toDate}T00:00:00Z`).getTime();
  const diffDays = Math.round((toTime - fromTime) / (1000 * 60 * 60 * 24));
  if (diffDays > 90) {
    return createErrorResponse(
      req,
      requestId,
      'ACC-03',
      'Khoảng thời gian tìm kiếm tối đa 90 ngày',
      400
    );
  }

  // Check within 2 years (730 days)
  const todayTime = new Date(`${todayStr}T00:00:00Z`).getTime();
  const twoYearsDiff = Math.round((todayTime - fromTime) / (1000 * 60 * 60 * 24));
  if (twoYearsDiff > 730) {
    return createErrorResponse(
      req,
      requestId,
      'ACC-03',
      'Khoảng thời gian tìm kiếm tối đa 90 ngày',
      400
    );
  }

  // 5.2 Amount Validation (BR-204 & ACC-02)
  let minAmount: number | undefined = undefined;
  let maxAmount: number | undefined = undefined;

  if (minAmountParam !== undefined && minAmountParam !== null && minAmountParam !== '') {
    minAmount = Number(minAmountParam);
    if (isNaN(minAmount) || !Number.isInteger(minAmount) || minAmount < 1000) {
      return createErrorResponse(
        req,
        requestId,
        'ACC-02',
        'Số tiền lọc tối thiểu từ 1.000đ',
        400
      );
    }
    if (minAmount > 500000000) {
      return createErrorResponse(
        req,
        requestId,
        'ACC-02',
        'Số tiền lọc tối đa không vượt quá 500.000.000đ',
        400
      );
    }
  }

  if (maxAmountParam !== undefined && maxAmountParam !== null && maxAmountParam !== '') {
    maxAmount = Number(maxAmountParam);
    if (isNaN(maxAmount) || !Number.isInteger(maxAmount) || maxAmount < 1000) {
      return createErrorResponse(
        req,
        requestId,
        'ACC-02',
        'Số tiền lọc tối thiểu từ 1.000đ',
        400
      );
    }
    if (maxAmount > 500000000) {
      return createErrorResponse(
        req,
        requestId,
        'ACC-02',
        'Số tiền lọc tối đa không vượt quá 500.000.000đ',
        400
      );
    }
  }

  if (minAmount !== undefined && maxAmount !== undefined) {
    if (minAmount > maxAmount) {
      return createErrorResponse(
        req,
        requestId,
        'ACC-02',
        'Số tiền từ không được lớn hơn số tiền đến',
        400
      );
    }
  }

  // 5.3 Transaction Direction Validation (BR-205 & ACC-03)
  const dcFlag = (dcFlagParam || 'ALL').toUpperCase();
  if (!['ALL', 'C', 'D'].includes(dcFlag)) {
    return createErrorResponse(
      req,
      requestId,
      'ACC-03',
      'Khoảng thời gian tìm kiếm tối đa 90 ngày',
      400
    );
  }

  // 5.4 Pagination
  let page = 1;
  let pageSize = 20;
  if (pageParam) {
    const p = parseInt(pageParam, 10);
    if (!isNaN(p) && p >= 1) page = p;
  }
  if (pageSizeParam) {
    const ps = parseInt(pageSizeParam, 10);
    if (!isNaN(ps) && ps >= 1 && ps <= 50) pageSize = ps;
  }

  // 6. Compute Available Balance (BR-201)
  const currentBalance = Number(account.balance || 0);
  const holdAmount = Number(account.holdAmount || 0);
  const minBalance = Number(account.minBalance || 50000);
  const overdraftLimit = Number(account.overdraftLimit || 0);

  const rawAvailable = currentBalance - holdAmount - minBalance + overdraftLimit;
  const availableBalance = rawAvailable < 0 ? 0 : rawAvailable;
  // Format as requested in Section 6.2 ("14.950.000 VND")
  const availableBalanceStr = `${availableBalance.toLocaleString('vi-VN')} VND`;

  // 7. Query Transactions from TRANSACTIONS table
  // Converting date filters to UTC+7 timestamps
  const fromDateTimestamp = new Date(`${fromDate}T00:00:00+07:00`);
  const toDateTimestamp = new Date(`${toDate}T23:59:59.999+07:00`);

  const conditions = [
    eq(schema.transactions.sandboxId, sandboxId),
    eq(schema.transactions.accountNumber, accountNo),
    gte(schema.transactions.txnDate, fromDateTimestamp),
    lte(schema.transactions.txnDate, toDateTimestamp),
  ];

  if (dcFlag === 'C') {
    conditions.push(eq(schema.transactions.dcFlag, 'C'));
  } else if (dcFlag === 'D') {
    conditions.push(eq(schema.transactions.dcFlag, 'D'));
  }

  if (minAmount !== undefined) {
    conditions.push(gte(schema.transactions.amount, minAmount));
  }
  if (maxAmount !== undefined) {
    conditions.push(lte(schema.transactions.amount, maxAmount));
  }

  const allMatching = await db
    .select()
    .from(schema.transactions)
    .where(and(...conditions))
    .orderBy(desc(schema.transactions.txnDate));

  const totalRecords = allMatching.length;
  const startIndex = (page - 1) * pageSize;
  const pagedTxns = allMatching.slice(startIndex, startIndex + pageSize);

  // 8. Return Response matching Section 6.2 format
  const responseData = {
    responseCode: '00',
    message: 'Thanh cong',
    data: {
      accountInfo: {
        accountNo: account.accountNumber,
        cifNo: account.cifNumber,
        status: account.status,
        currency: 'VND',
        currentBalance,
        holdAmount,
        minBalance,
        overdraftLimit,
        availableBalance: availableBalanceStr,
        availableBalanceRaw: availableBalance,
      },
      pagination: {
        page,
        pageSize,
        totalRecords,
      },
      transactions: pagedTxns.map((t: any) => ({
        txnId: t.txnId,
        dcFlag: t.dcFlag,
        amount: Number(t.amount),
        desc: t.description,
        txnDate: t.txnDate instanceof Date ? t.txnDate.toISOString() : new Date(t.txnDate).toISOString(),
        valueDate: t.valueDate,
        status: t.status,
      })),
    },
  };

  return createSuccessResponse(req, requestId, responseData, 200, {
    accountNo,
    fromDate,
    toDate,
    minAmount,
    maxAmount,
    dcFlag,
    page,
    pageSize,
  });
}
