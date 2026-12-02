-- =============================================================================
-- AFRIDI INN - RESTAURANT MANAGEMENT AND ONLINE ORDER TRACKING SYSTEM
-- File    : db/05a_tests_triggers_procedures.sql
-- Owner   : Person 2 (Backend A: Orders and Workflow)
-- Step    : B2 [Step 6, part A] — Trigger & Stored Procedure SQL Tests
-- Engine  : PostgreSQL 14+ (written for pgAdmin 4 Query Tool / psql)
-- HOW TO RUN:
--   If pgAdmin is already showing SQLSTATE 25P02, run ROLLBACK; first in that
--   Query Tool tab. Then execute this entire file once. Expected failures are
--   caught below and reported as PASS. The optional two-tab concurrency check
--   in Test 2 must be run separately if you need to demonstrate concurrency.
-- =============================================================================

-- Run this file from top to bottom. Expected SQL errors are caught by this
-- session-local helper so they do not leave pgAdmin's transaction aborted.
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
-- TEST 1: Bill & Daily Order Numbering (Per Branch, Per Day, Day Reset)
-- Expected Result:
--   - Branch T2A1 on 2026-12-02 gets daily_order_number 1, 2, 3 and bill_number
--     ending in -0001, -0002, -0003.
--   - Branch T2B1 on 2026-12-02 starts independently at -0001.
--   - Branch T2A1 on 2026-12-03 resets to -0001.
-- -----------------------------------------------------------------------------
BEGIN;

INSERT INTO branch (branch_code, branch_name, phone, address, is_active)
VALUES
    ('T2A1', 'Test Branch A1', '021-11111111', 'Karachi Test St 1', TRUE),
    ('T2B1', 'Test Branch B1', '021-22222222', 'Karachi Test St 2', TRUE);

INSERT INTO restaurant_table (branch_id, table_no, capacity, status)
SELECT branch_id, 1, 4, 'Available'
FROM branch WHERE branch_code IN ('T2A1', 'T2B1');

-- Insert one order per statement so MAX(daily_order_number) sees the prior
-- statement's order while the numbering trigger runs.
INSERT INTO customer_order (branch_id, table_id, order_channel, order_date, order_status)
SELECT br.branch_id, rt.table_id, 'DINE_IN', DATE '2026-12-02', 'AT_CHEF'
FROM branch br JOIN restaurant_table rt ON rt.branch_id = br.branch_id
WHERE br.branch_code = 'T2A1';

INSERT INTO customer_order (branch_id, table_id, order_channel, order_date, order_status)
SELECT br.branch_id, rt.table_id, 'DINE_IN', DATE '2026-12-02', 'AT_CHEF'
FROM branch br JOIN restaurant_table rt ON rt.branch_id = br.branch_id
WHERE br.branch_code = 'T2A1';

INSERT INTO customer_order (branch_id, table_id, order_channel, order_date, order_status)
SELECT br.branch_id, rt.table_id, 'DINE_IN', DATE '2026-12-02', 'AT_CHEF'
FROM branch br JOIN restaurant_table rt ON rt.branch_id = br.branch_id
WHERE br.branch_code = 'T2A1';

INSERT INTO customer_order (branch_id, table_id, order_channel, order_date, order_status)
SELECT br.branch_id, rt.table_id, 'DINE_IN', DATE '2026-12-02', 'AT_CHEF'
FROM branch br JOIN restaurant_table rt ON rt.branch_id = br.branch_id
WHERE br.branch_code = 'T2B1';

INSERT INTO customer_order (branch_id, table_id, order_channel, order_date, order_status)
SELECT br.branch_id, rt.table_id, 'DINE_IN', DATE '2026-12-03', 'AT_CHEF'
FROM branch br JOIN restaurant_table rt ON rt.branch_id = br.branch_id
WHERE br.branch_code = 'T2A1';

SELECT
    br.branch_code,
    co.order_date,
    co.daily_order_number,
    co.bill_number
FROM customer_order co
JOIN branch br ON br.branch_id = co.branch_id
WHERE br.branch_code IN ('T2A1', 'T2B1')
ORDER BY br.branch_code, co.order_date, co.daily_order_number;

ROLLBACK;


-- -----------------------------------------------------------------------------
-- TEST 2: Concurrent Order Numbering Under Advisory Lock (Two pgAdmin Tabs)
-- Expected Result:
--   - Running Step B simultaneously in TWO pgAdmin Query Tool tabs for the
--     same branch and date succeeds with ZERO duplicate bill_number values.
-- -----------------------------------------------------------------------------

-- Step A (Setup):
INSERT INTO branch (branch_code, branch_name, phone, address, is_active)
VALUES ('TCON', 'Concurrency Test Branch', '021-33333333', 'Karachi', TRUE)
ON CONFLICT (branch_code) DO NOTHING;

INSERT INTO restaurant_table (branch_id, table_no, capacity, status)
SELECT branch_id, 1, 4, 'Available'
FROM branch WHERE branch_code = 'TCON'
ON CONFLICT (branch_id, table_no) DO NOTHING;

-- Step B (RUN IN BOTH QUERY TOOL TABS SIMULTANEOUSLY):
INSERT INTO customer_order (branch_id, table_id, order_channel, order_date, order_status)
SELECT br.branch_id, rt.table_id, 'DINE_IN', DATE '2026-12-02', 'AT_CHEF'
FROM branch br
JOIN restaurant_table rt ON rt.branch_id = br.branch_id
WHERE br.branch_code = 'TCON' AND rt.table_no = 1
RETURNING order_id, daily_order_number, bill_number;

-- Step C (Verify & Cleanup):
SELECT order_id, order_date, daily_order_number, bill_number
FROM customer_order
WHERE branch_id = (SELECT branch_id FROM branch WHERE branch_code = 'TCON')
ORDER BY order_id;

DELETE FROM customer_order
WHERE branch_id = (SELECT branch_id FROM branch WHERE branch_code = 'TCON');

DELETE FROM restaurant_table
WHERE branch_id = (SELECT branch_id FROM branch WHERE branch_code = 'TCON');

DELETE FROM branch
WHERE branch_code = 'TCON';


-- -----------------------------------------------------------------------------
-- TEST 3: Cancellation Approver Trigger (trg_check_cancel_approver)
-- Expected Result:
--   - Subtest 3a: Setting order_status = 'CANCELLED' with NULL approver FAILS.
--   - Subtest 3b: Setting approved_by_employee_id to a CASHIER FAILS.
--   - Subtest 3c: Setting approved_by_employee_id to an active MANAGER SUCCEEDS.
-- -----------------------------------------------------------------------------

-- Subtest 3a (Expected FAIL: missing approver):
BEGIN;
INSERT INTO branch (branch_code, branch_name, phone, address, is_active)
VALUES ('T3A1', 'Test 3A', '021-44444441', 'Karachi', TRUE);

INSERT INTO restaurant_table (branch_id, table_no, capacity, status)
SELECT branch_id, 1, 4, 'Available' FROM branch WHERE branch_code = 'T3A1';

INSERT INTO customer_order (branch_id, table_id, order_channel, order_date, order_status)
SELECT br.branch_id, rt.table_id, 'DINE_IN', CURRENT_DATE, 'AT_CHEF'
FROM branch br JOIN restaurant_table rt ON rt.branch_id = br.branch_id
WHERE br.branch_code = 'T3A1';

SELECT pg_temp.assert_expected_sqlstate(
    $sql$
        UPDATE customer_order
        SET order_status = 'CANCELLED', cancellation_reason = 'Guest left early'
        WHERE branch_id = (SELECT branch_id FROM branch WHERE branch_code = 'T3A1')
    $sql$,
    'P0001',
    '3a cancellation without approver'
);
ROLLBACK;

-- Subtest 3b (Expected FAIL: CASHIER cannot approve cancellation):
BEGIN;
INSERT INTO branch (branch_code, branch_name, phone, address, is_active)
VALUES ('T3B1', 'Test 3B', '021-44444442', 'Karachi', TRUE);

INSERT INTO restaurant_table (branch_id, table_no, capacity, status)
SELECT branch_id, 1, 4, 'Available' FROM branch WHERE branch_code = 'T3B1';

INSERT INTO employee (
    branch_id, full_name, nic, role, staff_level, username, password_hash, is_active
)
SELECT branch_id, 'Cashier Test', '4210111111101', 'CASHIER', 'Junior', 't3b_cashier', 'hash_val', TRUE
FROM branch WHERE branch_code = 'T3B1';

INSERT INTO customer_order (branch_id, table_id, order_channel, order_date, order_status)
SELECT br.branch_id, rt.table_id, 'DINE_IN', CURRENT_DATE, 'AT_CHEF'
FROM branch br JOIN restaurant_table rt ON rt.branch_id = br.branch_id
WHERE br.branch_code = 'T3B1';

SELECT pg_temp.assert_expected_sqlstate(
    $sql$
        UPDATE customer_order
        SET order_status = 'CANCELLED',
            cancellation_reason = 'Cashier self-approval attempt',
            approved_by_employee_id = (SELECT employee_id FROM employee WHERE username = 't3b_cashier')
        WHERE branch_id = (SELECT branch_id FROM branch WHERE branch_code = 'T3B1')
    $sql$,
    'P0001',
    '3b cashier cannot approve cancellation'
);
ROLLBACK;

-- Subtest 3c (Expected PASS: active MANAGER approves cancellation):
BEGIN;
INSERT INTO branch (branch_code, branch_name, phone, address, is_active)
VALUES ('T3C1', 'Test 3C', '021-44444443', 'Karachi', TRUE);

INSERT INTO restaurant_table (branch_id, table_no, capacity, status)
SELECT branch_id, 1, 4, 'Available' FROM branch WHERE branch_code = 'T3C1';

INSERT INTO employee (
    branch_id, full_name, nic, role, staff_level, username, password_hash, is_active
)
SELECT branch_id, 'Manager Test', '4210111111102', 'MANAGER', 'Senior', 't3c_mgr', 'hash_val', TRUE
FROM branch WHERE branch_code = 'T3C1';

INSERT INTO customer_order (branch_id, table_id, order_channel, order_date, order_status)
SELECT br.branch_id, rt.table_id, 'DINE_IN', CURRENT_DATE, 'AT_CHEF'
FROM branch br JOIN restaurant_table rt ON rt.branch_id = br.branch_id
WHERE br.branch_code = 'T3C1';

UPDATE customer_order
SET order_status = 'CANCELLED',
    cancellation_reason = 'Approved by branch manager',
    approved_by_employee_id = (SELECT employee_id FROM employee WHERE username = 't3c_mgr')
WHERE branch_id = (SELECT branch_id FROM branch WHERE branch_code = 'T3C1')
RETURNING order_id, order_status, approved_by_employee_id, cancellation_reason;
ROLLBACK;


-- -----------------------------------------------------------------------------
-- TEST 4: Block Editing Order Items After Billing (trg_block_edit_after_bill)
-- Expected Result:
--   - Inserting a new order_item once order_status = 'BILLED' FAILS with
--     an exception from fn_block_edit_after_bill().
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO branch (branch_code, branch_name, phone, address, is_active)
VALUES ('T401', 'Test 4', '021-55555551', 'Karachi', TRUE);

INSERT INTO restaurant_table (branch_id, table_no, capacity, status)
SELECT branch_id, 1, 4, 'Billing' FROM branch WHERE branch_code = 'T401';

INSERT INTO menu_category (category_name, description, is_active)
VALUES ('T4 Cat', 'Test Category', TRUE);

INSERT INTO menu_item (category_id, item_name, description, requires_butcher, is_available)
SELECT category_id, 'T4 Karahi', 'Test dish', FALSE, TRUE
FROM menu_category WHERE category_name = 'T4 Cat';

INSERT INTO menu_item_size (menu_item_id, size_label, price)
SELECT menu_item_id, 'Full', 1800.00
FROM menu_item WHERE item_name = 'T4 Karahi';

INSERT INTO customer_order (branch_id, table_id, order_channel, order_date, order_status)
SELECT br.branch_id, rt.table_id, 'DINE_IN', CURRENT_DATE, 'BILLED'
FROM branch br JOIN restaurant_table rt ON rt.branch_id = br.branch_id
WHERE br.branch_code = 'T401';

-- Expected to FAIL:
SELECT pg_temp.assert_expected_sqlstate(
    $sql$
        INSERT INTO order_item (order_id, size_id, quantity, unit_price_at_order, line_status)
        SELECT
            (SELECT order_id FROM customer_order WHERE branch_id = (SELECT branch_id FROM branch WHERE branch_code = 'T401')),
            (SELECT size_id FROM menu_item_size WHERE size_label = 'Full' AND menu_item_id = (SELECT menu_item_id FROM menu_item WHERE item_name = 'T4 Karahi')),
            1,
            1800.00,
            'PENDING'
    $sql$,
    'P0001',
    '4 order-item edits blocked after billing'
);

ROLLBACK;


-- -----------------------------------------------------------------------------
-- TEST 5: Price Snapshot Protection After Menu Price Change
-- Expected Result:
--   - Order placed at price 1500.00 keeps unit_price_at_order = 1500.00 and
--     grand_total = 3000.00 even after menu_item_size.price is updated to 2500.00.
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO branch (branch_code, branch_name, phone, address, is_active)
VALUES ('T501', 'Test 5', '021-66666661', 'Karachi', TRUE);

INSERT INTO restaurant_table (branch_id, table_no, capacity, status)
SELECT branch_id, 1, 4, 'Available'
FROM branch WHERE branch_code = 'T501';

INSERT INTO menu_category (category_name, description, is_active)
VALUES ('T5 Cat', 'Test Category', TRUE);

INSERT INTO menu_item (category_id, item_name, description, requires_butcher, is_available)
SELECT category_id, 'T5 Tikka', 'Test item', FALSE, TRUE
FROM menu_category WHERE category_name = 'T5 Cat';

INSERT INTO menu_item_size (menu_item_id, size_label, price)
SELECT menu_item_id, 'Regular', 1500.00
FROM menu_item WHERE item_name = 'T5 Tikka';

-- Store the generated ID in a temporary table; pgAdmin Query Tool does not
-- support psql-style named variables.
CREATE TEMP TABLE tmp_t5_order AS
SELECT sp_place_order(
    (SELECT branch_id FROM branch WHERE branch_code = 'T501'),
    'DINE_IN',
    (SELECT table_id
     FROM restaurant_table
     WHERE branch_id = (SELECT branch_id FROM branch WHERE branch_code = 'T501')
       AND table_no = 1),
    NULL,
    NULL,
    NULL,
    NULL,
    jsonb_build_array(
        jsonb_build_object(
            'size_id', (
                SELECT size_id
                FROM menu_item_size
                WHERE menu_item_id = (
                    SELECT menu_item_id
                    FROM menu_item
                    WHERE item_name = 'T5 Tikka'
                )
            ),
            'quantity', 2
        )
    )
) AS order_id;

UPDATE menu_item_size
SET price = 2500.00
WHERE menu_item_id = (SELECT menu_item_id FROM menu_item WHERE item_name = 'T5 Tikka');

SELECT
    oi.quantity,
    oi.unit_price_at_order,
    mis.price AS current_menu_price,
    vt.grand_total
FROM order_item oi
JOIN menu_item_size mis ON mis.size_id = oi.size_id
JOIN v_order_totals vt ON vt.order_id = oi.order_id
WHERE oi.order_id = (SELECT order_id FROM tmp_t5_order);

ROLLBACK;


-- -----------------------------------------------------------------------------
-- TEST 6: Channel Constraints in sp_place_order
-- Expected Result:
--   - Subtest 6a: DINE_IN without table_id FAILS.
--   - Subtest 6b: ONLINE with table_id FAILS.
-- -----------------------------------------------------------------------------

-- Subtest 6a (Expected FAIL: DINE_IN without table_id):
BEGIN;
INSERT INTO branch (branch_code, branch_name, phone, address, is_active)
VALUES ('T6A1', 'Test 6A', '021-77777771', 'Karachi', TRUE);

INSERT INTO menu_category (category_name, description, is_active)
VALUES ('T6A Cat', 'Test', TRUE);

INSERT INTO menu_item (category_id, item_name, requires_butcher, is_available)
SELECT category_id, 'T6A Dish', FALSE, TRUE FROM menu_category WHERE category_name = 'T6A Cat';

INSERT INTO menu_item_size (menu_item_id, size_label, price)
SELECT menu_item_id, 'Std', 500.00 FROM menu_item WHERE item_name = 'T6A Dish';

SELECT pg_temp.assert_expected_sqlstate(
    $sql$
        SELECT sp_place_order(
            (SELECT branch_id FROM branch WHERE branch_code = 'T6A1'),
            'DINE_IN', NULL, NULL, NULL, NULL, NULL,
            jsonb_build_array(
                jsonb_build_object('size_id', (SELECT size_id FROM menu_item_size WHERE menu_item_id = (SELECT menu_item_id FROM menu_item WHERE item_name = 'T6A Dish')), 'quantity', 1)
            )
        )
    $sql$,
    'P0001',
    '6a dine-in order requires a table'
);
ROLLBACK;

-- Subtest 6b (Expected FAIL: ONLINE with table_id):
BEGIN;
INSERT INTO branch (branch_code, branch_name, phone, address, is_active)
VALUES ('T6B1', 'Test 6B', '021-77777772', 'Karachi', TRUE);

INSERT INTO restaurant_table (branch_id, table_no, capacity, status)
SELECT branch_id, 1, 2, 'Available' FROM branch WHERE branch_code = 'T6B1';

INSERT INTO menu_category (category_name, description, is_active)
VALUES ('T6B Cat', 'Test', TRUE);

INSERT INTO menu_item (category_id, item_name, requires_butcher, is_available)
SELECT category_id, 'T6B Dish', FALSE, TRUE FROM menu_category WHERE category_name = 'T6B Cat';

INSERT INTO menu_item_size (menu_item_id, size_label, price)
SELECT menu_item_id, 'Std', 500.00 FROM menu_item WHERE item_name = 'T6B Dish';

SELECT pg_temp.assert_expected_sqlstate(
    $sql$
        SELECT sp_place_order(
            (SELECT branch_id FROM branch WHERE branch_code = 'T6B1'),
            'ONLINE',
            (SELECT table_id FROM restaurant_table WHERE branch_id = (SELECT branch_id FROM branch WHERE branch_code = 'T6B1') AND table_no = 1),
            'Customer One', '03001234567', NULL, NULL,
            jsonb_build_array(
                jsonb_build_object('size_id', (SELECT size_id FROM menu_item_size WHERE menu_item_id = (SELECT menu_item_id FROM menu_item WHERE item_name = 'T6B Dish')), 'quantity', 1)
            )
        )
    $sql$,
    'P0001',
    '6b online order cannot have a table'
);
ROLLBACK;


-- -----------------------------------------------------------------------------
-- TEST 7: End-to-End Stored Procedures & Invalid Transition Rejection
-- Expected Result:
--   - Online order starts PLACED -> sp_confirm_online_order moves to AT_BUTCHER
--     -> sp_advance_line advances meat line to BUTCHER_DONE, COOKING, READY
--     -> sp_dispatch_order moves to DISPATCHED -> sp_cancel_order moves to
--     CANCELLED with MANAGER approval.
--   - Subtest 7b: Invalid jump PENDING -> READY on meat line FAILS.
-- -----------------------------------------------------------------------------
BEGIN;
INSERT INTO branch (branch_code, branch_name, phone, address, is_active)
VALUES ('T701', 'Test 7', '021-88888881', 'Karachi', TRUE);

INSERT INTO employee (
    branch_id, full_name, nic, role, staff_level, username, password_hash, is_active
)
SELECT branch_id, v.fname, v.nic, v.role, 'Senior', v.uname, 'hash_val', TRUE
FROM branch
CROSS JOIN (
    VALUES
        ('T7 Cashier', '4210122222201', 'CASHIER', 't7_cashier'),
        ('T7 Butcher', '4210122222202', 'BUTCHER', 't7_butcher'),
        ('T7 Chef',    '4210122222203', 'CHEF',    't7_chef'),
        ('T7 Disp',    '4210122222204', 'DISPATCH','t7_disp'),
        ('T7 Mgr',     '4210122222205', 'MANAGER', 't7_mgr')
) AS v(fname, nic, role, uname)
WHERE branch.branch_code = 'T701';

INSERT INTO menu_category (category_name, description, is_active)
VALUES ('T7 Meat', 'Mutton & Beef', TRUE);

INSERT INTO menu_item (category_id, item_name, requires_butcher, is_available)
SELECT category_id, 'T7 Mutton Handi', TRUE, TRUE
FROM menu_category WHERE category_name = 'T7 Meat';

INSERT INTO menu_item_size (menu_item_id, size_label, price)
SELECT menu_item_id, 'Half', 2200.00
FROM menu_item WHERE item_name = 'T7 Mutton Handi';

-- Store generated IDs in temporary tables for use throughout this test.
CREATE TEMP TABLE tmp_t7_order AS
SELECT sp_place_order(
    (SELECT branch_id FROM branch WHERE branch_code = 'T701'),
    'ONLINE',
    NULL,
    'Zainab Tariq',
    '03019876543',
    NULL,
    'Extra ginger',
    jsonb_build_array(
        jsonb_build_object(
            'size_id', (
                SELECT size_id
                FROM menu_item_size
                WHERE menu_item_id = (
                    SELECT menu_item_id
                    FROM menu_item
                    WHERE item_name = 'T7 Mutton Handi'
                )
            ),
            'quantity', 1
        )
    )
) AS order_id;

SELECT order_status, tracking_token IS NOT NULL AS has_token
FROM customer_order
WHERE order_id = (SELECT order_id FROM tmp_t7_order);

SELECT sp_confirm_online_order(
    (SELECT order_id FROM tmp_t7_order),
    (SELECT employee_id FROM employee WHERE username = 't7_cashier')
);
SELECT order_status
FROM customer_order
WHERE order_id = (SELECT order_id FROM tmp_t7_order);

CREATE TEMP TABLE tmp_t7_item AS
SELECT order_item_id
FROM order_item
WHERE order_id = (SELECT order_id FROM tmp_t7_order)
LIMIT 1;

SELECT sp_advance_line(
    (SELECT order_item_id FROM tmp_t7_item),
    'BUTCHER_DONE',
    (SELECT employee_id FROM employee WHERE username = 't7_butcher')
);
SELECT sp_advance_line(
    (SELECT order_item_id FROM tmp_t7_item),
    'COOKING',
    (SELECT employee_id FROM employee WHERE username = 't7_chef')
);
SELECT sp_advance_line(
    (SELECT order_item_id FROM tmp_t7_item),
    'READY',
    (SELECT employee_id FROM employee WHERE username = 't7_chef')
);
SELECT order_status FROM customer_order WHERE order_id = (SELECT order_id FROM tmp_t7_order);

SELECT sp_dispatch_order(
    (SELECT order_id FROM tmp_t7_order),
    (SELECT employee_id FROM employee WHERE username = 't7_disp')
);
SELECT order_status FROM customer_order WHERE order_id = (SELECT order_id FROM tmp_t7_order);

SELECT sp_cancel_order(
    (SELECT order_id FROM tmp_t7_order),
    (SELECT employee_id FROM employee WHERE username = 't7_mgr'),
    'Customer cancelled delivery request'
);
SELECT order_status, cancellation_reason FROM customer_order WHERE order_id = (SELECT order_id FROM tmp_t7_order);

-- ROLLBACK also removes the temporary tables created inside this transaction.
ROLLBACK;

-- Subtest 7b (Expected FAIL: invalid jump PENDING -> READY on meat line):
BEGIN;
INSERT INTO branch (branch_code, branch_name, phone, address, is_active)
VALUES ('T7B1', 'Test 7B', '021-88888882', 'Karachi', TRUE);

INSERT INTO employee (
    branch_id, full_name, nic, role, staff_level, username, password_hash, is_active
)
SELECT branch_id, 'T7B Chef', '4210122222209', 'CHEF', 'Senior', 't7b_chef', 'hash_val', TRUE
FROM branch WHERE branch_code = 'T7B1';

INSERT INTO menu_category (category_name, description, is_active)
VALUES ('T7B Cat', 'Meat', TRUE);

INSERT INTO menu_item (category_id, item_name, requires_butcher, is_available)
SELECT category_id, 'T7B Beef', TRUE, TRUE
FROM menu_category WHERE category_name = 'T7B Cat';

INSERT INTO menu_item_size (menu_item_id, size_label, price)
SELECT menu_item_id, 'Full', 3000.00
FROM menu_item WHERE item_name = 'T7B Beef';

CREATE TEMP TABLE tmp_t7b_order AS
SELECT sp_place_order(
    (SELECT branch_id FROM branch WHERE branch_code = 'T7B1'),
    'ONLINE',
    NULL,
    'Ali Raza',
    '03025556667',
    NULL,
    NULL,
    jsonb_build_array(
        jsonb_build_object(
            'size_id', (
                SELECT size_id
                FROM menu_item_size
                WHERE menu_item_id = (
                    SELECT menu_item_id
                    FROM menu_item
                    WHERE item_name = 'T7B Beef'
                )
            ),
            'quantity', 1
        )
    )
) AS order_id;

SELECT pg_temp.assert_expected_sqlstate(
    $sql$
        SELECT sp_advance_line(
            (SELECT order_item_id
             FROM order_item
             WHERE order_id = (SELECT order_id FROM tmp_t7b_order)
             LIMIT 1),
            'READY',
            (SELECT employee_id FROM employee WHERE username = 't7b_chef')
        )
    $sql$,
    'P0001',
    '7b invalid meat-line transition'
);

ROLLBACK;

DROP FUNCTION pg_temp.assert_expected_sqlstate(TEXT, TEXT, TEXT);
