-- 허브에 새 종류 추가: 냉장고 재고(pantry), 원두 재고(bean), 식단(plan), 요리 기록(cooklog),
-- 고정지출(expense), 집안일(chore), 물건·소모품(gear). 기존 brew/food 는 그대로.
create schema if not exists coffee;
alter table coffee.hub_items drop constraint if exists hub_items_kind_check;
alter table coffee.hub_items add constraint hub_items_kind_check
  check (kind in ('brew', 'food', 'pantry', 'bean', 'plan', 'cooklog', 'expense', 'chore', 'gear'));
