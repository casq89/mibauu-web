-- Development seed data. Runs only when the database volume is created for the first time.
-- Images are left NULL: the dashboard renders its fallback image.

BEGIN;

INSERT INTO category (name, description) VALUES
  ('Alimentos',  'Concentrados y snacks para perros y gatos'),
  ('Juguetes',   'Juguetes para mascotas'),
  ('Accesorios', 'Collares, correas, camas y más');

INSERT INTO products (name, description, price, stock, category_id, promotion, disccount) VALUES
  ('Concentrado perro adulto 2kg', 'Alimento balanceado para perro adulto', 45000, 20, 1, FALSE, 0),
  ('Snack gato salmón',            'Premios sabor salmón',                    12000, 50, 1, TRUE, 10),
  ('Pelota de caucho',             'Pelota resistente para perro',            15000, 30, 2, FALSE, 0),
  ('Collar ajustable',             'Collar de nylon talla M',                 22000, 15, 3, FALSE, 0);

INSERT INTO offer (name, description, price) VALUES
  ('Combo cachorro', 'Concentrado + juguete a precio especial', 55000);

INSERT INTO consent (device_id, consent_options) VALUES
  ('dev-device-001', '[
    {"id": 1, "name": "Términos y condiciones", "description": "Acepta los términos y condiciones", "enable": true},
    {"id": 2, "name": "Notificaciones",          "description": "Recibir notificaciones push",       "enable": false}
  ]'::jsonb);

COMMIT;
