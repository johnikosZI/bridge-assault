import { MASTERIES, SUPPLY_COST, canOrder, updateSupplyOrder } from '../game/mastery';
import { WEAPON_CATALOG } from '../game/marketplace';
import { updateWallet } from '../game/storage';
import type { CacheReward, SaveData } from '../game/types';

const catalog = [
  ...WEAPON_CATALOG.map(w => ({ kind: w.kind, name: w.name })),
  ...MASTERIES.map(m => ({ kind: m.ammo, name: m.label })),
];

export function createSupplyOrder(save: SaveData, onChange: () => void) {
  const panel = document.querySelector<HTMLDetailsElement>('#supply-orders')!;
  const choices = document.querySelector<HTMLFieldSetElement>('#supply-choices')!;
  const buy = document.querySelector<HTMLButtonElement>('#buy-supply')!;
  const cancel = document.querySelector<HTMLButtonElement>('#cancel-supply')!;
  const status = document.getElementById('supply-status')!;
  let displayedOrder: CacheReward | null = null;
  let selected: CacheReward | null = null;
  let busy = false;

  function updateButtons() {
    const paid = displayedOrder !== null;
    buy.textContent = paid
      ? (selected === displayedOrder ? 'Ordered' : 'Save change')
      : (save.gold >= SUPPLY_COST ? 'Order · ' + SUPPLY_COST + ' G' : 'Need ' + (SUPPLY_COST - save.gold) + ' G more');
    buy.disabled = busy || !selected || selected === displayedOrder || (!paid && save.gold < SUPPLY_COST);
    cancel.hidden = !paid;
    cancel.disabled = busy;
  }

  function render() {
    const current = save.supplyOrder ?? null;
    const available = catalog.filter(item => canOrder(save, item.kind));
    if (displayedOrder !== current || !available.some(item => item.kind === selected)) {
      selected = current ?? available[0]?.kind ?? null;
    }
    displayedOrder = current;
    const orderedItem = available.find(item => item.kind === current);
    status.textContent = orderedItem ? orderedItem.name + ' ordered' : 'Choose · ' + SUPPLY_COST + ' G';
    choices.querySelectorAll('label').forEach(label => label.remove());
    for (const item of available) {
      const label = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'cache-pickup';
      radio.value = item.kind;
      radio.checked = item.kind === selected;
      radio.addEventListener('change', () => {
        selected = item.kind;
        updateButtons();
      });
      label.append(radio, item.name);
      choices.append(label);
    }
    cancel.textContent = 'Cancel order · +' + SUPPLY_COST + ' G';
    updateButtons();
  }

  async function submit(next: CacheReward | null) {
    if (busy) return;
    busy = true;
    updateButtons();
    const expected = displayedOrder;
    try {
      const changed = await updateWallet(save, current => updateSupplyOrder(current, expected, next));
      if (changed) {
        panel.open = false;
        panel.querySelector('summary')?.focus();
      }
    } finally {
      busy = false;
      onChange();
    }
  }

  buy.addEventListener('click', () => { if (selected) void submit(selected); });
  cancel.addEventListener('click', () => void submit(null));
  return { render };
}
