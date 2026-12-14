// Exclusivamente tabelas e colunas conhecidas da versão 1.
function rebuild(db, table, ddl, columns) {
  const actual = db.prepare('SELECT name FROM pragma_table_info(?) ORDER BY cid').all(table);
  if (actual.map(c => c.name).join(',') !== columns) throw Error('Colunas inesperadas em ' + table);
  const extras = db.prepare("SELECT sql FROM sqlite_schema WHERE tbl_name=? AND type IN ('index','trigger') AND sql IS NOT NULL").all(table);
  db.exec(ddl);
  db.exec(`INSERT INTO next_${table} (${columns}) SELECT ${columns} FROM ${table};
    DROP TABLE ${table};
    ALTER TABLE next_${table} RENAME TO ${table};`);
  for (const item of extras) db.exec(item.sql);
}

export function auditOrders(db) {
  rebuild(db, 'establishments', `
    CREATE TABLE next_establishments (
      id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL,
      category_label TEXT NOT NULL, rating REAL NOT NULL DEFAULT 5, review_count INTEGER NOT NULL DEFAULT 0,
      delivery_fee_cents INTEGER NOT NULL, min_order_cents INTEGER NOT NULL, delivery_min INTEGER NOT NULL,
      delivery_max INTEGER NOT NULL, distance TEXT NOT NULL DEFAULT 'Local', is_open INTEGER NOT NULL DEFAULT 1,
      artwork TEXT NOT NULL DEFAULT 'regional', owner_user_id TEXT REFERENCES users(id)
    )`, 'id,name,description,category,category_label,rating,review_count,delivery_fee_cents,min_order_cents,delivery_min,delivery_max,distance,is_open,artwork,owner_user_id');
  rebuild(db, 'orders', `
    CREATE TABLE next_orders (
      id TEXT PRIMARY KEY NOT NULL, display_id TEXT NOT NULL UNIQUE,
      customer_id TEXT NOT NULL REFERENCES users(id), establishment_id TEXT NOT NULL REFERENCES establishments(id),
      address_json TEXT NOT NULL, payment_agreement TEXT NOT NULL CHECK(payment_agreement IN ('at_delivery','agree_with_establishment')),
      delivery_fee_cents INTEGER NOT NULL, subtotal_cents INTEGER NOT NULL, total_cents INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('received','preparing','out_for_delivery','delivered','cancelled','refused')),
      cancellation_request_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`, 'id,display_id,customer_id,establishment_id,address_json,payment_agreement,delivery_fee_cents,subtotal_cents,total_cents,status,cancellation_request_at,created_at,updated_at');

  db.exec(`
    CREATE INDEX idx_items_order ON order_items(order_id);
    CREATE INDEX idx_events_order_time ON order_events(order_id, occurred_at);
    CREATE INDEX idx_items_product ON order_items(product_id);
    ALTER TABLE order_events ADD COLUMN previous_status TEXT;
    ALTER TABLE order_events ADD COLUMN actor_id TEXT REFERENCES users(id);
    ALTER TABLE order_events ADD COLUMN event_type TEXT NOT NULL DEFAULT 'legacy'
      CHECK(event_type IN ('legacy','created','status_changed','cancellation_requested','cancelled','refused'));
    CREATE TABLE migration_warnings(order_id TEXT PRIMARY KEY REFERENCES orders(id), reason TEXT NOT NULL);
    UPDATE orders SET status='refused'
      WHERE status='cancelled'
        AND (SELECT count(*) FROM order_events WHERE order_id=orders.id AND status='refused')=1
        AND EXISTS (SELECT 1 FROM order_events WHERE order_id=orders.id AND status='refused' AND occurred_at=orders.updated_at)
        AND NOT EXISTS (SELECT 1 FROM order_events WHERE order_id=orders.id AND status<>'refused'
          AND (status<>'received' OR occurred_at>orders.updated_at));
    INSERT INTO migration_warnings
      SELECT id, 'ambiguous_terminal_event' FROM orders WHERE status='cancelled' AND
        (EXISTS (SELECT 1 FROM order_events WHERE order_id=orders.id AND status='refused')
        OR NOT EXISTS (SELECT 1 FROM order_events WHERE order_id=orders.id AND status='cancelled' AND occurred_at=orders.updated_at));
    UPDATE order_events SET event_type='refused', previous_status=CASE WHEN EXISTS
      (SELECT 1 FROM order_events initial WHERE initial.order_id=order_events.order_id AND initial.status='received') THEN 'received' END
      WHERE status='refused' AND order_id IN (SELECT id FROM orders WHERE status='refused');
    UPDATE order_events SET event_type='created'
      WHERE status='received' AND EXISTS (SELECT 1 FROM orders WHERE id=order_events.order_id AND created_at=order_events.occurred_at);
  `);
  // Para eventos legados não inferir identidade a partir do nome exibido.
  const warnings = db.prepare('SELECT count(*) n FROM migration_warnings').get().n;
  if (warnings) console.warn('Históricos ambíguos preservados:', warnings);
}

export function sessions(db) {
  db.exec(`
    CREATE TABLE sessions (
      id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id),
      token_hash TEXT NOT NULL UNIQUE CHECK(length(token_hash)=64),
      created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL CHECK(expires_at>created_at),
      revoked_at INTEGER
    );
    CREATE INDEX idx_sessions_user ON sessions(user_id, revoked_at);
    CREATE INDEX idx_sessions_expiry ON sessions(expires_at);
    CREATE TRIGGER revoke_user_access AFTER UPDATE OF role, establishment_id, password_hash ON users
    WHEN OLD.role IS NOT NEW.role OR OLD.establishment_id IS NOT NEW.establishment_id OR OLD.password_hash IS NOT NEW.password_hash
    BEGIN
      UPDATE sessions SET revoked_at=unixepoch()*1000 WHERE user_id=OLD.id AND revoked_at IS NULL;
    END;
    CREATE TRIGGER revoke_store_access AFTER UPDATE OF owner_user_id ON establishments
    WHEN OLD.owner_user_id IS NOT NEW.owner_user_id
    BEGIN
      UPDATE sessions SET revoked_at=unixepoch()*1000 WHERE user_id=OLD.owner_user_id AND revoked_at IS NULL;
    END;
  `);
}

export function addressBook(db) {
  db.exec(`CREATE TABLE customer_addresses(
    id TEXT PRIMARY KEY NOT NULL, customer_id TEXT NOT NULL REFERENCES users(id),
    details TEXT NOT NULL CHECK(json_valid(details))
  );
  CREATE INDEX idx_addresses_customer ON customer_addresses(customer_id);`);
}

export function principal(db) {
  db.exec(`ALTER TABLE users ADD COLUMN principal INTEGER NOT NULL DEFAULT 0
    CHECK(principal=0 OR (principal=1 AND role='platform_admin'));
    CREATE UNIQUE INDEX one_principal ON users(principal) WHERE principal=1;
    CREATE TRIGGER revoke_principal AFTER UPDATE OF principal ON users
    BEGIN UPDATE sessions SET revoked_at=unixepoch()*1000 WHERE user_id=OLD.id AND revoked_at IS NULL; END;`);
}

export function applications(db) {
  rebuild(db, 'users', `CREATE TABLE next_users(
    id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    phone TEXT NOT NULL DEFAULT '', salt TEXT NOT NULL, password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('customer','merchant','platform_admin','applicant')),
    establishment_id TEXT REFERENCES establishments(id), created_at TEXT NOT NULL,
    principal INTEGER NOT NULL DEFAULT 0 CHECK(principal=0 OR (principal=1 AND role='platform_admin'))
  )`, 'id,name,email,phone,salt,password_hash,role,establishment_id,created_at,principal');
  db.exec(`CREATE TABLE applications(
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
  );`);
}

export function notifications(db) {
  db.exec(`CREATE TABLE notifications(
    decision INTEGER PRIMARY KEY REFERENCES decisions(id), recipient TEXT NOT NULL REFERENCES users(id),
    type TEXT NOT NULL, content TEXT NOT NULL, created TEXT NOT NULL, read_at TEXT
  );
  CREATE INDEX inbox ON notifications(recipient,decision);
  CREATE TABLE mail_attempts(
    id INTEGER PRIMARY KEY, decision INTEGER UNIQUE REFERENCES decisions(id), kind TEXT NOT NULL,
    started TEXT NOT NULL, finished TEXT, result TEXT NOT NULL DEFAULT 'pending'
      CHECK(result IN ('pending','disabled','failed','captured','accepted'))
  );`);
}

export function recovery(db) {
  db.exec(`CREATE TABLE password_resets(
    account TEXT PRIMARY KEY NOT NULL REFERENCES users(id),
    token_hash TEXT NOT NULL UNIQUE CHECK(length(token_hash)=64), expires INTEGER NOT NULL
  );
  CREATE INDEX reset_expiry ON password_resets(expires);
  CREATE TRIGGER invalidate_reset AFTER UPDATE OF email,password_hash,role ON users
    WHEN OLD.email IS NOT NEW.email OR OLD.password_hash IS NOT NEW.password_hash OR OLD.role IS NOT NEW.role
    BEGIN DELETE FROM password_resets WHERE account=OLD.id; END;`);
}

// V9 mantém os eventos originais, inclusive os sem autor ou status anterior.
export function cancellationReview(db) {
  rebuild(db, 'order_events', `
    CREATE TABLE next_order_events (
      id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL, occurred_at TEXT NOT NULL, responsible TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
      previous_status TEXT, actor_id TEXT REFERENCES users(id),
      event_type TEXT NOT NULL DEFAULT 'legacy' CHECK(event_type IN (
        'legacy','created','status_changed','cancellation_requested','cancelled','refused',
        'cancellation_accepted','cancellation_rejected','cancellation_closed'))
    )`, 'id,order_id,status,occurred_at,responsible,note,previous_status,actor_id,event_type');
}
