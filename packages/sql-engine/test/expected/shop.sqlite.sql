PRAGMA foreign_keys = ON;

-- People who've bought something
CREATE TABLE customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  UNIQUE (first_name, email)
);

CREATE TABLE "order" (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Set by the warehouse
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'paid', 'can''t ship')),
  placed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  customer_id INTEGER NOT NULL,
  CONSTRAINT order_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
);

CREATE TABLE products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  price NUMERIC NOT NULL,
  active INTEGER NOT NULL DEFAULT TRUE CHECK (active IN (0, 1)),
  "Display Name" TEXT,
  sku TEXT NOT NULL DEFAULT (lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-' || substr('89AB', 1 + (random() & 3), 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6)))),
  details TEXT NOT NULL DEFAULT '{"color": "it''s red"}',
  parent_id INTEGER,
  CONSTRAINT products_check CHECK (price >= 0),
  CONSTRAINT products_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES products (id) ON DELETE SET NULL
);

CREATE TABLE tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT
);

CREATE TABLE product_tags (
  product_id INTEGER NOT NULL,
  tag_id INTEGER NOT NULL,
  PRIMARY KEY (product_id, tag_id),
  CONSTRAINT product_tags_product_id_fkey FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT product_tags_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
);

CREATE INDEX customers_last_name_first_name_idx ON customers (last_name, first_name);
