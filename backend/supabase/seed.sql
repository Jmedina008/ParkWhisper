-- Park Whisper Seed Data
-- Minimal catalog data for MVP testing

-- Parks
INSERT INTO catalogs (type, name, meta) VALUES
  ('park', 'Magic Kingdom', '{"code": "MK"}'),
  ('park', 'EPCOT', '{"code": "EP"}'),
  ('park', 'Hollywood Studios', '{"code": "HS"}'),
  ('park', 'Animal Kingdom', '{"code": "AK"}')
ON CONFLICT (name) DO NOTHING;

-- Restaurants (signature dining targets)
INSERT INTO catalogs (type, name, meta) VALUES
  ('restaurant', '''Ohana', '{"location": "Polynesian Village Resort", "cuisine": "Polynesian"}'),
  ('restaurant', 'Kona Cafe', '{"location": "Polynesian Village Resort", "cuisine": "Hawaiian"}'),
  ('restaurant', 'Steakhouse 71', '{"location": "Contemporary Resort", "cuisine": "American"}'),
  ('restaurant', 'Space 220', '{"location": "EPCOT", "cuisine": "Contemporary"}'),
  ('restaurant', 'Be Our Guest', '{"location": "Magic Kingdom", "cuisine": "French"}'),
  ('restaurant', 'Sanaa', '{"location": "Animal Kingdom Lodge", "cuisine": "African-Indian"}')
ON CONFLICT (name) DO NOTHING;

-- Rides (popular Lightning Lane targets)
INSERT INTO catalogs (type, name, meta) VALUES
  ('ride', 'Peter Pan''s Flight', '{"location": "Magic Kingdom", "tier": "high"}'),
  ('ride', 'Seven Dwarfs Mine Train', '{"location": "Magic Kingdom", "tier": "high"}'),
  ('ride', 'Slinky Dog Dash', '{"location": "Hollywood Studios", "tier": "high"}'),
  ('ride', 'Soarin''', '{"location": "EPCOT", "tier": "medium"}'),
  ('ride', 'Test Track', '{"location": "EPCOT", "tier": "medium"}'),
  ('ride', 'Flight of Passage', '{"location": "Animal Kingdom", "tier": "high"}'),
  ('ride', 'Expedition Everest', '{"location": "Animal Kingdom", "tier": "medium"}')
ON CONFLICT (name) DO NOTHING;

-- Shows (AC-friendly options marked with ac: true)
INSERT INTO catalogs (type, name, meta) VALUES
  ('show', 'MuppetVision 3D', '{"location": "Hollywood Studios", "ac": true, "duration": 17}'),
  ('show', 'Mickey''s PhilharMagic', '{"location": "Magic Kingdom", "ac": true, "duration": 12}'),
  ('show', 'Carousel of Progress', '{"location": "Magic Kingdom", "ac": true, "duration": 21}'),
  ('show', 'The American Adventure', '{"location": "EPCOT", "ac": true, "duration": 29}'),
  ('show', 'Impressions de France', '{"location": "EPCOT", "ac": true, "duration": 18}')
ON CONFLICT (name) DO NOTHING;

-- Snacks (quick Plan B options)
INSERT INTO catalogs (type, name, meta) VALUES
  ('snack', 'Dole Whip (Aloha Isle)', '{"location": "Magic Kingdom", "type": "frozen"}'),
  ('snack', 'Mickey Premium Bar', '{"location": "All Parks", "type": "frozen"}'),
  ('snack', 'Churros', '{"location": "All Parks", "type": "sweet"}'),
  ('snack', 'Pretzel', '{"location": "All Parks", "type": "savory"}'),
  ('snack', 'Popcorn', '{"location": "All Parks", "type": "savory"}')
ON CONFLICT (name) DO NOTHING;
