"""Admin notifications: persistence, business rules, REST and realtime delivery.

Visibility model
----------------
Siora notifications are **store-global with per-administrator read state**:

* a business event (new order, low stock, out of stock) creates exactly one row
  that every authorised administrator can see;
* reading is recorded per administrator in ``notification_reads``, so one admin
  marking an alert read does not clear it for the others;
* the environment-backed superadmin (which has no ``users`` row) is tracked by
  its synthetic principal id, so it reads the same list as everyone else.
"""
