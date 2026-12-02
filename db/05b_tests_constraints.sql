-- =============================================================================
-- AFRIDI INN - RESTAURANT MANAGEMENT AND ONLINE ORDER TRACKING SYSTEM
-- File    : db/05b_tests_constraints.sql
-- Owner   : Person 3 (Backend B)
-- Step    : 6 (part B) - Constraint & Integrity Tests
-- Engine  : PostgreSQL 14+ (written for pgAdmin 4 Query Tool)
--
-- HOW TO RUN:
--   Run this entire file once in pgAdmin Query Tool. Expected SQL errors are
--   caught and reported as PASS, so they do not leave the transaction aborted.
--   Every test is wrapped in BEGIN ... ROLLBACK so no test data persists.
--   If pgAdmin is already showing SQLSTATE 25P02, run ROLLBACK; first in that
--   Query Tool tab, then execute this file.
--   Expected outcome is stated above each test.
-- =============================================================================

CREATE TEMP TABLE IF NOT EXISTS _test_temp_schema_init (initialized BOOLEAN);
DROP TABLE _test_temp_schema_init;
CREATE OR REPLACE FUNCTION pg_temp.assert_expected_sqlstate(
    p_statement TEXT,
    p_expected_state TEXT,
    p_test_name TEXT
) RETURNS VOID AS $assert$
DECLARE
    v_actual_state TEXT;
BEGIN
    BEGIN
        EXECUTE p_statement;
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_actual_state = RETURNED_SQLSTATE;
        IF v_actual_state = p_expected_state THEN
            RAISE NOTICE 'PASS: % raised expected SQLSTATE %', p_test_name, p_expected_state;
            RETURN;
        END IF;

        RAISE NOTICE 'FAIL: % expected SQLSTATE %, got %', p_test_name, p_expected_state, v_actual_state;
        RAISE;
    END;

    RAISE EXCEPTION 'FAIL: % expected SQLSTATE %, but the statement succeeded.',
        p_test_name, p_expected_state
        USING ERRCODE = 'P0001';
END;
$assert$ LANGUAGE plpgsql;

-- -----------------------------------------------------------------------------
-- TEST 1: Table number 10 rejected (multiple of 10) -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO restaurant_table (branch_id, table_no, capacity) VALUES (1, 10, 4)$sql$,
    '23514', '1 table number 10 rejected'
);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 2: Table number 20 rejected (multiple of 10) -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO restaurant_table (branch_id, table_no, capacity) VALUES (1, 20, 4)$sql$,
    '23514', '2 table number 20 rejected'
);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 3: Table number 0 and -1 rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO restaurant_table (branch_id, table_no, capacity) VALUES (1, 0, 4)$sql$,
    '23514', '3a table number zero rejected'
);
ROLLBACK;

BEGIN;
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO restaurant_table (branch_id, table_no, capacity) VALUES (1, -1, 4)$sql$,
    '23514', '3b negative table number rejected'
);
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
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO restaurant_table (branch_id, table_no, capacity) VALUES (1, 1, 4)$sql$,
    '23505', '5 duplicate table number rejected'
);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 6: NIC with 12 digits rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO employee (branch_id, full_name, nic, role, staff_level, username, password_hash)
         VALUES (1, 'Bad NIC 12', '421011234567', 'WAITER', 'Junior', 'test_nic12', 'hash')$sql$,
    '23514', '6 12-digit NIC rejected'
);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 7: NIC with letters rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO employee (branch_id, full_name, nic, role, staff_level, username, password_hash)
         VALUES (1, 'Bad NIC Alpha', '42101ABCDEF12', 'WAITER', 'Junior', 'test_nicalpha', 'hash')$sql$,
    '23514', '7 non-numeric NIC rejected'
);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 8: Duplicate NIC rejected -> EXPECTED: FAIL (23505)
-- -----------------------------------------------------------------------------
BEGIN;
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO employee (branch_id, full_name, nic, role, staff_level, username, password_hash)
         VALUES (1, 'Dup NIC', '4210112345671', 'WAITER', 'Junior', 'test_dupnic', 'hash')$sql$,
    '23505', '8 duplicate NIC rejected'
);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 9: Invalid employee role rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO employee (branch_id, full_name, nic, role, staff_level, username, password_hash)
         VALUES (1, 'Bad Role', '4210199999991', 'ADMIN', 'Junior', 'test_badrole', 'hash')$sql$,
    '23514', '9 invalid employee role rejected'
);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 10: Negative menu item price rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO menu_item_size (menu_item_id, size_label, price) VALUES (1, 'InvalidNeg', -50.00)$sql$,
    '23514', '10 negative menu price rejected'
);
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
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO order_item (order_id, size_id, quantity, unit_price_at_order)
         VALUES ((SELECT MAX(order_id) FROM customer_order), 1, 0, 1800.00)$sql$,
    '23514', '11 zero order-item quantity rejected'
);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 12: Customer feedback rating = 6 rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO customer (customer_name, phone) VALUES ('Test Cust', '03009998877');
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO customer_feedback (customer_id, order_id, rating, comments)
         VALUES ((SELECT MAX(customer_id) FROM customer), NULL, 6, 'Invalid rating')$sql$,
    '23514', '12 feedback rating six rejected'
);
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
-- ONLINE orders need no table, avoiding tables occupied by 04b_seed_orders.sql.
CREATE TEMP TABLE tmp_t14_order AS
SELECT sp_place_order(
        1,
        'ONLINE',
        NULL,
        'Constraint Test Customer',
        '03009990014',
        NULL,
        NULL,
        '[{"size_id":3,"quantity":1}]'::jsonb
    ) AS order_id;
INSERT INTO payment (order_id, method_name, payment_status, amount, paid_at)
SELECT order_id, 'Cash', 'Paid', 1250.00, CURRENT_TIMESTAMP FROM tmp_t14_order;
-- Second insert for the same order must fail uq_payment_order.
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO payment (order_id, method_name, payment_status, amount, paid_at)
         SELECT order_id, 'Card', 'Paid', 1250.00, CURRENT_TIMESTAMP FROM tmp_t14_order$sql$,
    '23505', '14 duplicate payment rejected'
);
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 15: Lowercase branch_code rejected -> EXPECTED: FAIL (23514)
-- -----------------------------------------------------------------------------
BEGIN;
SELECT pg_temp.assert_expected_sqlstate(
    $sql$INSERT INTO branch (branch_code, branch_name, phone, address)
         VALUES ('khi3', 'Lowercase Branch', '021-11111111', 'Karachi')$sql$,
    '23514', '15 lowercase branch code rejected'
);
ROLLBACK;

DROP FUNCTION pg_temp.assert_expected_sqlstate(TEXT, TEXT, TEXT);
