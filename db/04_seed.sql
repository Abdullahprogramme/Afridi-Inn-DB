-- =============================================================================
-- AFRIDI INN - RESTAURANT MANAGEMENT AND ONLINE ORDER TRACKING SYSTEM
-- File    : db/04_seed.sql
-- Owner   : Person 3 (Backend B)
-- Step    : 5 (part A) - Reference Seed Data
-- Engine  : PostgreSQL 14+ (written for pgAdmin 4 Query Tool)
--
-- NOTES:
--   * All demo staff accounts share the password:  Afridi@2026
--   * Password hash generated with bcryptjs (cost 10):
--       $2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe
--   * Safe to run on a clean database after 01_tables.sql, 02_triggers_functions.sql,
--     and 03_procedures_views.sql.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. BRANCHES (2 branches: KHI1 = IBA Branch, KHI2 = Clifton Branch)
-- -----------------------------------------------------------------------------
INSERT INTO branch (branch_id, branch_code, branch_name, phone, address, is_active)
OVERRIDING SYSTEM VALUE VALUES
    (1, 'KHI1', 'Afridi Inn - IBA Branch',     '021-38104700', 'University Road, Gulshan-e-Iqbal, Karachi', TRUE),
    (2, 'KHI2', 'Afridi Inn - Clifton Branch', '021-35876543', 'Block 4, Clifton, Karachi',                 TRUE);

-- -----------------------------------------------------------------------------
-- 2. EMPLOYEES (Owner has branch_id = NULL; every role seeded at both branches)
--    Shared demo password: Afridi@2026
-- -----------------------------------------------------------------------------
INSERT INTO employee (employee_id, branch_id, full_name, nic, role, staff_level, username, password_hash, is_active)
OVERRIDING SYSTEM VALUE VALUES
    -- Head Office / Owner
    (1,  NULL, 'Junaid Afridi',     '4210112345671', 'OWNER',       'Senior', 'junaid_owner',    '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),

    -- Branch 1: KHI1 (IBA Branch)
    (2,  1,    'Tariq Mehmood',     '4210176543212', 'MANAGER',     'Senior', 'tariq_mgr',       '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (3,  1,    'Zeeshan Khan',      '4210134567893', 'GRO',         'Junior', 'zeeshan_gro',     '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (4,  1,    'Kamran Ali',        '4210198765434', 'CASHIER',     'Junior', 'kamran_cashier',  '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (5,  1,    'Ustad Shafi',       '4210145678905', 'CHEF',        'Senior', 'shafi_chef',      '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (6,  1,    'Bashir Ahmed',      '4210156789016', 'BUTCHER',     'Senior', 'bashir_butcher',  '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (7,  1,    'Sohail Nawaz',      '4210167890127', 'DISPATCH',    'Junior', 'sohail_dispatch', '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (8,  1,    'Faisal Qureshi',    '4210122334458', 'FB_MANAGER',  'Senior', 'faisal_fb',       '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (9,  1,    'Bilal Raza',        '4210133445569', 'ORDER_TAKER', 'Junior', 'bilal_taker',     '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (10, 1,    'Imran Siddiqui',    '4210144556670', 'WAITER',      'Junior', 'imran_waiter',    '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),

    -- Branch 2: KHI2 (Clifton Branch)
    (11, 2,    'Salman Afridi',     '4220111223341', 'MANAGER',     'Senior', 'salman_mgr2',     '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (12, 2,    'Farhan Malik',      '4220122334452', 'FB_MANAGER',  'Senior', 'farhan_fb2',      '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (13, 2,    'Noman Shah',        '4220133445563', 'GRO',         'Junior', 'noman_gro2',      '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (14, 2,    'Asif Javed',        '4220144556674', 'CASHIER',     'Junior', 'asif_cashier2',   '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (15, 2,    'Ustad Kaleem',      '4220155667785', 'CHEF',        'Senior', 'kaleem_chef2',    '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (16, 2,    'Rashid Gul',        '4220166778896', 'BUTCHER',     'Senior', 'rashid_butcher2', '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (17, 2,    'Waqas Butt',        '4220177889907', 'DISPATCH',    'Junior', 'waqas_dispatch2', '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (18, 2,    'Hamza Yousuf',      '4220188990018', 'ORDER_TAKER', 'Junior', 'hamza_taker2',    '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (19, 2,    'Saad Habib',        '4220199001129', 'WAITER',      'Junior', 'saad_waiter2',    '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    -- Inactive employee for login testing
    (20, 1,    'Former Staff',      '4210199988877', 'WAITER',      'Junior', 'inactive_user',   '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', FALSE);

-- -----------------------------------------------------------------------------
-- 3. MENU CATEGORIES
-- -----------------------------------------------------------------------------
INSERT INTO menu_category (category_id, category_name, description, is_active)
OVERRIDING SYSTEM VALUE VALUES
    (1, 'Karahi & Handi',  'Traditional wok-cooked mutton, beef, and chicken curries', TRUE),
    (2, 'BBQ & Grills',    'Charcoal-grilled kebabs, tikka, and boti platters',         TRUE),
    (3, 'Afghani',         'Authentic Peshawar & Kabul specialties',                    TRUE),
    (4, 'Rice & Biryani',  'Aromatic basmati rice dishes and pulao',                    TRUE),
    (5, 'Naan & Roti',     'Fresh clay-oven tandoori breads',                           TRUE),
    (6, 'Continental',     'Steaks, grilled chicken, and pasta',                        TRUE),
    (7, 'Chinese',         'Wok-tossed fried rice, chow mein, and Manchurian',          TRUE),
    (8, 'Beverages',       'Lassi, fresh juices, soft drinks, and Kashmiri chai',       TRUE);

-- -----------------------------------------------------------------------------
-- 4. MENU ITEMS (requires_butcher = TRUE for fresh meat items)
-- -----------------------------------------------------------------------------
INSERT INTO menu_item (menu_item_id, category_id, item_name, description, requires_butcher, is_available)
OVERRIDING SYSTEM VALUE VALUES
    -- Karahi & Handi
    (1,  1, 'Shinwari Mutton Karahi', 'Cooked in fresh animal fat, green chillies, and tomatoes.', TRUE,  TRUE),
    (2,  1, 'Chicken White Handi',    'Boneless chicken cubes cooked in creamy white gravy.',      FALSE, TRUE),
    (3,  1, 'Beef Makhni Karahi',     'Tender beef simmered in rich butter and tomato masala.',    TRUE,  TRUE),

    -- BBQ & Grills
    (4,  2, 'Mutton Seekh Kabab',     'Spiced minced lamb skewers grilled over slow charcoal.',    TRUE,  TRUE),
    (5,  2, 'Chicken Malai Boti',     'Tender marinated chicken skewers in cream and mild herbs.', FALSE, TRUE),
    (6,  2, 'Beef Bihari Boti',       'Smoky marinated beef strips cooked over glowing coals.',    TRUE,  TRUE),

    -- Afghani
    (7,  3, 'Afghani Mutton Rosh',    'Slow-cooked mutton shank with whole spices and potatoes.',  TRUE,  TRUE),
    (8,  3, 'Kabuli Pulao',           'Fragrant basmati rice topped with caramelized carrots and raisins.', TRUE, TRUE),

    -- Rice & Biryani
    (9,  4, 'Chicken Sindhi Biryani', 'Layered basmati rice with spiced chicken and potatoes.',    FALSE, TRUE),
    (10, 4, 'Mutton Dum Biryani',     'Slow-steamed mutton biryani with saffron aroma.',           TRUE,  TRUE),

    -- Naan & Roti
    (11, 5, 'Roghni Naan',            'Traditional tandoori bread brushed with butter and sesame.', FALSE, TRUE),
    (12, 5, 'Garlic Naan',            'Crispy clay-oven naan topped with roasted garlic.',          FALSE, TRUE),

    -- Continental
    (13, 6, 'Tarragon Chicken Steak', 'Char-grilled chicken breast with creamy tarragon sauce.',   FALSE, TRUE),
    (14, 6, 'Pepper Beef Steak',      'Juicy beef tenderloin with cracked black peppercorn sauce.', TRUE, TRUE),

    -- Chinese
    (15, 7, 'Chicken Manchurian',     'Crispy chicken in tangy garlic-tomato glaze with egg fried rice.', FALSE, TRUE),
    (16, 7, 'Chicken Chow Mein',      'Stir-fried noodles with chicken and crunchy vegetables.',   FALSE, TRUE),

    -- Beverages
    (17, 8, 'Mint Margarita',         'Refreshing crushed ice lime and fresh mint cooler.',        FALSE, TRUE),
    (18, 8, 'Peshawari Kahwa',        'Traditional green tea infused with cardamom and lemon.',    FALSE, TRUE);

-- -----------------------------------------------------------------------------
-- 5. MENU ITEM SIZES (prices in PKR)
-- -----------------------------------------------------------------------------
INSERT INTO menu_item_size (size_id, menu_item_id, size_label, price)
OVERRIDING SYSTEM VALUE VALUES
    (1,  1,  'Half (0.5 kg)',   1800.00),
    (2,  1,  'Full (1 kg)',     3400.00),
    (3,  2,  'Half',            1250.00),
    (4,  2,  'Full',            2300.00),
    (5,  3,  'Half (0.5 kg)',   1500.00),
    (6,  3,  'Full (1 kg)',     2800.00),
    (7,  4,  '4 Pieces',        1100.00),
    (8,  4,  '8 Pieces',        2100.00),
    (9,  5,  '1 Plate (8 Pcs)',  850.00),
    (10, 6,  '1 Plate',         1150.00),
    (11, 7,  'Single Bowl',     1650.00),
    (12, 7,  'Family Pot',      3100.00),
    (13, 8,  'Regular',         1350.00),
    (14, 9,  'Single Plate',     550.00),
    (15, 9,  'Family Pack',     1900.00),
    (16, 10, 'Single Plate',     850.00),
    (17, 11, 'Regular',          120.00),
    (18, 12, 'Regular',          150.00),
    (19, 13, 'Regular',         1450.00),
    (20, 14, 'Regular',         2200.00),
    (21, 15, 'Regular',          950.00),
    (22, 16, 'Regular',          850.00),
    (23, 17, 'Glass',            280.00),
    (24, 18, 'Pot (2 Cups)',     250.00);

-- -----------------------------------------------------------------------------
-- 6. ADD-ONS
-- -----------------------------------------------------------------------------
INSERT INTO add_on (add_on_id, add_on_name, price, is_available)
OVERRIDING SYSTEM VALUE VALUES
    (1, 'Zeera Raita',     100.00, TRUE),
    (2, 'Fresh Salad',     100.00, TRUE),
    (3, 'Extra Desi Ghee', 200.00, TRUE),
    (4, 'Garlic Mayo Dip',  80.00, TRUE),
    (5, 'Green Chutney',    50.00, TRUE),
    (6, 'Afghani Sauce',   120.00, TRUE),
    (7, 'Extra Naan',       60.00, TRUE),
    (8, 'Cold Drink Can',  100.00, TRUE);

-- -----------------------------------------------------------------------------
-- 7. RESTAURANT TABLES (NEVER multiples of 10!)
-- -----------------------------------------------------------------------------
INSERT INTO restaurant_table (table_id, branch_id, table_no, capacity, status)
OVERRIDING SYSTEM VALUE VALUES
    -- Branch 1: KHI1
    (1,  1, 1,  4,  'Available'),
    (2,  1, 2,  4,  'Available'),
    (3,  1, 3,  6,  'Available'),
    (4,  1, 4,  2,  'Available'),
    (5,  1, 5,  8,  'Available'),
    (6,  1, 6,  4,  'Available'),
    (7,  1, 11, 4,  'Available'),
    (8,  1, 12, 6,  'Available'),
    (9,  1, 15, 10, 'Available'),

    -- Branch 2: KHI2
    (10, 2, 1,  4,  'Available'),
    (11, 2, 2,  4,  'Available'),
    (12, 2, 3,  6,  'Available'),
    (13, 2, 4,  2,  'Available'),
    (14, 2, 5,  8,  'Available'),
    (15, 2, 11, 4,  'Available'),
    (16, 2, 12, 6,  'Available'),
    (17, 2, 14, 8,  'Available');

-- -----------------------------------------------------------------------------
-- Sync IDENTITY sequences so future inserts do not collide
-- -----------------------------------------------------------------------------
SELECT setval(pg_get_serial_sequence('branch', 'branch_id'),              (SELECT MAX(branch_id) FROM branch));
SELECT setval(pg_get_serial_sequence('employee', 'employee_id'),          (SELECT MAX(employee_id) FROM employee));
SELECT setval(pg_get_serial_sequence('menu_category', 'category_id'),     (SELECT MAX(category_id) FROM menu_category));
SELECT setval(pg_get_serial_sequence('menu_item', 'menu_item_id'),        (SELECT MAX(menu_item_id) FROM menu_item));
SELECT setval(pg_get_serial_sequence('menu_item_size', 'size_id'),        (SELECT MAX(size_id) FROM menu_item_size));
SELECT setval(pg_get_serial_sequence('add_on', 'add_on_id'),              (SELECT MAX(add_on_id) FROM add_on));
SELECT setval(pg_get_serial_sequence('restaurant_table', 'table_id'),     (SELECT MAX(table_id) FROM restaurant_table));

COMMIT;

-- -----------------------------------------------------------------------------
-- VERIFICATION QUERIES
-- -----------------------------------------------------------------------------
SELECT 'branches' AS entity, COUNT(*) AS count FROM branch
UNION ALL SELECT 'employees',       COUNT(*) FROM employee
UNION ALL SELECT 'categories',      COUNT(*) FROM menu_category
UNION ALL SELECT 'menu_items',      COUNT(*) FROM menu_item
UNION ALL SELECT 'item_sizes',      COUNT(*) FROM menu_item_size
UNION ALL SELECT 'add_ons',         COUNT(*) FROM add_on
UNION ALL SELECT 'tables',          COUNT(*) FROM restaurant_table;
