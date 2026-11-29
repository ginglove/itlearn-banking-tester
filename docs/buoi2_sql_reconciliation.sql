-- =============================================================================
-- NeoBank Digital Banking — Buổi 02: Quản Lý Tài Khoản CASA & Đối Soát SQL
-- Căn cứ nghiệp vụ: Tài liệu SRS-NB-002 v2.2
-- Môi trường thực thi: PostgreSQL / Neon / SQLite / NeoBank SQL Playground (/sql)
-- =============================================================================

-- =============================================================================
-- PHẦN A: BÀI TẬP TRÊN LỚP (NHIỆM VỤ 3)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Câu 1: Tính số dư khả dụng (available_bal) của tài khoản 1903456789012
-- Công thức (BR-201): Available = Current - Hold - Minimum + Overdraft Limit
-- Quy tắc biên: Nếu kết quả tính < 0 thì hiển thị 0 VNĐ (sử dụng hàm GREATEST / CASE WHEN)
-- -----------------------------------------------------------------------------
SELECT 
    account_number,
    cif_number,
    product,
    status,
    current_balance,
    hold_amount,
    min_balance,
    overdraft_limit,
    -- Công thức chuẩn BR-201
    (current_balance - hold_amount - min_balance + overdraft_limit) AS raw_calculated_balance,
    -- Xử lý nếu < 0 thì bằng 0 VNĐ
    GREATEST(0, (current_balance - hold_amount - min_balance + overdraft_limit)) AS available_balance
FROM accounts
WHERE account_number = '1903456789012';


-- -----------------------------------------------------------------------------
-- Câu 2: Lấy đầy đủ tất cả giao dịch trong tháng 10/2026 (Tránh bẫy BETWEEN với TIMESTAMP)
-- Giải thích lỗi nghiệp vụ: Toán tử BETWEEN '2026-10-01' AND '2026-10-31' sẽ tự động ép 
-- thành '2026-10-31 00:00:00', dẫn tới bỏ sót tất cả các giao dịch phát sinh từ sau 00:00:00 
-- đến 23:59:59 của ngày 31/10 (ví dụ TXN9906 lúc 23:59:59).
-- Chuẩn ngân hàng: Sử dụng nửa khoảng đóng - nửa khoảng mở: >= '2026-10-01 00:00:00' AND < '2026-11-01 00:00:00'
-- -----------------------------------------------------------------------------
SELECT 
    txn_id,
    account_number,
    dc_flag,
    amount,
    txn_date,
    value_date,
    status,
    channel,
    description
FROM transactions
WHERE account_number = '1903456789012'
  AND txn_date >= '2026-10-01 00:00:00+07'
  AND txn_date <  '2026-11-01 00:00:00+07'
ORDER BY txn_date DESC;


-- -----------------------------------------------------------------------------
-- Câu 3: Lọc tất cả giao dịch Ghi Nợ (Debit - D) thành công có giá trị >= 100.000 VNĐ
-- Quy tắc nghiệp vụ (BR-206): Chỉ tính các giao dịch có trạng thái SUCCESS
-- -----------------------------------------------------------------------------
SELECT 
    txn_id,
    account_number,
    dc_flag,
    amount,
    txn_date,
    status,
    description
FROM transactions
WHERE dc_flag = 'D'
  AND status = 'SUCCESS'
  AND amount >= 100000
ORDER BY amount DESC;


-- -----------------------------------------------------------------------------
-- Câu 4: Tìm kiếm các tài khoản thanh toán ở trạng thái DORMANT (ngủ đông) nhưng vẫn còn số dư > 0
-- Mục đích kiểm thử: Đối soát rủi ro tiền đọng trên tài khoản không hoạt động (Luồng ngoại lệ 4A)
-- -----------------------------------------------------------------------------
SELECT 
    a.account_number,
    a.cif_number,
    c.full_name,
    c.phone_number,
    a.status AS account_status,
    a.current_balance,
    a.opened_at
FROM accounts a
JOIN customers c ON a.cif_number = c.cif_number
WHERE a.status = 'DORMANT'
  AND a.current_balance > 0;


-- =============================================================================
-- PHẦN B: BÀI TẬP VỀ NHÀ (ĐỐI SOÁT 3 BẢNG CUSTOMERS - ACCOUNTS - TRANSACTIONS)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Câu 5: Báo cáo tổng hợp đối soát 3 bảng: Khách hàng (CUSTOMERS) - Tài khoản (ACCOUNTS) - Giao dịch (TRANSACTIONS)
-- Thống kê số lượng giao dịch, tổng tiền vào (Credit) và tổng tiền ra (Debit) cho từng tài khoản
-- -----------------------------------------------------------------------------
SELECT 
    c.cif_number,
    c.full_name,
    c.tier,
    a.account_number,
    a.status AS account_status,
    a.current_balance,
    a.hold_amount,
    a.min_balance,
    GREATEST(0, a.current_balance - a.hold_amount - a.min_balance + a.overdraft_limit) AS available_balance,
    COUNT(t.txn_id) AS total_transactions,
    COALESCE(SUM(CASE WHEN t.dc_flag = 'C' AND t.status = 'SUCCESS' THEN t.amount ELSE 0 END), 0) AS total_credit_inflow,
    COALESCE(SUM(CASE WHEN t.dc_flag = 'D' AND t.status = 'SUCCESS' THEN t.amount ELSE 0 END), 0) AS total_debit_outflow
FROM customers c
JOIN accounts a ON c.cif_number = a.cif_number
LEFT JOIN transactions t ON a.account_number = t.account_number
GROUP BY 
    c.cif_number, 
    c.full_name, 
    c.tier, 
    a.account_number, 
    a.status, 
    a.current_balance, 
    a.hold_amount, 
    a.min_balance, 
    a.overdraft_limit
ORDER BY a.account_number ASC;
