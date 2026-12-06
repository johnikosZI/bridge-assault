import { refundCommanders, refundOptions } from '../game/commanderRefund';
import { updateWallet } from '../game/storage';
import type { CommanderId, SaveData } from '../game/types';

export function setupCommanderRefund(save: SaveData, onChange: () => void) {
  const entry = document.querySelector<HTMLButtonElement>('#review-refund')!;
  const dialog = document.querySelector<HTMLDialogElement>('#commander-refund')!;
  const list = dialog.querySelector('ul')!;
  const apply = dialog.querySelector<HTMLButtonElement>('[data-refund]')!;
  const note = dialog.querySelector<HTMLElement>('[role=status]')!;
  let pending = false;
  function review() {
    const options = refundOptions(save);
    const reported = new Set<CommanderId>();
    let amount = 0;
    function update() {
      amount = options.reduce((sum, o) => sum + (!o.earned || reported.has(o.id) ? o.gold : 0), 0);
      apply.textContent = 'Refund ' + amount.toLocaleString() + ' G';
      apply.disabled = pending || !amount;
    }
    list.replaceChildren(
      ...options.map((o) => {
        const li = document.createElement('li');
        const label = document.createElement('label');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = !o.earned;
        box.disabled = !o.earned;
        const text = document.createElement('span');
        const title = document.createElement('b');
        title.textContent = o.name + ' · ' + o.gold.toLocaleString() + ' G';
        const detail = document.createElement('small');
        detail.textContent = o.earned
          ? 'Keep commander and levels. Select if you bought the original unlock.'
          : 'Return commander and upgrades. Recruit again on stage ' + o.stage + '.';
        text.append(title, detail);
        label.append(box, text);
        li.append(label);
        box.onchange = () => {
          if (box.checked) reported.add(o.id);
          else reported.delete(o.id);
          update();
        };
        return li;
      })
    );
    update();
    apply.onclick = async () => {
      if (pending || !amount) return;
      pending = true;
      apply.disabled = true;
      let ok: boolean;
      try {
        ok = await updateWallet(save, (current) => refundCommanders(current, reported, amount));
      } finally {
        pending = false;
        update();
      }
      onChange();
      if (ok || save.commanderRefundGold !== undefined) dialog.close();
      else {
        review();
        note.textContent = 'Your roster changed. Review the updated refund.';
      }
    };
  }
  entry.onclick = () => {
    note.textContent = '';
    review();
    dialog.showModal();
  };
  return () => {
    const paid = save.commanderRefundGold;
    entry.hidden = paid === undefined && refundOptions(save).length === 0;
    entry.disabled = paid !== undefined;
    entry.textContent =
      paid === undefined ? 'Review old commander purchases' : '✓ Refunded ' + paid.toLocaleString() + ' G';
  };
}
