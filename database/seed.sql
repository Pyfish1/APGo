-- =====================================================================
-- Programmer    : Mr. Ian Aloysius David, G R O U P, Asia Pacific University of Technology & Innovation (APU)
-- Program Name  : seed.sql
-- Description   : Test data: users of every type, buses, routes, trips for today and the next
--                 two days, and bookings in every status.
-- First Written : 20/11/2026
-- Last Modified : 21/12/2026
-- =====================================================================

-- =====================================================================
-- Campus Connect Shuttle - test data (Package 7)
-- Run after schema.sql. Trip dates are relative to the day you run it,
-- so there are always trips for today, tomorrow and the day after.
-- Test accounts and their passwords are listed in README.md.
-- All names, TP numbers, plates and phone numbers are made up.
-- =====================================================================

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------
-- AP_USER_T  (passwords are bcrypt hashes, cost 10)
-- ---------------------------------------------------------------------
INSERT INTO AP_USER_T (usr_id, usr_fname, usr_lname, usr_tp_no, usr_email_id, usr_pwd, usr_contact_no, usr_type, usr_status) VALUES
 ('U0001', 'Aisha',   'Rahman',   NULL,       'admin@apu.edu.my',          '$2b$10$yaAQVKRx6Lp9QZXvZ3Bb4.uBhz5gGHlLxy2zsNHNnyVypt4UI/YSq', '03-8996 1000', 'A', 'A'),
 ('U0002', 'Kumar',   'Selvam',   NULL,       'staff1@apu.edu.my',         '$2b$10$WxWziizdip0LE575Z74t/eCBVwDg/DONG36CngPIuNlA9RmaAevTC', '012-345 6701', 'T', 'A'),
 ('U0003', 'Daniel',  'Tan',      NULL,       'staff2@apu.edu.my',         '$2b$10$WxWziizdip0LE575Z74t/eCBVwDg/DONG36CngPIuNlA9RmaAevTC', '012-345 6702', 'T', 'A'),
 ('U0004', 'Mei Ling','Wong',     'TP100001', 'TP100001@mail.apu.edu.my',  '$2b$10$YNUyYqSKme0ZQIxw0GyvBOgXErskVz9ss0DOPMRx9Zzpsol3BJ6jO', '011-2000 0001', 'S', 'A'),
 ('U0005', 'Arjun',   'Nair',     'TP100002', 'TP100002@mail.apu.edu.my',  '$2b$10$YNUyYqSKme0ZQIxw0GyvBOgXErskVz9ss0DOPMRx9Zzpsol3BJ6jO', '011-2000 0002', 'S', 'A'),
 ('U0006', 'Nur',     'Izzati',   'TP100003', 'TP100003@mail.apu.edu.my',  '$2b$10$YNUyYqSKme0ZQIxw0GyvBOgXErskVz9ss0DOPMRx9Zzpsol3BJ6jO', NULL,            'S', 'A'),
 ('U0007', 'Jason',   'Lim',      'TP100004', 'TP100004@mail.apu.edu.my',  '$2b$10$YNUyYqSKme0ZQIxw0GyvBOgXErskVz9ss0DOPMRx9Zzpsol3BJ6jO', NULL,            'S', 'A'),
 ('U0008', 'Farah',   'Hassan',   'TP100005', 'TP100005@mail.apu.edu.my',  '$2b$10$YNUyYqSKme0ZQIxw0GyvBOgXErskVz9ss0DOPMRx9Zzpsol3BJ6jO', NULL,            'S', 'I');  -- inactive account, cannot sign in

-- ---------------------------------------------------------------------
-- AP_BUS_T
-- ---------------------------------------------------------------------
INSERT INTO AP_BUS_T (bus_id, bus_plate_no, bus_capacity, bus_status) VALUES
 ('B0001', 'VKD 4521', 40, 'A'),
 ('B0002', 'VKD 4522', 40, 'A'),
 ('B0003', 'WTA 8810', 30, 'A'),
 ('B0004', 'WTA 8811', 25, 'M');   -- under maintenance, no trips

-- ---------------------------------------------------------------------
-- AP_ROUTE_T
-- ---------------------------------------------------------------------
INSERT INTO AP_ROUTE_T (rte_id, rte_name, rte_origin, rte_destination) VALUES
 ('R0001', 'APU - LRT Bukit Jalil', 'APU Campus',      'LRT Bukit Jalil'),
 ('R0002', 'LRT Bukit Jalil - APU', 'LRT Bukit Jalil', 'APU Campus'),
 ('R0003', 'APU - Fortune Park',    'APU Campus',      'Fortune Park'),
 ('R0004', 'Fortune Park - APU',    'Fortune Park',    'APU Campus');

-- ---------------------------------------------------------------------
-- AP_TRIP_T  (today = departed/past trips, +1 and +2 days = open for booking)
-- ---------------------------------------------------------------------
INSERT INTO AP_TRIP_T (trp_id, trp_date, trp_dep_time, trp_status, rte_id, bus_id) VALUES
 ('T0000001', date('now', 'localtime'),            '07:30', 'D', 'R0002', 'B0001'),
 ('T0000002', date('now', 'localtime'),            '08:00', 'D', 'R0004', 'B0003'),
 ('T0000003', date('now', 'localtime', '+1 day'),  '07:30', 'S', 'R0002', 'B0001'),
 ('T0000004', date('now', 'localtime', '+1 day'),  '08:00', 'S', 'R0002', 'B0002'),
 ('T0000005', date('now', 'localtime', '+1 day'),  '08:00', 'S', 'R0004', 'B0003'),
 ('T0000006', date('now', 'localtime', '+1 day'),  '17:30', 'S', 'R0001', 'B0001'),
 ('T0000007', date('now', 'localtime', '+1 day'),  '18:00', 'S', 'R0003', 'B0003'),
 ('T0000008', date('now', 'localtime', '+1 day'),  '19:00', 'C', 'R0001', 'B0002'),  -- cancelled trip
 ('T0000009', date('now', 'localtime', '+2 days'), '07:30', 'S', 'R0002', 'B0001'),
 ('T0000010', date('now', 'localtime', '+2 days'), '17:30', 'S', 'R0001', 'B0001'),
 -- today, still to leave (two hours from now, or 23:59 late in the evening), so shuttle staff can check tickets
 ('T0000011', date('now', 'localtime'),
              CASE WHEN CAST(strftime('%H', 'now', 'localtime') AS INTEGER) < 22
                   THEN printf('%02d:00', CAST(strftime('%H', 'now', 'localtime') AS INTEGER) + 2)
                   ELSE '23:59' END,                   'S', 'R0001', 'B0002');

-- ---------------------------------------------------------------------
-- AP_BOOKING_T
-- ---------------------------------------------------------------------
-- Bookings on today's departed trips are inserted while those trips are
-- still 'S' (the booking trigger only allows scheduled trips), then the
-- trips are marked departed below.
UPDATE AP_TRIP_T SET trp_status = 'S' WHERE trp_id IN ('T0000001', 'T0000002');

INSERT INTO AP_BOOKING_T (bkg_id, bkg_ref, bkg_seat_no, bkg_datetime, bkg_status, bkg_qr_code, bkg_boarded, bkg_boarded_at, usr_id, trp_id) VALUES
 -- today, already boarded
 ('K000000001', 'BKG-000001', 1,  datetime('now', 'localtime', '-1 day'), 'C', '67b5d9383e24c2a3ca0fdbcc95e3ead06502b0cf7a627b0b0ea08acd0ab4fbc3', 'Y', date('now', 'localtime') || ' 07:26:10', 'U0004', 'T0000001'),
 ('K000000002', 'BKG-000002', 2,  datetime('now', 'localtime', '-1 day'), 'C', '9067950eeba57dedbf08f8b7aa6a320a1906beb20fe85d321154694257311600', 'Y', date('now', 'localtime') || ' 07:27:45', 'U0005', 'T0000001'),
 -- today, booked but did not board
 ('K000000003', 'BKG-000003', 5,  datetime('now', 'localtime', '-1 day'), 'C', 'ca4107abd3a29b20fe83c85832d5b25ce80391108408b97d94c14f7bb1669908', 'N', NULL, 'U0006', 'T0000002'),
 -- tomorrow, open bookings
 ('K000000004', 'BKG-000004', 1,  datetime('now', 'localtime'),           'C', 'd324112082c772d795e64809a253e6340e2568716c5daf47bc5acc269a41e9fa', 'N', NULL, 'U0004', 'T0000003'),
 ('K000000005', 'BKG-000005', 2,  datetime('now', 'localtime'),           'C', 'c16dc534e32c23d5911f8502e336bd2f254c3c9bca113bd4b1a96ec4b6a24bb8', 'N', NULL, 'U0005', 'T0000003'),
 -- seat 3 was cancelled by one student and then booked by another (cancelled bookings free the seat)
 ('K000000006', 'BKG-000006', 3,  datetime('now', 'localtime', '-2 hours'), 'X', 'a17af9a6dc4b125a1c493428551aa1b1759019b832ebefa87d1765375ecbcb6c', 'N', NULL, 'U0006', 'T0000003'),
 ('K000000007', 'BKG-000007', 3,  datetime('now', 'localtime'),           'C', '60d98ba61587ea9c18906ba2c40c823552b4b92cf10d3e755d1df2ad64fb3181', 'N', NULL, 'U0007', 'T0000003'),
 ('K000000008', 'BKG-000008', 10, datetime('now', 'localtime'),           'C', '20567b2e5344e6dd09136d6c9610341010299b55ee21b03bc283b780016182d6', 'N', NULL, 'U0006', 'T0000006'),
 -- today's trip still to leave: two tickets to check at the bus door, and one cancelled booking
 ('K000000009', 'BKG-000009', 9,  datetime('now', 'localtime', '-1 day'), 'X', 'd70ecc42ca2a1b116fd9f0f24038c96691b773fd89c4c230d5eff722751a30c5', 'N', NULL, 'U0007', 'T0000011'),
 ('K000000010', 'BKG-000010', 4,  datetime('now', 'localtime', '-1 day'), 'C', '62205781fabefa220c617c93c6af48eabbf33ce075da96695147615402b61e17', 'N', NULL, 'U0007', 'T0000011'),
 ('K000000011', 'BKG-000011', 7,  datetime('now', 'localtime', '-1 day'), 'C', '14e96c3f37f472203f76f585590542304f99632a887b45e936deeb9e0d94064b', 'N', NULL, 'U0005', 'T0000011');

UPDATE AP_TRIP_T SET trp_status = 'D' WHERE trp_id IN ('T0000001', 'T0000002');
