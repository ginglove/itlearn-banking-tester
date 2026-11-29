'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronLeft,
  Copy,
  Check,
  Filter,
  X,
  RotateCcw,
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Search,
  Calendar,
  Lock,
  ExternalLink,
  Database,
  FileCode,
  ShieldAlert,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';

interface AccountInfo {
  accountNo: string;
  cifNo: string;
  status: string;
  currency: string;
  currentBalance: number;
  holdAmount: number;
  minBalance: number;
  overdraftLimit: number;
  availableBalance: string;
  availableBalanceRaw?: number;
}

interface TransactionItem {
  txnId: string;
  dcFlag: 'C' | 'D';
  amount: number;
  desc: string;
  txnDate: string;
  valueDate: string;
  status: string;
}

interface ApiResponse {
  responseCode: string;
  message: string;
  data?: {
    accountInfo: AccountInfo;
    pagination: {
      page: number;
      pageSize: number;
      totalRecords: number;
    };
    transactions: TransactionItem[];
  };
}

export default function CasaAccountPage() {
  // Sandbox & Current Account
  const [sandboxId, setSandboxId] = useState<string>('DEMO01');
  const [selectedAccountNo, setSelectedAccountNo] = useState<string>('1903456789012');
  const [authCifNo, setAuthCifNo] = useState<string>('88001245'); // Authenticated customer CIF
  const [tokenInput, setTokenInput] = useState<string>('cif_88001245');

  // Account & Transactions Data
  const [loading, setLoading] = useState<boolean>(true);
  const [accountData, setAccountData] = useState<AccountInfo | null>(null);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [totalRecords, setTotalRecords] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedAccount, setCopiedAccount] = useState<boolean>(false);

  // Filter Modal State
  const [filterOpen, setFilterOpen] = useState<boolean>(false);
  const [fromDate, setFromDate] = useState<string>('2026-10-01');
  const [toDate, setToDate] = useState<string>('2026-10-31');
  const [minAmount, setMinAmount] = useState<string>('');
  const [maxAmount, setMaxAmount] = useState<string>('');
  const [dcFlag, setDcFlag] = useState<'ALL' | 'C' | 'D'>('ALL');
  const [filterError, setFilterError] = useState<string | null>(null);

  // Applied Filter Tracking
  const [appliedFilters, setAppliedFilters] = useState<{
    fromDate: string;
    toDate: string;
    minAmount: string;
    maxAmount: string;
    dcFlag: 'ALL' | 'C' | 'D';
  }>({
    fromDate: '2026-10-01',
    toDate: '2026-10-31',
    minAmount: '',
    maxAmount: '',
    dcFlag: 'ALL',
  });

  // Fetch account data & transactions from API
  const fetchTransactions = useCallback(
    async (filters = appliedFilters, targetAccount = selectedAccountNo, token = tokenInput) => {
      setLoading(true);
      setErrorMessage(null);

      try {
        const queryParams = new URLSearchParams();
        if (filters.fromDate) queryParams.set('fromDate', filters.fromDate);
        if (filters.toDate) queryParams.set('toDate', filters.toDate);
        if (filters.minAmount) queryParams.set('minAmount', filters.minAmount);
        if (filters.maxAmount) queryParams.set('maxAmount', filters.maxAmount);
        if (filters.dcFlag && filters.dcFlag !== 'ALL') queryParams.set('dcFlag', filters.dcFlag);

        const url = `/api/v1/accounts/${targetAccount}/transactions?${queryParams.toString()}`;
        const headers: Record<string, string> = {
          Accept: 'application/json',
          'X-Sandbox-Id': sandboxId,
        };
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }

        const res = await fetch(url, { headers });
        const json: ApiResponse = await res.json();

        if (!res.ok || json.responseCode !== '00') {
          setErrorMessage(json.message || `Lỗi ${res.status}: Không thể tải dữ liệu`);
          if (json.data?.accountInfo) {
            setAccountData(json.data.accountInfo);
          }
          setTransactions([]);
          setTotalRecords(0);
        } else if (json.data) {
          setAccountData(json.data.accountInfo);
          setTransactions(json.data.transactions || []);
          setTotalRecords(json.data.pagination?.totalRecords || 0);
        }
      } catch (err: any) {
        setErrorMessage(err.message || 'Lỗi kết nối tới hệ thống Core Banking');
        setTransactions([]);
      } finally {
        setLoading(false);
      }
    },
    [appliedFilters, selectedAccountNo, tokenInput, sandboxId]
  );

  useEffect(() => {
    fetchTransactions();
  }, [selectedAccountNo]);

  // Client-side Filter Validation (B3)
  const handleApplyFilter = () => {
    setFilterError(null);

    // Date validations
    if (!fromDate || !toDate) {
      setFilterError('Vui lòng chọn đầy đủ Từ ngày và Đến ngày');
      return;
    }
    if (fromDate > toDate) {
      setFilterError('Từ ngày không được lớn hơn Đến ngày');
      return;
    }

    const fromT = new Date(`${fromDate}T00:00:00Z`).getTime();
    const toT = new Date(`${toDate}T00:00:00Z`).getTime();
    const diffDays = Math.round((toT - fromT) / (1000 * 3600 * 24));
    if (diffDays > 90) {
      setFilterError('Khoảng cách tìm kiếm tối đa không vượt quá 90 ngày (BR-203)');
      return;
    }

    // Amount validations (BR-204)
    if (minAmount) {
      const minVal = Number(minAmount);
      if (isNaN(minVal) || minVal < 1000) {
        setFilterError('Số tiền lọc tối thiểu từ 1.000 VNĐ');
        return;
      }
      if (minVal > 500000000) {
        setFilterError('Số tiền lọc tối đa 500.000.000 VNĐ');
        return;
      }
    }

    if (maxAmount) {
      const maxVal = Number(maxAmount);
      if (isNaN(maxVal) || maxVal < 1000) {
        setFilterError('Số tiền lọc tối thiểu từ 1.000 VNĐ');
        return;
      }
      if (maxVal > 500000000) {
        setFilterError('Số tiền lọc tối đa 500.000.000 VNĐ');
        return;
      }
    }

    if (minAmount && maxAmount) {
      if (Number(minAmount) > Number(maxAmount)) {
        setFilterError('Số tiền "Từ" không được lớn hơn số tiền "Đến"');
        return;
      }
    }

    const newFilters = { fromDate, toDate, minAmount, maxAmount, dcFlag };
    setAppliedFilters(newFilters);
    setFilterOpen(false);
    fetchTransactions(newFilters);
  };

  // Reset Filters (Luồng ngoại lệ 6A)
  const handleResetFilter = () => {
    // 30 days default
    const d = new Date('2026-10-31');
    const toD = '2026-10-31';
    d.setDate(d.getDate() - 30);
    const fromD = '2026-10-01';

    setFromDate(fromD);
    setToDate(toD);
    setMinAmount('');
    setMaxAmount('');
    setDcFlag('ALL');
    setFilterError(null);

    const resetFilters = {
      fromDate: fromD,
      toDate: toD,
      minAmount: '',
      maxAmount: '',
      dcFlag: 'ALL' as const,
    };
    setAppliedFilters(resetFilters);
    setFilterOpen(false);
    fetchTransactions(resetFilters);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  };

  const formatVND = (val: number | undefined) => {
    if (val === undefined || val === null) return '0 đ';
    return `${val.toLocaleString('vi-VN')} đ`;
  };

  const formatDateDisplay = (isoStr: string) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${mins}`;
  };

  const isDormantOrLocked = accountData?.status === 'DORMANT' || accountData?.status === 'LOCKED';

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#f1f5f9',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px 12px',
        color: '#0f172a',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      {/* Top QA & Tester Sandbox Bar */}
      <div
        style={{
          width: '100%',
          maxWidth: '420px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              fontSize: '11px',
              padding: '3px 10px',
              borderRadius: '9999px',
              background: '#ffffff',
              color: '#0284c7',
              fontWeight: 700,
              border: '1px solid #cbd5e1',
              boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
            }}
          >
            BUỔI 2: CASA &amp; LỊCH SỬ GD
          </span>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <a
            href="/"
            style={{
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '5px 12px',
              borderRadius: '8px',
              background: '#ffffff',
              color: '#334155',
              border: '1px solid #cbd5e1',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            <ChevronLeft size={13} />
            Mở TK eKYC
          </a>
          <a
            href="/sql"
            target="_blank"
            rel="noreferrer"
            style={{
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '5px 12px',
              borderRadius: '8px',
              background: '#ffffff',
              color: '#334155',
              border: '1px solid #cbd5e1',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            <Database size={13} color="#0284c7" />
            SQL Tra cứu
          </a>
        </div>
      </div>

      {/* Account Test Switcher Card */}
      <div
        style={{
          width: '100%',
          maxWidth: '390px',
          background: '#ffffff',
          borderRadius: '16px',
          padding: '12px 14px',
          border: '1px solid #e2e8f0',
          marginBottom: '12px',
          boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
        }}
      >
        <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569', marginBottom: '8px', display: 'flex', justifyContent: 'space-between' }}>
          <span>CHỌN TÀI KHOẢN THỰC NGHIỆM:</span>
          <span style={{ color: '#0284c7' }}>CIF: {authCifNo}</span>
        </div>
        <select
          value={selectedAccountNo}
          onChange={(e) => {
            const acc = e.target.value;
            setSelectedAccountNo(acc);
            // Auto match token
            if (acc === '1903456789012') {
              setAuthCifNo('88001245');
              setTokenInput('cif_88001245');
            } else if (acc === '1903888888888') {
              setAuthCifNo('88001888');
              setTokenInput('cif_88001888');
            } else if (acc === '1903999999999') {
              setAuthCifNo('88001999');
              setTokenInput('cif_88001999');
            } else if (acc === '1903000000002') {
              // Intentionally test IDOR: Login as 88001245 but access 88001002's account
              setAuthCifNo('88001245');
              setTokenInput('cif_88001245');
            }
          }}
          style={{
            width: '100%',
            padding: '8px 10px',
            borderRadius: '8px',
            background: '#f8fafc',
            border: '1px solid #cbd5e1',
            fontSize: '12px',
            fontWeight: 700,
            color: '#0f172a',
            outline: 'none',
          }}
        >
          <option value="1903456789012">TK 1903456789012 (ACTIVE - Nguyễn Văn An - 15.5tr)</option>
          <option value="1903888888888">TK 1903888888888 (DORMANT - Lê Văn Tám - 2.5tr)</option>
          <option value="1903999999999">TK 1903999999999 (LOCKED - Phạm Văn Khoa - 1.0tr)</option>
          <option value="1903000000002">TK 1903000000002 (Test IDOR - Sở hữu bởi CIF khác)</option>
        </select>
      </div>

      {/* Mobile Device Frame (390px standard) */}
      <div
        style={{
          width: '100%',
          maxWidth: '390px',
          minHeight: '740px',
          background: '#ffffff',
          borderRadius: '36px',
          border: '10px solid #0f172a',
          boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.18)',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Device Notch & Status bar */}
        <div
          style={{
            height: '32px',
            background: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 20px',
            fontSize: '11px',
            color: '#64748b',
            borderBottom: '1px solid #f1f5f9',
            fontWeight: 600,
          }}
        >
          <span>9:41</span>
          <div
            style={{
              width: '80px',
              height: '14px',
              background: '#0f172a',
              borderRadius: '9999px',
            }}
          />
          <span>5G • 100%</span>
        </div>

        {/* Header (Hình 3.1) */}
        <div
          style={{
            padding: '12px 16px',
            background: '#ffffff',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <a
              href="/"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#1e293b',
                textDecoration: 'none',
              }}
            >
              <ChevronLeft size={18} />
            </a>
            <div style={{ fontWeight: 800, fontSize: '15px', color: '#0f172a' }}>
              CHI TIẾT TÀI KHOẢN
            </div>
          </div>

          <div
            style={{
              fontSize: '11px',
              fontWeight: 800,
              padding: '4px 8px',
              borderRadius: '6px',
              background:
                accountData?.status === 'ACTIVE'
                  ? '#ecfdf5'
                  : accountData?.status === 'DORMANT'
                  ? '#fffbeb'
                  : '#fef2f2',
              color:
                accountData?.status === 'ACTIVE'
                  ? '#065f46'
                  : accountData?.status === 'DORMANT'
                  ? '#b45309'
                  : '#991b1b',
              border: `1px solid ${
                accountData?.status === 'ACTIVE'
                  ? '#a7f3d0'
                  : accountData?.status === 'DORMANT'
                  ? '#fde68a'
                  : '#fecaca'
              }`,
            }}
          >
            {accountData?.status === 'ACTIVE'
              ? 'ACTIVE (Đang hoạt động)'
              : accountData?.status === 'DORMANT'
              ? 'DORMANT (Ngủ đông)'
              : accountData?.status === 'LOCKED'
              ? 'LOCKED (Tạm khóa)'
              : accountData?.status || '...' }
          </div>
        </div>

        {/* Global Error Banner */}
        {errorMessage && (
          <div
            style={{
              background: '#fff1f2',
              borderBottom: '1px solid #fecdd3',
              padding: '10px 16px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              color: '#9f1239',
              fontSize: '12px',
            }}
          >
            <AlertCircle size={16} style={{ color: '#e11d48', flexShrink: 0, marginTop: '2px' }} />
            <div style={{ flex: 1, fontWeight: 600 }}>{errorMessage}</div>
            <button
              onClick={() => setErrorMessage(null)}
              style={{ background: 'none', border: 'none', color: '#be123c', cursor: 'pointer' }}
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Scrollable Content */}
        <div style={{ flex: 1, padding: '16px', overflowY: 'auto' }}>
          {/* Luồng ngoại lệ 4A: Dải cảnh báo nếu LOCKED hoặc DORMANT */}
          {isDormantOrLocked && (
            <div
              style={{
                background: accountData?.status === 'LOCKED' ? '#fef2f2' : '#fffbeb',
                border: `1px solid ${accountData?.status === 'LOCKED' ? '#fca5a5' : '#fcd34d'}`,
                borderRadius: '12px',
                padding: '10px 12px',
                marginBottom: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: accountData?.status === 'LOCKED' ? '#991b1b' : '#92400e',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              <AlertTriangle size={18} style={{ flexShrink: 0 }} />
              <div>
                Tài khoản đang ở trạng thái <b>{accountData?.status}</b>. Chức năng chuyển tiền đi tạm thời bị vô hiệu hóa (Luồng 4A).
              </div>
            </div>
          )}

          {/* Account Balance Card (Hình 3.1a) */}
          <div
            style={{
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              borderRadius: '20px',
              padding: '18px',
              color: '#ffffff',
              boxShadow: '0 8px 20px rgba(2, 132, 199, 0.3)',
              marginBottom: '18px',
              position: 'relative',
            }}
          >
            {/* Account Number & Copy */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div>
                <div style={{ fontSize: '11px', opacity: 0.85, fontWeight: 600 }}>Số tài khoản thanh toán</div>
                <div style={{ fontSize: '18px', fontWeight: 800, letterSpacing: '0.8px', marginTop: '2px' }}>
                  {accountData?.accountNo || selectedAccountNo}
                </div>
              </div>
              <button
                onClick={() => copyToClipboard(accountData?.accountNo || selectedAccountNo)}
                title="Sao chép số tài khoản"
                style={{
                  background: 'rgba(255, 255, 255, 0.2)',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '6px 10px',
                  color: '#fff',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '11px',
                  fontWeight: 700,
                }}
              >
                {copiedAccount ? <Check size={14} /> : <Copy size={14} />}
                {copiedAccount ? 'Đã sao chép' : 'Sao chép'}
              </button>
            </div>

            {/* Financial metrics breakdown */}
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.12)',
                borderRadius: '12px',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                marginBottom: '14px',
                fontSize: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ opacity: 0.85 }}>Số dư thực tế (sổ sách):</span>
                <span style={{ fontWeight: 700 }}>{formatVND(accountData?.currentBalance)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ opacity: 0.85 }}>Số tiền phong tỏa:</span>
                <span style={{ fontWeight: 700 }}>{formatVND(accountData?.holdAmount)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ opacity: 0.85 }}>Số dư duy trì tối thiểu:</span>
                <span style={{ fontWeight: 700 }}>{formatVND(accountData?.minBalance)}</span>
              </div>
            </div>

            {/* Available Balance (Chỉ tiêu nổi bật) */}
            <div
              style={{
                background: '#ffffff',
                borderRadius: '14px',
                padding: '12px 14px',
                color: '#0f172a',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                boxShadow: '0 4px 10px rgba(0,0,0,0.06)',
              }}
            >
              <div>
                <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                  Số dư khả dụng:
                </div>
                <div style={{ fontSize: '20px', fontWeight: 900, color: '#059669', marginTop: '2px' }}>
                  {accountData?.availableBalance || '0 VND'}
                </div>
              </div>
              <div
                style={{
                  fontSize: '11px',
                  background: '#ecfdf5',
                  color: '#059669',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  fontWeight: 800,
                  border: '1px solid #a7f3d0',
                }}
              >
                VND
              </div>
            </div>

            {/* Quick Actions (Luồng 4A: Disabled when LOCKED or DORMANT) */}
            <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
              <button
                disabled={isDormantOrLocked}
                onClick={() => alert('Chức năng Chuyển tiền (Stub)')}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '10px',
                  background: isDormantOrLocked ? 'rgba(255, 255, 255, 0.3)' : '#ffffff',
                  color: isDormantOrLocked ? 'rgba(255, 255, 255, 0.6)' : '#0284c7',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: isDormantOrLocked ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                }}
              >
                <ArrowUpRight size={14} />
                {isDormantOrLocked ? 'Khóa chuyển tiền' : 'Chuyển tiền'}
              </button>
              <button
                onClick={() => alert('Chức năng Nạp tiền (Stub)')}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '10px',
                  background: 'rgba(255, 255, 255, 0.2)',
                  color: '#ffffff',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                }}
              >
                <ArrowDownLeft size={14} />
                Nạp tiền
              </button>
            </div>
          </div>

          {/* Transaction History Section Header (Hình 3.1) */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '10px',
            }}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>
                LỊCH SỬ GIAO DỊCH
              </div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>
                Từ {appliedFilters.fromDate} đến {appliedFilters.toDate} ({totalRecords} giao dịch)
              </div>
            </div>

            <button
              onClick={() => {
                setFilterError(null);
                setFilterOpen(true);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                background: '#f0f9ff',
                color: '#0284c7',
                border: '1px solid #bae6fd',
                padding: '6px 10px',
                borderRadius: '8px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Filter size={13} />
              Bộ lọc
            </button>
          </div>

          {/* Active Filter Chips */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px' }}>
            <span
              style={{
                fontSize: '10px',
                background: '#f1f5f9',
                color: '#475569',
                padding: '3px 8px',
                borderRadius: '6px',
                fontWeight: 600,
                border: '1px solid #cbd5e1',
              }}
            >
              {appliedFilters.dcFlag === 'ALL'
                ? 'Tất cả chiều'
                : appliedFilters.dcFlag === 'C'
                ? 'Tiền vào (+)'
                : 'Tiền ra (-)'}
            </span>
            {(appliedFilters.minAmount || appliedFilters.maxAmount) && (
              <span
                style={{
                  fontSize: '10px',
                  background: '#f1f5f9',
                  color: '#475569',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  fontWeight: 600,
                  border: '1px solid #cbd5e1',
                }}
              >
                {appliedFilters.minAmount ? `Từ ${Number(appliedFilters.minAmount).toLocaleString()}đ` : ''}
                {appliedFilters.minAmount && appliedFilters.maxAmount ? ' - ' : ''}
                {appliedFilters.maxAmount ? `Đến ${Number(appliedFilters.maxAmount).toLocaleString()}đ` : ''}
              </span>
            )}
          </div>

          {/* Transaction List */}
          {loading ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: '#64748b', fontSize: '13px' }}>
              Đang tải danh sách giao dịch Core Banking...
            </div>
          ) : transactions.length === 0 ? (
            /* Luồng rẽ nhánh 3A: Không tìm thấy giao dịch phù hợp */
            <div
              style={{
                textAlign: 'center',
                padding: '36px 16px',
                background: '#f8fafc',
                borderRadius: '16px',
                border: '1px solid #e2e8f0',
              }}
            >
              <Search size={32} color="#94a3b8" style={{ margin: '0 auto 10px' }} />
              <div style={{ fontWeight: 800, fontSize: '14px', color: '#334155', marginBottom: '4px' }}>
                Không tìm thấy giao dịch
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', lineHeight: 1.4 }}>
                Không tìm thấy giao dịch phù hợp trong khoảng thời gian đã chọn (Luồng 3A - HTTP 200 OK mảng rỗng []).
              </div>
              <button
                onClick={handleResetFilter}
                style={{
                  marginTop: '14px',
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#0284c7',
                  cursor: 'pointer',
                }}
              >
                Khôi phục bộ lọc mặc định
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {transactions.map((txn) => {
                const isCredit = txn.dcFlag === 'C';
                return (
                  <div
                    key={txn.txnId}
                    style={{
                      background: '#ffffff',
                      borderRadius: '12px',
                      padding: '12px 14px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div style={{ flex: 1, paddingRight: '8px' }}>
                      <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '2px', fontWeight: 600 }}>
                        {formatDateDisplay(txn.txnDate)} • {txn.txnId}
                      </div>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                        {txn.desc}
                      </div>
                      <div style={{ fontSize: '10px', color: '#0284c7', marginTop: '2px', fontWeight: 600 }}>
                        {isCredit ? 'C / Ghi Có' : 'D / Ghi Nợ'}
                        {txn.status !== 'SUCCESS' && (
                          <span
                            style={{
                              marginLeft: '6px',
                              padding: '1px 5px',
                              borderRadius: '4px',
                              background: txn.status === 'FAILED' ? '#fee2e2' : '#fef3c7',
                              color: txn.status === 'FAILED' ? '#ef4444' : '#b45309',
                              fontWeight: 700,
                            }}
                          >
                            {txn.status}
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div
                        style={{
                          fontSize: '15px',
                          fontWeight: 800,
                          color: isCredit ? '#16a34a' : '#dc2626',
                        }}
                      >
                        {isCredit ? '+' : '-'}
                        {txn.amount.toLocaleString('vi-VN')} đ
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Filter Modal / Drawer (Hình 3.1b) */}
      {filterOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(3px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '370px',
              background: '#ffffff',
              borderRadius: '24px',
              padding: '20px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            {/* Filter Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                BỘ LỌC GIAO DỊCH
              </div>
              <button
                onClick={() => setFilterOpen(false)}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: '#f1f5f9',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#64748b',
                  cursor: 'pointer',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Client Error Notice */}
            {filterError && (
              <div
                style={{
                  background: '#fee2e2',
                  border: '1px solid #fecaca',
                  borderRadius: '10px',
                  padding: '8px 12px',
                  color: '#991b1b',
                  fontSize: '12px',
                  marginBottom: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontWeight: 600,
                }}
              >
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
                <span>{filterError}</span>
              </div>
            )}

            {/* Filter Group: Thời gian */}
            <div style={{ marginBottom: '18px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                Thời gian
              </div>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '6px' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: '11px', color: '#64748b', display: 'block', marginBottom: '3px' }}>
                    Từ ngày
                  </label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13px',
                      fontWeight: 600,
                      outline: 'none',
                    }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: '11px', color: '#64748b', display: 'block', marginBottom: '3px' }}>
                    Đến ngày
                  </label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13px',
                      fontWeight: 600,
                      outline: 'none',
                    }}
                  />
                </div>
              </div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>
                (*) Tìm kiếm tối đa trong vòng 90 ngày (BR-203)
              </div>
            </div>

            {/* Filter Group: Khoảng số tiền (VND) */}
            <div style={{ marginBottom: '18px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                Khoảng số tiền (VND)
              </div>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '4px' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: '11px', color: '#64748b', display: 'block', marginBottom: '3px' }}>
                    Từ
                  </label>
                  <input
                    type="number"
                    placeholder="1.000"
                    value={minAmount}
                    onChange={(e) => setMinAmount(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13px',
                      fontWeight: 600,
                      outline: 'none',
                    }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: '11px', color: '#64748b', display: 'block', marginBottom: '3px' }}>
                    Đến
                  </label>
                  <input
                    type="number"
                    placeholder="500.000.000"
                    value={maxAmount}
                    onChange={(e) => setMaxAmount(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13px',
                      fontWeight: 600,
                      outline: 'none',
                    }}
                  />
                </div>
              </div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>
                Từ 1.000đ đến 500.000.000đ (BR-204)
              </div>
            </div>

            {/* Filter Group: Loại giao dịch (Tabs) */}
            <div style={{ marginBottom: '22px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                Loại giao dịch
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setDcFlag('ALL')}
                  style={{
                    flex: 1,
                    padding: '8px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: dcFlag === 'ALL' ? '#0284c7' : '#f1f5f9',
                    color: dcFlag === 'ALL' ? '#ffffff' : '#475569',
                    border: 'none',
                  }}
                >
                  Tất cả
                </button>
                <button
                  type="button"
                  onClick={() => setDcFlag('C')}
                  style={{
                    flex: 1,
                    padding: '8px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: dcFlag === 'C' ? '#0284c7' : '#f1f5f9',
                    color: dcFlag === 'C' ? '#ffffff' : '#475569',
                    border: 'none',
                  }}
                >
                  Tiền vào (C)
                </button>
                <button
                  type="button"
                  onClick={() => setDcFlag('D')}
                  style={{
                    flex: 1,
                    padding: '8px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: dcFlag === 'D' ? '#0284c7' : '#f1f5f9',
                    color: dcFlag === 'D' ? '#ffffff' : '#475569',
                    border: 'none',
                  }}
                >
                  Tiền ra (D)
                </button>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                type="button"
                onClick={handleApplyFilter}
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: '12px',
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '14px',
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)',
                }}
              >
                ÁP DỤNG
              </button>
              <button
                type="button"
                onClick={handleResetFilter}
                style={{
                  width: '100%',
                  padding: '11px',
                  borderRadius: '12px',
                  background: '#f8fafc',
                  color: '#64748b',
                  fontWeight: 700,
                  fontSize: '13px',
                  border: '1px solid #cbd5e1',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <RotateCcw size={14} />
                Đặt lại (Luồng 6A)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
