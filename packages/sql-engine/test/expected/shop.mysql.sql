CREATE TABLE customers (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  first_name VARCHAR(255) NOT NULL,
  last_name VARCHAR(255) NOT NULL,
  UNIQUE (first_name, email)
) COMMENT = 'People who''ve bought something';

CREATE TABLE `order` (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  status ENUM('new', 'paid', 'can''t ship') NOT NULL DEFAULT 'new' COMMENT 'Set by the warehouse',
  placed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  customer_id BIGINT NOT NULL,
  CONSTRAINT order_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
);

CREATE TABLE products (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  price DECIMAL(10, 2) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  `Display Name` VARCHAR(255) NULL,
  sku CHAR(36) NOT NULL DEFAULT (UUID()),
  details JSON NOT NULL DEFAULT (CAST('{"color": "it''s red"}' AS JSON)),
  parent_id BIGINT NULL,
  CONSTRAINT products_check CHECK (price >= 0),
  CONSTRAINT products_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES products (id) ON DELETE SET NULL
);

CREATE TABLE tags (
  id BIGINT AUTO_INCREMENT PRIMARY KEY
);

CREATE TABLE product_tags (
  product_id BIGINT NOT NULL,
  tag_id BIGINT NOT NULL,
  PRIMARY KEY (product_id, tag_id),
  CONSTRAINT product_tags_product_id_fkey FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT product_tags_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
);

CREATE INDEX customers_last_name_first_name_idx ON customers (last_name, first_name);
