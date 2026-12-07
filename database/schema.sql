-- =====================================================================
-- Programmer    : Mr. Ian Aloysius David, G R O U P, Asia Pacific University of Technology & Innovation (APU)
-- Program Name  : schema.sql
-- Description   : Creates the five APGo tables, the seat-availability view, and the indexes and
--                 triggers that stop a seat or a trip being booked twice.
-- First Written : 20/11/2026
-- Last Modified : 07/12/2026
-- =====================================================================

-- =====================================================================
-- Campus Connect Shuttle - Web-Based Bus Ticket Booking System
-- SQLite database schema (Package 7)
--
-- Matches report section 7.0.6.2 Database Table Structure and the ERD
-- (7.0.6.1). Table and attribute names must stay in sync with both.
--
-- SQLite maps the declared types by affinity: CHAR/VARCHAR -> TEXT,
-- NUMERIC -> NUMERIC (stored as INTEGER), DATE/DATETIME -> stored as
-- TEXT in ISO format ('YYYY-MM-DD', 'YYYY-MM-DD HH:MM:SS').
--
-- IMPORTANT: SQLite does not enforce foreign keys unless every
-- connection runs:   PRAGMA foreign_keys = ON;
-- =====================================================================

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------
-- AP_USER_T : students, authorised shuttle staff and administrators
-- usr_type: S = Student, T = Shuttle staff, A = Administrator
-- usr_status: A = Active, I = Inactive
-- ---------------------------------------------------------------------
CREATE TABLE AP_USER_T (
    usr_id            CHAR(5)      NOT NULL PRIMARY KEY
                      CHECK (usr_id GLOB 'U[0-9][0-9][0-9][0-9]'),
    usr_fname         VARCHAR(50)  NOT NULL CHECK (length(trim(usr_fname)) > 0),
    usr_lname         VARCHAR(50)  NOT NULL CHECK (length(trim(usr_lname)) > 0),
    usr_tp_no         CHAR(8)      UNIQUE
                      CHECK (usr_tp_no IS NULL OR usr_tp_no GLOB 'TP[0-9][0-9][0-9][0-9][0-9][0-9]'),
    usr_email_id      VARCHAR(40)  NOT NULL UNIQUE COLLATE NOCASE
                      CHECK (length(usr_email_id) BETWEEN 10 AND 40
                             AND usr_email_id LIKE '_%@_%._%'),
    usr_pwd           VARCHAR(60)  NOT NULL CHECK (length(usr_pwd) = 60),   -- bcrypt hash, never the plain password
    usr_contact_no    VARCHAR(20),
    usr_type          CHAR(1)      NOT NULL CHECK (usr_type IN ('S', 'T', 'A')),
    usr_status        CHAR(1)      NOT NULL DEFAULT 'A' CHECK (usr_status IN ('A', 'I')),
    usr_reset_token   VARCHAR(64),
    usr_reset_expiry  DATETIME,
    -- every student must have a TP number
    CHECK (usr_type <> 'S' OR usr_tp_no IS NOT NULL),
    -- a reset token always comes with an expiry time
    CHECK ((usr_reset_token IS NULL) = (usr_reset_expiry IS NULL))
);

-- ---------------------------------------------------------------------
-- AP_BUS_T : shuttle buses
-- bus_status: A = Active, M = Under maintenance
-- ---------------------------------------------------------------------
CREATE TABLE AP_BUS_T (
    bus_id        CHAR(5)       NOT NULL PRIMARY KEY
                  CHECK (bus_id GLOB 'B[0-9][0-9][0-9][0-9]'),
    bus_plate_no  VARCHAR(10)   NOT NULL UNIQUE COLLATE NOCASE,
    bus_capacity  NUMERIC(3,0)  NOT NULL CHECK (bus_capacity BETWEEN 1 AND 999),
    bus_status    CHAR(1)       NOT NULL DEFAULT 'A' CHECK (bus_status IN ('A', 'M'))
);

-- ---------------------------------------------------------------------
-- AP_ROUTE_T : shuttle routes (one direction per route)
-- ---------------------------------------------------------------------
CREATE TABLE AP_ROUTE_T (
    rte_id           CHAR(5)      NOT NULL PRIMARY KEY
                     CHECK (rte_id GLOB 'R[0-9][0-9][0-9][0-9]'),
    rte_name         VARCHAR(50)  NOT NULL UNIQUE,
    rte_origin       VARCHAR(40)  NOT NULL,
    rte_destination  VARCHAR(40)  NOT NULL,
    CHECK (rte_origin <> rte_destination)
);

-- ---------------------------------------------------------------------
-- AP_TRIP_T : one scheduled departure of a bus on a route
-- trp_status: S = Scheduled, D = Departed, C = Cancelled
-- ---------------------------------------------------------------------
CREATE TABLE AP_TRIP_T (
    trp_id        CHAR(8)     NOT NULL PRIMARY KEY
                  CHECK (trp_id GLOB 'T[0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
    trp_date      DATE        NOT NULL CHECK (date(trp_date) = trp_date),
    trp_dep_time  VARCHAR(5)  NOT NULL
                  CHECK (trp_dep_time GLOB '[0-2][0-9]:[0-5][0-9]' AND trp_dep_time <= '23:59'),
    trp_status    CHAR(1)     NOT NULL DEFAULT 'S' CHECK (trp_status IN ('S', 'D', 'C')),
    rte_id        CHAR(5)     NOT NULL REFERENCES AP_ROUTE_T (rte_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    bus_id        CHAR(5)     NOT NULL REFERENCES AP_BUS_T (bus_id)   ON UPDATE CASCADE ON DELETE RESTRICT,
    -- a bus cannot run two trips at the same date and time (flowchart 8.0: "Is the bus free at that time?")
    UNIQUE (bus_id, trp_date, trp_dep_time)
);

-- ---------------------------------------------------------------------
-- AP_BOOKING_T : a student's seat on a trip
-- bkg_status:  C = Confirmed, X = Cancelled
-- bkg_boarded: Y = Yes, N = No
-- ---------------------------------------------------------------------
CREATE TABLE AP_BOOKING_T (
    bkg_id          CHAR(10)      NOT NULL PRIMARY KEY
                    CHECK (bkg_id GLOB 'K[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
    bkg_ref         VARCHAR(12)   NOT NULL UNIQUE,
    bkg_seat_no     NUMERIC(3,0)  NOT NULL CHECK (bkg_seat_no >= 1),
    bkg_datetime    DATETIME      NOT NULL DEFAULT (datetime('now', 'localtime')),
    bkg_status      CHAR(1)       NOT NULL DEFAULT 'C' CHECK (bkg_status IN ('C', 'X')),
    bkg_qr_code     VARCHAR(64)   NOT NULL UNIQUE,
    bkg_boarded     CHAR(1)       NOT NULL DEFAULT 'N' CHECK (bkg_boarded IN ('Y', 'N')),
    bkg_boarded_at  DATETIME,
    usr_id          CHAR(5)       NOT NULL REFERENCES AP_USER_T (usr_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    trp_id          CHAR(8)       NOT NULL REFERENCES AP_TRIP_T (trp_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    -- only a confirmed booking can be boarded, and boarding always records the time
    CHECK (bkg_boarded = 'N' OR bkg_status = 'C'),
    CHECK ((bkg_boarded = 'Y') = (bkg_boarded_at IS NOT NULL))
);

-- ---------------------------------------------------------------------
-- Real-time seat rules (enforced by the database, so two students who
-- press "Book" at the same moment cannot both get the same seat)
-- ---------------------------------------------------------------------

-- one confirmed booking per seat per trip (cancelled bookings free the seat)
CREATE UNIQUE INDEX ux_booking_seat_taken
    ON AP_BOOKING_T (trp_id, bkg_seat_no) WHERE bkg_status = 'C';

-- one confirmed booking per student per trip
CREATE UNIQUE INDEX ux_booking_one_per_student
    ON AP_BOOKING_T (usr_id, trp_id) WHERE bkg_status = 'C';

-- lookups used by the programs
CREATE INDEX ix_trip_date_route   ON AP_TRIP_T (trp_date, rte_id);
CREATE INDEX ix_booking_user      ON AP_BOOKING_T (usr_id);
CREATE INDEX ix_booking_trip      ON AP_BOOKING_T (trp_id);
CREATE INDEX ix_user_reset_token  ON AP_USER_T (usr_reset_token);

-- ---------------------------------------------------------------------
-- Business rules from the flowcharts that a CHECK cannot express
-- ---------------------------------------------------------------------

-- 5.0 Book a Seat: only students book, only scheduled trips, seat must exist on the bus
CREATE TRIGGER trg_booking_before_insert
BEFORE INSERT ON AP_BOOKING_T
BEGIN
    SELECT RAISE(ABORT, 'Only students can book a seat')
     WHERE (SELECT usr_type FROM AP_USER_T WHERE usr_id = NEW.usr_id) <> 'S';
    SELECT RAISE(ABORT, 'This trip is not open for booking')
     WHERE (SELECT trp_status FROM AP_TRIP_T WHERE trp_id = NEW.trp_id) <> 'S';
    SELECT RAISE(ABORT, 'Seat number is outside the bus capacity')
     WHERE NEW.bkg_seat_no > (SELECT b.bus_capacity
                                FROM AP_TRIP_T t JOIN AP_BUS_T b ON b.bus_id = t.bus_id
                               WHERE t.trp_id = NEW.trp_id);
END;

CREATE TRIGGER trg_booking_seat_update
BEFORE UPDATE OF bkg_seat_no ON AP_BOOKING_T
BEGIN
    SELECT RAISE(ABORT, 'Seat number is outside the bus capacity')
     WHERE NEW.bkg_seat_no > (SELECT b.bus_capacity
                                FROM AP_TRIP_T t JOIN AP_BUS_T b ON b.bus_id = t.bus_id
                               WHERE t.trp_id = NEW.trp_id);
END;

-- 8.0: a bus cannot be given a capacity smaller than a seat that is already booked
CREATE TRIGGER trg_bus_capacity_update
BEFORE UPDATE OF bus_capacity ON AP_BUS_T
BEGIN
    SELECT RAISE(ABORT, 'Capacity is smaller than a seat number already booked on this bus')
     WHERE EXISTS (SELECT 1
                     FROM AP_BOOKING_T k JOIN AP_TRIP_T t ON t.trp_id = k.trp_id
                    WHERE t.bus_id = NEW.bus_id
                      AND t.trp_status = 'S'
                      AND k.bkg_status = 'C'
                      AND k.bkg_seat_no > NEW.bus_capacity);
END;

-- ---------------------------------------------------------------------
-- Helper view (not a table, so it is not part of the ERD):
-- 4.0 View Trips & Seat Availability - "seats remaining = capacity - confirmed bookings"
-- ---------------------------------------------------------------------
CREATE VIEW AP_TRIP_SEATS_V AS
SELECT t.trp_id,
       t.trp_date,
       t.trp_dep_time,
       t.trp_status,
       r.rte_id,
       r.rte_name,
       r.rte_origin,
       r.rte_destination,
       b.bus_id,
       b.bus_plate_no,
       b.bus_capacity,
       COUNT(k.bkg_id)                   AS seats_booked,
       b.bus_capacity - COUNT(k.bkg_id)  AS seats_remaining
  FROM AP_TRIP_T t
  JOIN AP_ROUTE_T r   ON r.rte_id = t.rte_id
  JOIN AP_BUS_T b     ON b.bus_id = t.bus_id
  LEFT JOIN AP_BOOKING_T k ON k.trp_id = t.trp_id AND k.bkg_status = 'C'
 GROUP BY t.trp_id;
