-- Schema Database MySQL 8.x / MariaDB per IdroKit (database condiviso con prefisso idrokit_)
-- Charset UTF-8 completo (utf8mb4)

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS idrokit_users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  company_name VARCHAR(180) NOT NULL DEFAULT '',
  vat_number VARCHAR(32) NOT NULL DEFAULT '',
  phone VARCHAR(40) NOT NULL DEFAULT '',
  logo_path VARCHAR(255) NULL,
  ai_quota_monthly INT UNSIGNED NOT NULL DEFAULT 50,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS idrokit_projects (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_uuid CHAR(36) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  customer_name VARCHAR(180) NOT NULL,
  address VARCHAR(255) NOT NULL DEFAULT '',
  notes TEXT NULL,
  updated_at DATETIME NOT NULL,
  deleted_at DATETIME NULL,
  UNIQUE KEY uq_idrokit_projects_user_uuid (user_id, client_uuid),
  KEY idx_idrokit_projects_user_updated (user_id, updated_at),
  CONSTRAINT fk_idrokit_projects_user FOREIGN KEY (user_id) REFERENCES idrokit_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS idrokit_calculations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_uuid CHAR(36) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  module_type VARCHAR(64) NOT NULL,
  title VARCHAR(220) NOT NULL,
  input_json JSON NOT NULL,
  output_json JSON NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_idrokit_calc_user_uuid (user_id, client_uuid),
  KEY idx_idrokit_calc_project (project_id),
  KEY idx_idrokit_calc_user_updated (user_id, updated_at),
  CONSTRAINT fk_idrokit_calc_user FOREIGN KEY (user_id) REFERENCES idrokit_users(id) ON DELETE CASCADE,
  CONSTRAINT fk_idrokit_calc_project FOREIGN KEY (project_id) REFERENCES idrokit_projects(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS idrokit_catalog_versions (
  catalog_key VARCHAR(80) PRIMARY KEY,
  version VARCHAR(32) NOT NULL,
  payload_json JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS idrokit_ai_requests_log (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  prompt_summary VARCHAR(255) NOT NULL,
  model_used VARCHAR(80) NOT NULL,
  tokens_in INT UNSIGNED NOT NULL DEFAULT 0,
  tokens_out INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_idrokit_ai_user_created (user_id, created_at),
  CONSTRAINT fk_idrokit_ai_user FOREIGN KEY (user_id) REFERENCES idrokit_users(id) ON DELETE CASCADE,
  CONSTRAINT fk_idrokit_ai_project FOREIGN KEY (project_id) REFERENCES idrokit_projects(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
