-- =============================================================================
-- AFRIDI INN - RESTAURANT MANAGEMENT AND ONLINE ORDER TRACKING SYSTEM
-- File    : db/05b_tests_constraints.sql
-- Owner   : Person 3 (Backend B)
-- Step    : 6 (part B) - Constraint & Integrity Tests
-- Engine  : PostgreSQL 14+ (written for pgAdmin 4 Query Tool)
--
-- HOW TO RUN:
--   Run each block individually in pgAdmin Query Tool (highlight block > F5).
--   Every test is wrapped in BEGIN ... ROLLBACK so no test data persists.
--   Expected outcome is stated above each test.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- TEST 1: Table number 10 rejected (multiple of 10) -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO restaurant_table (branch_id, table_no, capacity) VALUES (1, 10, 4);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 2: Table number 20 rejected (multiple of 10) -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO restaurant_table (branch_id, table_no, capacity) VALUES (1, 20, 4);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 3: Table number 0 and -1 rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO restaurant_table (branch_id, table_no, capacity) VALUES (1, 0, 4);
ROLLBACK;

BEGIN;
INSERT INTO restaurant_table (branch_id, table_no, capacity) VALUES (1, -1, 4);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 4: Table number 17 accepted -> EXPECTED: SUCCEED (1 row inserted)
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO restaurant_table (branch_id, table_no, capacity) VALUES (1, 17, 4);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 5: Duplicate table_no in same branch rejected -> EXPECTED: FAIL (23505)
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO restaurant_table (branch_id, table_no, capacity) VALUES (1, 1, 4);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 6: NIC with 12 digits rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO employee (branch_id, full_name, nic, role, staff_level, username, password_hash)
VALUES (1, 'Bad NIC 12', '421011234567', 'WAITER', 'Junior', 'test_nic12', 'hash');
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 7: NIC with letters rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO employee (branch_id, full_name, nic, role, staff_level, username, password_hash)
VALUES (1, 'Bad NIC Alpha', '42101ABCDEF12', 'WAITER', 'Junior', 'test_nicalpha', 'hash');
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 8: Duplicate NIC rejected -> EXPECTED: FAIL (23505)
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO employee (branch_id, full_name, nic, role, staff_level, username, password_hash)
VALUES (1, 'Dup NIC', '4210112345671', 'WAITER', 'Junior', 'test_dupnic', 'hash');
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 9: Invalid employee role rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO employee (branch_id, full_name, nic, role, staff_level, username, password_hash)
VALUES (1, 'Bad Role', '4210199999991', 'ADMIN', 'Junior', 'test_badrole', 'hash');
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 10: Negative menu item price rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO menu_item_size (menu_item_id, size_label, price) VALUES (1, 'InvalidNeg', -50.00);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 11: Order item quantity = 0 rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
-- ONLINE orders need no table, avoiding tables occupied by 04b_seed_orders.sql.
SELECT sp_place_order(
    1,
    'ONLINE',
    NULL,
    'Constraint Test Customer',
    '03009990011',
    NULL,
    NULL,
    '[{"size_id":1,"quantity":1}]'::jsonb
) AS oid;
INSERT INTO order_item (order_id, size_id, quantity, unit_price_at_order)
VALUES ((SELECT MAX(order_id) FROM customer_order), 1, 0, 1800.00);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 12: Customer feedback rating = 6 rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO customer (customer_name, phone) VALUES ('Test Cust', '03009998877');
INSERT INTO customer_feedback (customer_id, order_id, rating, comments)
VALUES ((SELECT MAX(customer_id) FROM customer), NULL, 6, 'Invalid rating');
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 13: Customer feedback rating = 5 accepted -> EXPECTED: SUCCEED
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO customer (customer_name, phone) VALUES ('Test Cust', '03009998878');
INSERT INTO customer_feedback (customer_id, order_id, rating, comments)
VALUES ((SELECT MAX(customer_id) FROM customer), NULL, 5, 'Great food!');
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 14: Second payment for the same order rejected -> EXPECTED: FAIL (23505)
-- -----------------------------------------------------------------------------
BEGIN;
DO $$
DECLARE
    v_oid INT;
BEGIN
    -- ONLINE orders need no table, avoiding tables occupied by 04b_seed_orders.sql.
    v_oid := sp_place_order(
        1,
        'ONLINE',
        NULL,
        'Constraint Test Customer',
        '03009990014',
        NULL,
        NULL,
        '[{"size_id":3,"quantity":1}]'::jsonb
    );
    INSERT INTO payment (order_id, method_name, payment_status, amount, paid_at)
    VALUES (v_oid, 'Cash', 'Paid', 1250.00, CURRENT_TIMESTAMP);
    -- Second insert for same order_id must fail uq_payment_order
    INSERT INTO payment (order_id, method_name, payment_status, amount, paid_at)
    VALUES (v_oid, 'Card', 'Paid', 1250.00, CURRENT_TIMESTAMP);
END $$;
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 15: Lowercase branch_code rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO branch (branch_code, branch_name, phone, address)
VALUES ('khi3', 'Lowercase Branch', '021-11111111', 'Karachi');
ROLLBACK;
