CREATE DATABASE IF NOT EXISTS rifto_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE rifto_db;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS raffles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  subtitle VARCHAR(200) NULL,
  description TEXT NULL,
  banner_url MEDIUMTEXT NULL,
  image_url MEDIUMTEXT NULL,
  ticket_price DECIMAL(10, 2) NOT NULL DEFAULT 1.00,
  min_tickets INT NOT NULL DEFAULT 1,
  max_tickets INT NOT NULL DEFAULT 10,
  total_tickets INT NOT NULL DEFAULT 0,
  status ENUM('draft', 'active', 'closed') NOT NULL DEFAULT 'active',
  active_marker TINYINT GENERATED ALWAYS AS (
    CASE WHEN status = 'active' THEN 1 ELSE NULL END
  ) STORED,
  draws_at DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_raffles_single_active UNIQUE (active_marker)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS prizes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  raffle_id INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  description TEXT NULL,
  image_url MEDIUMTEXT NULL,
  is_main_prize TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_prizes_raffle
    FOREIGN KEY (raffle_id) REFERENCES raffles(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tickets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  raffle_id INT NOT NULL,
  ticket_code CHAR(5) NOT NULL,
  status ENUM('available', 'assigned') NOT NULL DEFAULT 'available',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_raffle_ticket_code UNIQUE (raffle_id, ticket_code),
  CONSTRAINT fk_tickets_raffle
    FOREIGN KEY (raffle_id) REFERENCES raffles(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  raffle_id INT NOT NULL,
  user_id INT NULL,
  buyer_name VARCHAR(120) NOT NULL,
  buyer_email VARCHAR(150) NOT NULL,
  buyer_phone VARCHAR(40) NULL,
  ticket_count INT NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL,
  payment_status ENUM('approved', 'rejected') NOT NULL DEFAULT 'approved',
  receipt_code VARCHAR(40) NOT NULL UNIQUE,
  is_demo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_raffle
    FOREIGN KEY (raffle_id) REFERENCES raffles(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_orders_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_tickets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  raffle_id INT NOT NULL,
  ticket_code CHAR(5) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_order_ticket_per_raffle UNIQUE (raffle_id, ticket_code),
  CONSTRAINT fk_order_tickets_order
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON
DELETE
	CASCADE
    ON
	UPDATE
		CASCADE,
		CONSTRAINT fk_order_tickets_raffle
    FOREIGN KEY (raffle_id) REFERENCES raffles(id)
    ON
		DELETE
			CASCADE
    ON
			UPDATE
				CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
