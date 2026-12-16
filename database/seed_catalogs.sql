-- Seed iniziale cataloghi tecnici versionati (RF-06.3)
INSERT INTO idrokit_catalog_versions (catalog_key, version, payload_json)
VALUES
(
  'climatic_zones_it',
  '1.0.0',
  '{"zones":[{"zone":"A","gg_max":600,"hours_day":6},{"zone":"B","gg_max":900,"hours_day":8},{"zone":"C","gg_max":1400,"hours_day":10},{"zone":"D","gg_max":2100,"hours_day":12},{"zone":"E","gg_max":3000,"hours_day":14},{"zone":"F","gg_max":9999,"hours_day":24}]}'
),
(
  'uni9182_uc',
  '1.0.0',
  '{"fixtures":[{"key":"wc_cassetta","label":"WC con cassetta","uc":1.5},{"key":"lavabo","label":"Lavabo","uc":1.0},{"key":"bidet","label":"Bidet","uc":1.0},{"key":"doccia","label":"Doccia","uc":2.0},{"key":"vasca","label":"Vasca da bagno","uc":2.5},{"key":"lavello","label":"Lavello cucina","uc":2.0},{"key":"lavatrice","label":"Lavatrice","uc":2.0},{"key":"lavastoviglie","label":"Lavastoviglie","uc":1.5}]}'
),
(
  'uni12056_du',
  '1.0.0',
  '{"fixtures":[{"key":"wc","label":"WC (cassetta 6-9 L)","du":2.0},{"key":"lavabo","label":"Lavabo / Bidet","du":0.5},{"key":"doccia","label":"Doccia","du":0.6},{"key":"vasca","label":"Vasca da bagno","du":0.8},{"key":"lavello","label":"Lavello cucina","du":0.8},{"key":"lavatrice","label":"Lavatrice / Lavastoviglie","du":0.8}]}'
)
ON DUPLICATE KEY UPDATE
  version = VALUES(version),
  payload_json = VALUES(payload_json);
