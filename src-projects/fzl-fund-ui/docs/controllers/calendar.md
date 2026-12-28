# `FzlCalendarController` — Controller Reativo de Agenda & Tarefas

> **Status:** Ready  
> **Arquivo:** `webcomponents-lit/src/controllers/calendar.controller.ts`  
> **Herda de:** `FzlBaseController`

Controller headless/reativo da biblioteca `@fzl/webcomponents-lit/controllers` para gerenciar estado de calendário (`day`, `3day`, `week`, `workweek`, `month`, `agenda`), vinculação reativa a `FzlStore` (`store.observe()`), filtros combinados (fontes, tipo evento/tarefa, concluídas e busca textual), extração de backlog de tarefas sem horário, cálculo geométrico de colisões e spans multi-dia, e mutações de eventos e tarefas.

---

## Importação

```ts
import { FzlCalendarController } from '@fzl/webcomponents-lit/controllers';
import {
  computeDayColumnLayout,
  computeWeekSpanTracks,
  type FzlCalendarItem,
} from '@fzl/webcomponents-lit/calendar';
```

---

## Exemplo em Componente Lit (`tasktodayapp`)

```ts
import { LitElement, html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { FzlMemoryStore } from '@fzl/core';
import { FzlCalendarController } from '@fzl/webcomponents-lit/controllers';

@customElement('tasktoday-agenda')
export class TaskTodayAgenda extends LitElement {
  private readonly store = new FzlMemoryStore({
    data: [
      { id: '1', kind: 'event', title: 'Planning', start: '2026-12-04T09:00', end: '2026-12-04T10:00' },
      { id: '2', kind: 'task', title: 'Revisar deploy', completed: false, priority: 'high' },
    ],
  });

  private readonly cal = new FzlCalendarController(this, {
    view: 'week',
    store: this.store,
  });

  render() {
    const visible = this.cal.getVisibleDaysInfo();
    const backlog = this.cal.getUnscheduledTasks();
    return html`
      <p>Período: ${visible.rangeStart} a ${visible.rangeEnd}</p>
      <p>Backlog: ${backlog.length} tarefa(s) sem horário</p>
    `;
  }
}
```

---

## Principais Métodos e Propriedades

| Membro | Descrição |
| :--- | :--- |
| `bindStore(store)` / `setItems(items)` / `setSources(sources)` | Conecta `FzlStore` reativo (`store.observe()`) ou listas estáticas e categorias coloridas. |
| `setView(view)` / `goToDate(key)` / `today()` / `prev()` / `next()` | Navegação entre períodos e modos (`day`, `3day`, `week`, `workweek`, `month`, `agenda`). |
| `toggleSource(id)` / `setKindFilter(kind)` / `setShowCompletedTasks(bool)` / `setSearchQuery(q)` | Filtros combinados sem alterar o dataset original. |
| `getVisibleDaysInfo()` / `getDayTimedBlocks(dayKey)` / `getMonthWeekTracks(days)` / `getAgendaGroups()` | Consultas prontas com geometria de colunas paralelas e tracks multi-dia. |
| `getUnscheduledTasks()` / `getDateIndicators()` | Tarefas sem `start` (backlog) e contadores por data para `<fzl-mini-calendar>`. |
| `toggleTaskCompletion(id)` / `upsertItem(item)` / `deleteItem(id)` | Mutações reativas no `FzlStore` ou array interno. |

---

## Documentação Relacionada

- [`<fzl-calendar>`](../components/calendar.md)
- [`<fzl-mini-calendar>`](../components/mini-calendar.md)
- [`FzlDataGridController`](./data-grid.md)
