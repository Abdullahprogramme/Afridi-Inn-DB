-- Development-only staff logins. Safe to run again after db/04_seed.sql.
-- Shared test password: Afridi@2026
-- Its bcrypt hash was generated with bcryptjs at cost 10.

BEGIN;

INSERT INTO employee (
    branch_id, full_name, nic, role, staff_level, username, password_hash, is_active
)
VALUES
    (NULL, 'Junaid Afridi',    '4210112345671', 'OWNER',       'Senior', 'junaid_owner',    '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (1,    'Tariq Mehmood',    '4210176543212', 'MANAGER',     'Senior', 'tariq_mgr',       '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (1,    'Faisal Qureshi',   '4210122334458', 'FB_MANAGER',  'Senior', 'faisal_fb',       '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (1,    'Zeeshan Khan',     '4210134567893', 'GRO',         'Junior', 'zeeshan_gro',     '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (1,    'Kamran Ali',       '4210198765434', 'CASHIER',     'Junior', 'kamran_cashier',  '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (1,    'Bilal Raza',       '4210133445569', 'ORDER_TAKER', 'Junior', 'bilal_taker',     '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (1,    'Imran Siddiqui',   '4210144556670', 'WAITER',      'Junior', 'imran_waiter',    '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (1,    'Bashir Ahmed',     '4210156789016', 'BUTCHER',     'Senior', 'bashir_butcher',  '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (1,    'Ustad Shafi',      '4210145678905', 'CHEF',        'Senior', 'shafi_chef',      '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE),
    (1,    'Sohail Nawaz',     '4210167890127', 'DISPATCH',    'Junior', 'sohail_dispatch', '$2b$10$najCPO.Idci4qkXHMyqs5e965JSTJE9EUYVboeD7OKL57lhB7CsGe', TRUE)
ON CONFLICT (username) DO UPDATE SET
    branch_id = EXCLUDED.branch_id,
    full_name = EXCLUDED.full_name,
    nic = EXCLUDED.nic,
    role = EXCLUDED.role,
    staff_level = EXCLUDED.staff_level,
    password_hash = EXCLUDED.password_hash,
    is_active = TRUE;

COMMIT;
