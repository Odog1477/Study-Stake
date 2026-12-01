-- Swap the placeholder cosmetics for the ones from the original prototype.
-- Anyone who bought an item that is going away gets the coins back (logged as
-- a refund, so wallets still match the ledger) and is re-equipped with the
-- free default.

-- Refund owners of items being removed.
with gone as (
  select o.user_id, o.item_type, o.item_id, c.price, c.name
    from cosmetics_owned o
    join cosmetics_catalog c using (item_type, item_id)
   where (o.item_type, o.item_id) in (('room','cafe'), ('room','rooftop'), ('room','observatory'),
                                     ('outfit','sweater'), ('outfit','blazer'), ('outfit','astronaut'))
     and c.price > 0
), refunds as (
  insert into transactions (user_id, type, amount, note)
  select user_id, 'refund', price, 'Retired item: ' || name from gone
  returning user_id, amount
)
update wallets w
   set balance = balance + r.total, updated_at = now()
  from (select user_id, sum(amount) as total from refunds group by user_id) r
 where w.user_id = r.user_id;

update cosmetics_equipped set room_id = 'library'
 where room_id in ('cafe', 'rooftop', 'observatory');
update cosmetics_equipped set outfit_id = 'hoodie'
 where outfit_id in ('sweater', 'blazer', 'astronaut');

delete from cosmetics_owned
 where (item_type, item_id) in (('room','cafe'), ('room','rooftop'), ('room','observatory'),
                                ('outfit','sweater'), ('outfit','blazer'), ('outfit','astronaut'));
delete from cosmetics_catalog
 where (item_type, item_id) in (('room','cafe'), ('room','rooftop'), ('room','observatory'),
                                ('outfit','sweater'), ('outfit','blazer'), ('outfit','astronaut'));

update cosmetics_catalog set name = 'Cozy Library' where item_type = 'room' and item_id = 'library';

insert into cosmetics_catalog (item_type, item_id, name, price, sort_order) values
  ('room',   'night',  'Night Sky',    60,  1),
  ('room',   'cabin',  'Forest Cabin', 60,  2),
  ('room',   'arcade', 'Neon Arcade',  120, 3),
  ('outfit', 'beanie', 'Beanie',       40,  1),
  ('outfit', 'wizard', 'Wizard Robe',  80,  2),
  ('outfit', 'astro',  'Astronaut',    100, 3);
