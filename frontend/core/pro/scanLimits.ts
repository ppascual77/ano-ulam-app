// Scan my ref: each photo costs money to read, so this is the one limit Pro
// has too. Guests sign in first. Counted and enforced by the
// database (the newest *_ref_scan_limits.sql): change both together. A free
// account gets one scan ever; earned Pro and the free trial get
// TRYOUT_SCANS in all; Pro's month starts over on the 1st. Going back to
// today's scan is free.
export const TRYOUT_SCANS = 5;
export const PRO_DAILY_SCANS = 10;
export const PRO_MONTHLY_SCANS = 30;
