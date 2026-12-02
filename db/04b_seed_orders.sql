-- =============================================================================
-- AFRIDI INN - RESTAURANT MANAGEMENT AND ONLINE ORDER TRACKING SYSTEM
-- File    : db/04b_seed_orders.sql
-- Owner   : Person 2 (Backend A: Orders and Workflow)
-- Step    : B3 [Step 5, part B] — Sample Orders, Payments & Feedback Seed Data
-- Engine  : PostgreSQL 14+ (written for pgAdmin 4 Query Tool / psql)
--
-- PREREQUISITES:
--   Run after db/01_tables.sql, db/02_triggers_functions.sql,
--   db/03_procedures_views.sql, and db/04_seed.sql.
--
-- RULES FOLLOWED:
--   * Orders are created via sp_place_order and progressed via sp_* functions
--     (never direct INSERT into customer_order).
--   * Covers both branches (KHI1 = 1, KHI2 = 2), multiple dates, and every
--     order_status: PLACED, AT_BUTCHER, AT_CHEF, READY, DISPATCHED, BILLED,
--     COMPLETED, and CANCELLED.
--   * Adds payment and customer_feedback rows for COMPLETED orders.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. SEED CUSTOMERS (reused by sp_place_order via phone upsert)
-- -----------------------------------------------------------------------------
INSERT INTO customer (customer_name, phone)
VALUES
    ('Ayesha Siddiqui', '03001112233'),
    ('Usman Ghani',     '03212223344'),
    ('Hina Farooq',     '03333334455'),
    ('Daniyal Mirza',   '03014445566'),
    ('Sana Tariq',      '03125556677'),
    ('Fahad Kamran',    '03456667788')
ON CONFLICT (phone) DO UPDATE
SET customer_name = EXCLUDED.customer_name;

-- -----------------------------------------------------------------------------
-- 2. CREATE ORDERS VIA sp_place_order & ADVANCE THROUGH WORKFLOW PROCEDURES
-- -----------------------------------------------------------------------------
DO $$
DECLARE
    -- Order IDs
    v_ord_placed_khi1      INT;
    v_ord_placed_khi2      INT;
    v_ord_butcher_khi1     INT;
    v_ord_butcher_khi2     INT;
    v_ord_chef_khi1        INT;
    v_ord_chef_khi2        INT;
    v_ord_ready_khi1       INT;
    v_ord_ready_khi2       INT;
    v_ord_disp_khi1        INT;
    v_ord_disp_khi2        INT;
    v_ord_billed_khi1      INT;
    v_ord_billed_khi2      INT;
    v_ord_comp_khi1_a      INT;
    v_ord_comp_khi1_b      INT;
    v_ord_comp_khi2_a      INT;
    v_ord_cancel_khi1      INT;
    v_ord_cancel_khi2      INT;

    -- Line item helper IDs
    v_line_id              INT;
    v_cust_comp_a          INT;
    v_cust_comp_b          INT;
    v_cust_comp_2a         INT;
BEGIN
    -- -------------------------------------------------------------------------
    -- A. PLACED (Online orders awaiting cashier confirmation)
    -- -------------------------------------------------------------------------
    v_ord_placed_khi1 := sp_place_order(
        1,
        'ONLINE',
        NULL,
        'Ayesha Siddiqui',
        '03001112233',
        NULL,
        'Ring doorbell on arrival',
        '[{"size_id":1,"quantity":1,"notes":"Medium spice","add_ons":[{"add_on_id":1,"quantity":1},{"add_on_id":7,"quantity":2}]},{"size_id":17,"quantity":2}]'::JSONB
    );

    v_ord_placed_khi2 := sp_place_order(
        2,
        'ONLINE',
        NULL,
        'Daniyal Mirza',
        '03014445566',
        NULL,
        'Call before reaching gate',
        '[{"size_id":9,"quantity":2,"add_ons":[{"add_on_id":4,"quantity":2}]}]'::JSONB
    );

    -- -------------------------------------------------------------------------
    -- B. AT_BUTCHER (Confirmed online & dine-in orders with meat lines)
    -- -------------------------------------------------------------------------
    v_ord_butcher_khi1 := sp_place_order(
        1,
        'ONLINE',
        NULL,
        'Usman Ghani',
        '03212223344',
        NULL,
        'Fresh cut preferred',
        '[{"size_id":2,"quantity":1,"add_ons":[{"add_on_id":3,"quantity":1}]}]'::JSONB
    );
    PERFORM sp_confirm_online_order(v_ord_butcher_khi1, 4); -- kamran_cashier

    v_ord_butcher_khi2 := sp_place_order(
        2,
        'DINE_IN',
        10, -- KHI2 Table 1
        NULL,
        NULL,
        18, -- hamza_taker2
        'Family table',
        '[{"size_id":7,"quantity":2,"add_ons":[{"add_on_id":5,"quantity":2}]}]'::JSONB
    );

    -- -------------------------------------------------------------------------
    -- C. AT_CHEF (Butcher work done or non-meat order in cooking stage)
    -- -------------------------------------------------------------------------
    v_ord_chef_khi1 := sp_place_order(
        1,
        'DINE_IN',
        1, -- KHI1 Table 1
        NULL,
        NULL,
        9, -- bilal_taker
        NULL,
        '[{"size_id":3,"quantity":1,"add_ons":[{"add_on_id":7,"quantity":2}]}]'::JSONB
    );
    SELECT order_item_id INTO v_line_id FROM order_item WHERE order_id = v_ord_chef_khi1 LIMIT 1;
    PERFORM sp_advance_line(v_line_id, 'COOKING', 5); -- shafi_chef

    v_ord_chef_khi2 := sp_place_order(
        2,
        'ONLINE',
        NULL,
        'Sana Tariq',
        '03125556677',
        NULL,
        'Extra raita please',
        '[{"size_id":14,"quantity":2,"add_ons":[{"add_on_id":1,"quantity":2}]}]'::JSONB
    );
    PERFORM sp_confirm_online_order(v_ord_chef_khi2, 14); -- asif_cashier2
    SELECT order_item_id INTO v_line_id FROM order_item WHERE order_id = v_ord_chef_khi2 LIMIT 1;
    PERFORM sp_advance_line(v_line_id, 'COOKING', 15); -- kaleem_chef2

    -- -------------------------------------------------------------------------
    -- D. READY (All lines READY, awaiting dispatch handover)
    -- -------------------------------------------------------------------------
    v_ord_ready_khi1 := sp_place_order(
        1,
        'DINE_IN',
        2, -- KHI1 Table 2
        NULL,
        NULL,
        10, -- imran_waiter
        NULL,
        '[{"size_id":21,"quantity":1},{"size_id":23,"quantity":2}]'::JSONB
    );
    FOR v_line_id IN SELECT order_item_id FROM order_item WHERE order_id = v_ord_ready_khi1
    LOOP
        PERFORM sp_advance_line(v_line_id, 'COOKING', 5);
        PERFORM sp_advance_line(v_line_id, 'READY', 5);
    END LOOP;

    v_ord_ready_khi2 := sp_place_order(
        2,
        'DINE_IN',
        11, -- KHI2 Table 2
        NULL,
        NULL,
        19, -- saad_waiter2
        NULL,
        '[{"size_id":18,"quantity":3},{"size_id":24,"quantity":1}]'::JSONB
    );
    FOR v_line_id IN SELECT order_item_id FROM order_item WHERE order_id = v_ord_ready_khi2
    LOOP
        PERFORM sp_advance_line(v_line_id, 'COOKING', 15);
        PERFORM sp_advance_line(v_line_id, 'READY', 15);
    END LOOP;

    -- -------------------------------------------------------------------------
    -- E. DISPATCHED (Handed over by dispatch staff)
    -- -------------------------------------------------------------------------
    v_ord_disp_khi1 := sp_place_order(
        1,
        'ONLINE',
        NULL,
        'Hina Farooq',
        '03333334455',
        NULL,
        'Leave at reception',
        '[{"size_id":13,"quantity":2,"add_ons":[{"add_on_id":2,"quantity":1}]}]'::JSONB
    );
    PERFORM sp_confirm_online_order(v_ord_disp_khi1, 4);
    FOR v_line_id IN SELECT order_item_id FROM order_item WHERE order_id = v_ord_disp_khi1
    LOOP
        IF EXISTS (SELECT 1 FROM order_item WHERE order_item_id = v_line_id AND line_status = 'AT_BUTCHER') THEN
            PERFORM sp_advance_line(v_line_id, 'BUTCHER_DONE', 6);
        END IF;
        PERFORM sp_advance_line(v_line_id, 'COOKING', 5);
        PERFORM sp_advance_line(v_line_id, 'READY', 5);
    END LOOP;
    PERFORM sp_dispatch_order(v_ord_disp_khi1, 7); -- sohail_dispatch

    v_ord_disp_khi2 := sp_place_order(
        2,
        'DINE_IN',
        12, -- KHI2 Table 3
        NULL,
        NULL,
        18,
        NULL,
        '[{"size_id":19,"quantity":1,"add_ons":[{"add_on_id":8,"quantity":1}]}]'::JSONB
    );
    FOR v_line_id IN SELECT order_item_id FROM order_item WHERE order_id = v_ord_disp_khi2
    LOOP
        IF EXISTS (SELECT 1 FROM order_item WHERE order_item_id = v_line_id AND line_status = 'AT_BUTCHER') THEN
            PERFORM sp_advance_line(v_line_id, 'BUTCHER_DONE', 16);
        END IF;
        PERFORM sp_advance_line(v_line_id, 'COOKING', 15);
        PERFORM sp_advance_line(v_line_id, 'READY', 15);
    END LOOP;
    PERFORM sp_dispatch_order(v_ord_disp_khi2, 17); -- waqas_dispatch2

    -- -------------------------------------------------------------------------
    -- F. BILLED (Bill generated, awaiting payment)
    -- -------------------------------------------------------------------------
    v_ord_billed_khi1 := sp_place_order(
        1,
        'DINE_IN',
        3, -- KHI1 Table 3
        NULL,
        NULL,
        9,
        NULL,
        '[{"size_id":5,"quantity":1,"add_ons":[{"add_on_id":1,"quantity":1}]}]'::JSONB
    );
    FOR v_line_id IN SELECT order_item_id FROM order_item WHERE order_id = v_ord_billed_khi1
    LOOP
        IF EXISTS (SELECT 1 FROM order_item WHERE order_item_id = v_line_id AND line_status = 'AT_BUTCHER') THEN
            PERFORM sp_advance_line(v_line_id, 'BUTCHER_DONE', 6);
        END IF;
        PERFORM sp_advance_line(v_line_id, 'COOKING', 5);
        PERFORM sp_advance_line(v_line_id, 'READY', 5);
    END LOOP;
    PERFORM sp_dispatch_order(v_ord_billed_khi1, 7);
    PERFORM sp_generate_bill(v_ord_billed_khi1, 4); -- kamran_cashier

    v_ord_billed_khi2 := sp_place_order(
        2,
        'DINE_IN',
        13, -- KHI2 Table 4
        NULL,
        NULL,
        19,
        NULL,
        '[{"size_id":22,"quantity":2}]'::JSONB
    );
    FOR v_line_id IN SELECT order_item_id FROM order_item WHERE order_id = v_ord_billed_khi2
    LOOP
        IF EXISTS (SELECT 1 FROM order_item WHERE order_item_id = v_line_id AND line_status = 'AT_BUTCHER') THEN
            PERFORM sp_advance_line(v_line_id, 'BUTCHER_DONE', 16);
        END IF;
        PERFORM sp_advance_line(v_line_id, 'COOKING', 15);
        PERFORM sp_advance_line(v_line_id, 'READY', 15);
    END LOOP;
    PERFORM sp_dispatch_order(v_ord_billed_khi2, 17);
    PERFORM sp_generate_bill(v_ord_billed_khi2, 14); -- asif_cashier2

    -- -------------------------------------------------------------------------
    -- G. COMPLETED (Billed + simulated payment recorded)
    -- -------------------------------------------------------------------------
    v_ord_comp_khi1_a := sp_place_order(
        1,
        'ONLINE',
        NULL,
        'Fahad Kamran',
        '03456667788',
        NULL,
        NULL,
        '[{"size_id":16,"quantity":2,"add_ons":[{"add_on_id":1,"quantity":2},{"add_on_id":7,"quantity":2}]}]'::JSONB
    );
    PERFORM sp_confirm_online_order(v_ord_comp_khi1_a, 4);
    FOR v_line_id IN SELECT order_item_id FROM order_item WHERE order_id = v_ord_comp_khi1_a
    LOOP
        IF EXISTS (SELECT 1 FROM order_item WHERE order_item_id = v_line_id AND line_status = 'AT_BUTCHER') THEN
            PERFORM sp_advance_line(v_line_id, 'BUTCHER_DONE', 6);
        END IF;
        PERFORM sp_advance_line(v_line_id, 'COOKING', 5);
        PERFORM sp_advance_line(v_line_id, 'READY', 5);
    END LOOP;
    PERFORM sp_dispatch_order(v_ord_comp_khi1_a, 7);
    PERFORM sp_generate_bill(v_ord_comp_khi1_a, 4);
    PERFORM sp_record_payment(v_ord_comp_khi1_a, 'Online', 4);

    -- Second completed order at KHI1 (dine-in meat item, paid by Card)
    v_ord_comp_khi1_b := sp_place_order(
        1,
        'DINE_IN',
        4, -- KHI1 Table 4
        NULL,
        NULL,
        10,
        NULL,
        '[{"size_id":11,"quantity":1,"add_ons":[{"add_on_id":7,"quantity":2}]}]'::JSONB
    );
    FOR v_line_id IN SELECT order_item_id FROM order_item WHERE order_id = v_ord_comp_khi1_b
    LOOP
        IF EXISTS (SELECT 1 FROM order_item WHERE order_item_id = v_line_id AND line_status = 'AT_BUTCHER') THEN
            PERFORM sp_advance_line(v_line_id, 'BUTCHER_DONE', 6);
        END IF;
        PERFORM sp_advance_line(v_line_id, 'COOKING', 5);
        PERFORM sp_advance_line(v_line_id, 'READY', 5);
    END LOOP;
    PERFORM sp_dispatch_order(v_ord_comp_khi1_b, 7);
    PERFORM sp_generate_bill(v_ord_comp_khi1_b, 4);
    PERFORM sp_record_payment(v_ord_comp_khi1_b, 'Card', 4);

    -- Completed order at KHI2 (dine-in, paid by Cash)
    v_ord_comp_khi2_a := sp_place_order(
        2,
        'DINE_IN',
        14, -- KHI2 Table 5
        NULL,
        NULL,
        18,
        NULL,
        '[{"size_id":15,"quantity":1,"add_ons":[{"add_on_id":2,"quantity":1}]}]'::JSONB
    );
    FOR v_line_id IN SELECT order_item_id FROM order_item WHERE order_id = v_ord_comp_khi2_a
    LOOP
        IF EXISTS (SELECT 1 FROM order_item WHERE order_item_id = v_line_id AND line_status = 'AT_BUTCHER') THEN
            PERFORM sp_advance_line(v_line_id, 'BUTCHER_DONE', 16);
        END IF;
        PERFORM sp_advance_line(v_line_id, 'COOKING', 15);
        PERFORM sp_advance_line(v_line_id, 'READY', 15);
    END LOOP;
    PERFORM sp_dispatch_order(v_ord_comp_khi2_a, 17);
    PERFORM sp_generate_bill(v_ord_comp_khi2_a, 14);
    PERFORM sp_record_payment(v_ord_comp_khi2_a, 'Cash', 14);

    -- -------------------------------------------------------------------------
    -- H. CANCELLED (Approved by active MANAGER / GRO with reason >= 5 chars)
    -- -------------------------------------------------------------------------
    v_ord_cancel_khi1 := sp_place_order(
        1,
        'DINE_IN',
        5, -- KHI1 Table 5 (freed by sp_cancel_order)
        NULL,
        NULL,
        9,
        NULL,
        '[{"size_id":8,"quantity":1}]'::JSONB
    );
    PERFORM sp_cancel_order(v_ord_cancel_khi1, 2, 'Guest changed plans before preparation started'); -- tariq_mgr

    v_ord_cancel_khi2 := sp_place_order(
        2,
        'ONLINE',
        NULL,
        'Ayesha Siddiqui',
        '03001112233',
        NULL,
        NULL,
        '[{"size_id":20,"quantity":1}]'::JSONB
    );
    PERFORM sp_cancel_order(v_ord_cancel_khi2, 13, 'Customer unreachable at delivery address'); -- noman_gro2

    -- -------------------------------------------------------------------------
    -- I. SAMPLE FEEDBACK FOR COMPLETED ORDERS
    -- -------------------------------------------------------------------------
    SELECT customer_id INTO v_cust_comp_a FROM customer_order WHERE order_id = v_ord_comp_khi1_a;
    SELECT customer_id INTO v_cust_comp_b FROM customer_order WHERE order_id = v_ord_comp_khi1_b;
    SELECT customer_id INTO v_cust_comp_2a FROM customer_order WHERE order_id = v_ord_comp_khi2_a;

    IF v_cust_comp_a IS NOT NULL THEN
        INSERT INTO customer_feedback (customer_id, order_id, rating, comments)
        VALUES (v_cust_comp_a, v_ord_comp_khi1_a, 5, 'Authentic dum biryani and warm delivery.')
        ON CONFLICT DO NOTHING;
    END IF;

    IF v_cust_comp_b IS NOT NULL THEN
        INSERT INTO customer_feedback (customer_id, order_id, rating, comments)
        VALUES (v_cust_comp_b, v_ord_comp_khi1_b, 4, 'Tender mutton rosh, fresh naan.')
        ON CONFLICT DO NOTHING;
    END IF;

    IF v_cust_comp_2a IS NOT NULL THEN
        INSERT INTO customer_feedback (customer_id, order_id, rating, comments)
        VALUES (v_cust_comp_2a, v_ord_comp_khi2_a, 5, 'Great family pack portion at Clifton.')
        ON CONFLICT DO NOTHING;
    END IF;
END $$;

COMMIT;

-- -----------------------------------------------------------------------------
-- VERIFICATION QUERIES
-- -----------------------------------------------------------------------------
SELECT order_status, COUNT(*) AS order_count
FROM customer_order
GROUP BY order_status
ORDER BY order_status;

SELECT COUNT(*) AS payment_count FROM payment;
SELECT COUNT(*) AS feedback_count FROM customer_feedback;