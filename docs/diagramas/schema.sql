CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);

CREATE TABLE products (id TEXT PRIMARY KEY, establishment_id TEXT NOT NULL REFERENCES establishments(id) ON DELETE CASCADE, name TEXT NOT NULL, description TEXT NOT NULL, price_cents INTEGER NOT NULL CHECK(price_cents >= 0), category TEXT NOT NULL, available INTEGER NOT NULL DEFAULT 1, archived INTEGER NOT NULL DEFAULT 0, artwork TEXT NOT NULL DEFAULT 'regional', add_ons_json TEXT NOT NULL DEFAULT '[]');

CREATE TABLE order_items (id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE, product_id TEXT NOT NULL REFERENCES products(id), product_name TEXT NOT NULL, unit_price_cents INTEGER NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0), add_ons_json TEXT NOT NULL DEFAULT '[]', note TEXT NOT NULL DEFAULT '');

CREATE INDEX idx_products_establishment ON products(establishment_id, available);

CREATE TABLE "establishments" (
      id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL,
      category_label TEXT NOT NULL, rating REAL NOT NULL DEFAULT 5, review_count INTEGER NOT NULL DEFAULT 0,
      delivery_fee_cents INTEGER NOT NULL, min_order_cents INTEGER NOT NULL, delivery_min INTEGER NOT NULL,
      delivery_max INTEGER NOT NULL, distance TEXT NOT NULL DEFAULT 'Local', is_open INTEGER NOT NULL DEFAULT 1,
      artwork TEXT NOT NULL DEFAULT 'regional', owner_user_id TEXT REFERENCES users(id)
    );

CREATE TABLE "orders" (
      id TEXT PRIMARY KEY NOT NULL, display_id TEXT NOT NULL UNIQUE,
      customer_id TEXT NOT NULL REFERENCES users(id), establishment_id TEXT NOT NULL REFERENCES establishments(id),
      address_json TEXT NOT NULL, payment_agreement TEXT NOT NULL CHECK(payment_agreement IN ('at_delivery','agree_with_establishment')),
      delivery_fee_cents INTEGER NOT NULL, subtotal_cents INTEGER NOT NULL, total_cents INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('received','preparing','out_for_delivery','delivered','cancelled','refused')),
      cancellation_request_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );

CREATE INDEX idx_orders_customer ON orders(customer_id, created_at);

CREATE INDEX idx_orders_establishment ON orders(establishment_id, created_at);

CREATE INDEX idx_items_order ON order_items(order_id);

CREATE INDEX idx_items_product ON order_items(product_id);

CREATE TABLE migration_warnings(order_id TEXT PRIMARY KEY REFERENCES orders(id), reason TEXT NOT NULL);

CREATE TABLE sessions (
      id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id),
      token_hash TEXT NOT NULL UNIQUE CHECK(length(token_hash)=64),
      created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL CHECK(expires_at>created_at),
      revoked_at INTEGER
    );

CREATE INDEX idx_sessions_user ON sessions(user_id, revoked_at);

CREATE INDEX idx_sessions_expiry ON sessions(expires_at);

CREATE TRIGGER revoke_store_access AFTER UPDATE OF owner_user_id ON establishments
    WHEN OLD.owner_user_id IS NOT NEW.owner_user_id
    BEGIN
      UPDATE sessions SET revoked_at=unixepoch()*1000 WHERE user_id=OLD.owner_user_id AND revoked_at IS NULL;
    END;

CREATE TABLE customer_addresses(
    id TEXT PRIMARY KEY NOT NULL, customer_id TEXT NOT NULL REFERENCES users(id),
    details TEXT NOT NULL CHECK(json_valid(details))
  );

CREATE INDEX idx_addresses_customer ON customer_addresses(customer_id);

CREATE TABLE "users"(
    id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    phone TEXT NOT NULL DEFAULT '', salt TEXT NOT NULL, password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('customer','merchant','platform_admin','applicant')),
    establishment_id TEXT REFERENCES establishments(id), created_at TEXT NOT NULL,
    principal INTEGER NOT NULL DEFAULT 0 CHECK(principal=0 OR (principal=1 AND role='platform_admin'))
  );

CREATE TRIGGER revoke_user_access AFTER UPDATE OF role, establishment_id, password_hash ON users
    WHEN OLD.role IS NOT NEW.role OR OLD.establishment_id IS NOT NEW.establishment_id OR OLD.password_hash IS NOT NEW.password_hash
    BEGIN
      UPDATE sessions SET revoked_at=unixepoch()*1000 WHERE user_id=OLD.id AND revoked_at IS NULL;
    END;

CREATE UNIQUE INDEX one_principal ON users(principal) WHERE principal=1;

CREATE TRIGGER revoke_principal AFTER UPDATE OF principal ON users
    BEGIN UPDATE sessions SET revoked_at=unixepoch()*1000 WHERE user_id=OLD.id AND revoked_at IS NULL; END;

CREATE TABLE applications(
    applicant TEXT PRIMARY KEY NOT NULL REFERENCES users(id), store TEXT NOT NULL,
    document TEXT NOT NULL UNIQUE, address TEXT NOT NULL CHECK(json_valid(address)),
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
    revision INTEGER NOT NULL DEFAULT 1, submitted TEXT NOT NULL
  );

CREATE TABLE decisions(
    id INTEGER PRIMARY KEY, applicant TEXT NOT NULL REFERENCES applications(applicant),
    reviewer TEXT NOT NULL REFERENCES users(id), decided TEXT NOT NULL,
    revision INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('approved','rejected')),
    reason TEXT, CHECK(status='approved' OR (reason IS NOT NULL AND length(trim(reason))>0)),
    UNIQUE(applicant, revision)
  );

CREATE TABLE notifications(
    decision INTEGER PRIMARY KEY REFERENCES decisions(id), recipient TEXT NOT NULL REFERENCES users(id),
    type TEXT NOT NULL, content TEXT NOT NULL, created TEXT NOT NULL, read_at TEXT
  );

CREATE INDEX inbox ON notifications(recipient,decision);

CREATE TABLE mail_attempts(
    id INTEGER PRIMARY KEY, decision INTEGER UNIQUE REFERENCES decisions(id), kind TEXT NOT NULL,
    started TEXT NOT NULL, finished TEXT, result TEXT NOT NULL DEFAULT 'pending'
      CHECK(result IN ('pending','disabled','failed','captured','accepted'))
  );

CREATE TABLE password_resets(
    account TEXT PRIMARY KEY NOT NULL REFERENCES users(id),
    token_hash TEXT NOT NULL UNIQUE CHECK(length(token_hash)=64), expires INTEGER NOT NULL
  );

CREATE INDEX reset_expiry ON password_resets(expires);

CREATE TRIGGER invalidate_reset AFTER UPDATE OF email,password_hash,role ON users
    WHEN OLD.email IS NOT NEW.email OR OLD.password_hash IS NOT NEW.password_hash OR OLD.role IS NOT NEW.role
    BEGIN DELETE FROM password_resets WHERE account=OLD.id; END;

CREATE TABLE "order_events" (
      id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL, occurred_at TEXT NOT NULL, responsible TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
      previous_status TEXT, actor_id TEXT REFERENCES users(id),
      event_type TEXT NOT NULL DEFAULT 'legacy' CHECK(event_type IN (
        'legacy','created','status_changed','cancellation_requested','cancelled','refused',
        'cancellation_accepted','cancellation_rejected','cancellation_closed'))
    );

CREATE INDEX idx_events_order_time ON order_events(order_id, occurred_at);
