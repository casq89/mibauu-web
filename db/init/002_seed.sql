-- Development seed data. Runs only when the database volume is created for the first time.
-- Images are left NULL: the dashboard renders its fallback image.

BEGIN;

INSERT INTO category (name, description) VALUES
  ('Alimentos',              'Concentrados secos y húmedos para perros y gatos'),
  ('Juguetes',               'Pelotas, mordedores, peluches y juguetes interactivos'),
  ('Accesorios',             'Collares, correas, arneses y placas de identificación'),
  ('Snacks y premios',       'Galletas, huesos y premios para entrenar y consentir'),
  ('Camas y descanso',       'Camas, cojines y cobijas para un buen descanso'),
  ('Higiene y aseo',         'Shampoo, cepillos, cortaúñas y productos de peluquería'),
  ('Salud y bienestar',      'Antipulgas, vitaminas y cuidado veterinario en casa'),
  ('Arena y areneros',       'Arenas sanitarias, areneros y palas para gatos'),
  ('Rascadores y gimnasios', 'Rascadores, torres y gimnasios para gatos'),
  ('Transporte y viaje',     'Guacales, morrales y bolsos para viajar con tu mascota'),
  ('Ropa',                   'Sacos, impermeables y disfraces para perros y gatos');

INSERT INTO products (name, description, price, stock, category_id, promotion, disccount) VALUES
  ('Concentrado perro adulto 2kg', 'Alimento balanceado para perro adulto', 45000, 18, 1, FALSE, 0),
  ('Concentrado cachorro 3kg', 'Alimento con DHA para el crecimiento de cachorros', 62000, 25, 1, TRUE, 20),
  ('Concentrado gato adulto 1.5kg', 'Alimento completo sabor pollo y salmón para gatos adultos', 38000, 30, 1, TRUE, 15),
  ('Alimento húmedo perro lata 400g', 'Trozos de carne en salsa, sin colorantes artificiales', 9500, 60, 1, FALSE, 0),
  ('Alimento húmedo gato sobre 85g', 'Paté de atún para gatos de todas las edades', 4500, 80, 1, TRUE, 25),
  ('Concentrado perro raza pequeña 4kg', 'Croqueta pequeña para perros de menos de 10 kg', 78000, 15, 1, FALSE, 0),
  ('Concentrado gato esterilizado 3kg', 'Bajo en grasa para controlar el peso de gatos esterilizados', 85000, 12, 1, FALSE, 0),
  ('Snack gato salmón', 'Premios sabor salmón', 12000, 43, 4, TRUE, 10),
  ('Galletas de queso y tocineta 300g', 'Galletas horneadas en forma de hueso para perros', 18000, 40, 4, FALSE, 0),
  ('Huesos de carnaza x5', 'Huesos naturales que ayudan a limpiar los dientes', 22000, 35, 4, TRUE, 25),
  ('Premios de entrenamiento pollo 200g', 'Bocados suaves y pequeños para premiar en el entrenamiento', 15000, 50, 4, TRUE, 20),
  ('Snack cremoso para gato x4', 'Tubos de crema sabor pollo para dar en la mano', 11000, 45, 4, FALSE, 0),
  ('Palitos dentales x7', 'Palitos masticables para la higiene oral diaria', 19000, 30, 4, FALSE, 0),
  ('Galletas de mantequilla de maní 250g', 'Galletas horneadas sin conservantes para perros', 14000, 25, 4, FALSE, 0),
  ('Pelota de caucho', 'Pelota resistente para perro', 15000, 26, 2, FALSE, 0),
  ('Pelotas de tenis x3', 'Pelotas de fieltro para lanzar y buscar', 12000, 40, 2, TRUE, 30),
  ('Cuerda para morder', 'Cuerda de algodón trenzada para jalar y morder', 14000, 35, 2, FALSE, 0),
  ('Peluche chillón elefante', 'Peluche suave con sonido para perros', 16000, 20, 2, TRUE, 10),
  ('Ratón de peluche para gato', 'Ratón con catnip para jugar y cazar', 7000, 50, 2, FALSE, 0),
  ('Varita con plumas', 'Varita interactiva con plumas y cascabel para gatos', 9000, 40, 2, TRUE, 15),
  ('Frisbee de caucho', 'Disco flexible que no lastima los dientes', 13000, 25, 2, FALSE, 0),
  ('Collar ajustable', 'Collar de nylon talla M', 22000, 13, 3, FALSE, 0),
  ('Correa de nylon 1.5m', 'Correa resistente con mosquetón metálico', 25000, 30, 3, FALSE, 0),
  ('Arnés pechera acolchado', 'Arnés ajustable que no presiona el cuello', 48000, 18, 3, TRUE, 15),
  ('Placa de identificación grabada', 'Placa metálica con el nombre y teléfono de tu mascota', 15000, 40, 3, FALSE, 0),
  ('Correa retráctil 5m', 'Correa extensible con botón de freno', 55000, 15, 3, TRUE, 20),
  ('Comedero de cerámica con huellas', 'Plato pesado que no se voltea, apto para lavavajillas', 29000, 22, 3, FALSE, 0),
  ('Cama redonda antiestrés', 'Cama de felpa con borde alto para dormir enroscado', 89000, 10, 5, TRUE, 10),
  ('Cama ortopédica perro grande', 'Espuma viscoelástica para articulaciones sanas', 145000, 8, 5, FALSE, 0),
  ('Cama acolchada con cobija', 'Cama gris con cobija incluida, funda lavable', 99000, 12, 5, FALSE, 0),
  ('Cobija polar', 'Cobija suave y liviana para el sofá o el guacal', 35000, 30, 5, TRUE, 20),
  ('Cojín de felpa para gato', 'Cojín esponjoso para siestas largas', 45000, 20, 5, FALSE, 0),
  ('Cama tejida tipo canasta', 'Canasta de fibra natural con cojín removible', 75000, 10, 5, FALSE, 0),
  ('Shampoo de avena 250ml', 'Limpia y calma la piel sensible', 28000, 35, 6, TRUE, 20),
  ('Toalla de microfibra', 'Toalla absorbente de secado rápido', 25000, 25, 6, FALSE, 0),
  ('Cepillo deslanador', 'Retira el pelo muerto y reduce la caída', 32000, 20, 6, TRUE, 15),
  ('Kit cepillo y pasta dental', 'Pasta sabor pollo y cepillo de doble cabeza', 24000, 30, 6, FALSE, 0),
  ('Bolsas biodegradables x120', 'Ocho rollos de bolsas para recoger excrementos', 15000, 60, 6, FALSE, 0),
  ('Secador de pelo para mascotas', 'Secador de baja temperatura con boquillas intercambiables', 165000, 6, 6, FALSE, 0),
  ('Pipeta antipulgas perro 10-20kg', 'Protege contra pulgas y garrapatas por un mes', 38000, 40, 7, TRUE, 15),
  ('Collar antipulgas 8 meses', 'Protección prolongada contra pulgas y garrapatas', 65000, 20, 7, TRUE, 10),
  ('Cortaúñas con protector', 'Cortaúñas de acero con tope de seguridad', 26000, 30, 6, FALSE, 0),
  ('Gel dental enzimático 70g', 'Reduce el sarro y el mal aliento sin cepillar', 27000, 25, 7, FALSE, 0),
  ('Desparasitante para gato x2', 'Tabletas saborizadas para gatos y gatitos', 18000, 30, 7, FALSE, 0),
  ('Multivitamínico para gato 60 tabletas', 'Vitaminas y taurina para pelo brillante y defensas', 34000, 25, 7, FALSE, 0),
  ('Collar isabelino talla M', 'Protege heridas y puntos después de una cirugía', 22000, 15, 7, FALSE, 0),
  ('Arena aglomerante 4kg', 'Forma bolas firmes y controla los olores', 32000, 40, 8, TRUE, 20),
  ('Arena de sílice 3.8L', 'Cristales súper absorbentes que duran hasta un mes', 39000, 30, 8, TRUE, 10),
  ('Arenero autolimpiable', 'Arenero eléctrico que separa los desechos solo', 520000, 3, 8, FALSE, 0),
  ('Arenero abierto borde alto', 'Bandeja amplia que evita que la arena se salga', 45000, 15, 8, FALSE, 0),
  ('Pala para arena', 'Pala con ranuras finas para limpiar sin desperdiciar', 9000, 50, 8, FALSE, 0),
  ('Tapete atrapa arena', 'Tapete de doble capa que retiene la arena de las patas', 29000, 20, 8, FALSE, 0),
  ('Rascador poste de sisal 60cm', 'Poste firme forrado en sisal natural', 55000, 15, 9, FALSE, 0),
  ('Torre para gato 3 niveles', 'Torre con plataformas, cueva y postes rascadores', 189000, 6, 9, TRUE, 15),
  ('Rascador de cartón', 'Cartón corrugado reversible con catnip', 25000, 30, 9, TRUE, 30),
  ('Gimnasio grande con casita', 'Gimnasio de varios pisos con hamaca y casita', 260000, 4, 9, FALSE, 0),
  ('Rascador con juguete colgante', 'Poste rascador con pez de peluche colgante', 48000, 12, 9, FALSE, 0),
  ('Túnel plegable para gato', 'Túnel de tela con mirilla para esconderse y jugar', 35000, 20, 9, FALSE, 0),
  ('Morral transportador de malla', 'Morral ventilado para perros y gatos de hasta 7 kg', 120000, 10, 10, FALSE, 0),
  ('Bolso de mano para mascotas', 'Bolso ligero con ventanas de malla y correa de hombro', 85000, 12, 10, TRUE, 20),
  ('Morral burbuja para gato', 'Morral con ventana panorámica para paseos tranquilos', 135000, 8, 10, TRUE, 10),
  ('Cinturón de seguridad para perro', 'Se ajusta al arnés y al cinturón del carro', 18000, 30, 10, FALSE, 0),
  ('Funda protectora para asiento', 'Funda impermeable que protege el asiento trasero', 75000, 10, 10, FALSE, 0),
  ('Alforjas para paseo', 'Mochila para que tu perro lleve agua y bolsas', 69000, 8, 10, FALSE, 0),
  ('Saco tejido', 'Saco de lana suave para días fríos', 39000, 20, 11, TRUE, 25),
  ('Impermeable con capota', 'Impermeable liviano con reflectivos', 45000, 15, 11, TRUE, 20),
  ('Chaqueta acolchada', 'Chaqueta abrigada con cierre de velcro', 58000, 12, 11, FALSE, 0),
  ('Camiseta de algodón', 'Camiseta fresca y elástica para todos los días', 25000, 25, 11, FALSE, 0),
  ('Disfraz de fantasma', 'Disfraz para Halloween, talla única ajustable', 35000, 10, 11, FALSE, 0),
  ('Bandana estampada', 'Bandana de algodón con broche ajustable', 12000, 40, 11, FALSE, 0);

INSERT INTO offer (name, description, price) VALUES
  ('Combo cachorro',      'Concentrado + juguete a precio especial',          55000),
  ('Semana del juguete',  'Hasta 20% de descuento en juguetes seleccionados', 12000),
  ('Mes del gato',        'Rascadores, torres y camas para tu michi',         25000),
  ('Viaja con tu peludo', 'Morrales y accesorios para salir juntos',          18000);

INSERT INTO consent (device_id, consent_options) VALUES
  ('dev-device-001', '[
    {"id": 1, "name": "Términos y condiciones", "description": "Acepta los términos y condiciones", "enable": true},
    {"id": 2, "name": "Notificaciones",          "description": "Recibir notificaciones push",       "enable": false}
  ]'::jsonb);

COMMIT;
