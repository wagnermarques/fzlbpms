import { LitElement, html, css, unsafeCSS, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { fzlDesignTokensCss } from '@fzl/design-tokens';
import { FzlWidgetMixin, type FzlLocaleDictionary, type FzlStore } from '@fzl/core';
import { FzlLocaleController } from '../../controllers/locale.controller';
import { FzlCalendarController } from '../../controllers/calendar.controller';
import {
  formatDayHeader,
  formatRangeTitle,
  formatTimeLabel,
  formatTimeRange,
  formatWeekdayShort,
  parseCalendarDateTime,
  parseLocalDateKey,
  todayDateKey,
} from './calendar-date';
import {
  DEFAULT_CALENDAR_SOURCES,
  isAllDayOrDateOnlyItem,
  parseCalendarItems,
  parseCalendarSources,
  resolveItemColor,
  type FzlCalendarItem,
  type FzlCalendarPriority,
  type FzlCalendarSource,
  type FzlCalendarTimedBlock,
} from './calendar.types';
import './calendar-mini.component';

export * from './calendar.types';
export * from './calendar-date';
export * from './calendar-layout';
export * from './calendar-mini.component';

const CALENDAR_LOCALE: FzlLocaleDictionary<{
  today: string;
  prev: string;
  next: string;
  create: string;
  toggleSidebar: string;
  searchPlaceholder: string;
  filterAll: string;
  filterEvents: string;
  filterTasks: string;
  viewDay: string;
  view3Day: string;
  viewWeek: string;
  viewWorkWeek: string;
  viewMonth: string;
  viewAgenda: string;
  myCalendars: string;
  showCompleted: string;
  unscheduledTasks: string;
  noUnscheduledTasks: string;
  scheduleTask: string;
  allDay: string;
  moreItems: string;
  showLess: string;
  noAgendaItems: string;
  overdue: string;
  eventLabel: string;
  taskLabel: string;
  completedLabel: string;
  markComplete: string;
  edit: string;
  delete: string;
  close: string;
  openMeeting: string;
  quickCreateTitle: string;
  quickEditTitle: string;
  fieldTitle: string;
  fieldKind: string;
  fieldSource: string;
  fieldAllDay: string;
  fieldStartDate: string;
  fieldEndDate: string;
  fieldStartTime: string;
  fieldEndTime: string;
  fieldPriority: string;
  fieldLocation: string;
  fieldMeetingUrl: string;
  fieldDescription: string;
  priorityLow: string;
  priorityMedium: string;
  priorityHigh: string;
  priorityUrgent: string;
  save: string;
  cancel: string;
  createOnDay: string;
  viewSwitcherLabel: string;
}> = {
  'pt-BR': {
    today: 'Hoje',
    prev: 'Período anterior',
    next: 'Próximo período',
    create: 'Criar',
    toggleSidebar: 'Alternar painel lateral',
    searchPlaceholder: 'Buscar eventos e tarefas...',
    filterAll: 'Todos',
    filterEvents: 'Eventos',
    filterTasks: 'Tarefas',
    viewDay: 'Dia',
    view3Day: '3 dias',
    viewWeek: 'Semana',
    viewWorkWeek: 'Sem. útil',
    viewMonth: 'Mês',
    viewAgenda: 'Agenda',
    myCalendars: 'Meus calendários',
    showCompleted: 'Mostrar tarefas concluídas',
    unscheduledTasks: 'Tarefas sem horário',
    noUnscheduledTasks: 'Nenhuma tarefa pendente no backlog.',
    scheduleTask: 'Agendar',
    allDay: 'Dia inteiro',
    moreItems: 'mais',
    showLess: 'Menos',
    noAgendaItems: 'Nenhum evento ou tarefa neste período.',
    overdue: 'Em atraso',
    eventLabel: 'Evento',
    taskLabel: 'Tarefa',
    completedLabel: 'Concluída',
    markComplete: 'Marcar como concluída',
    edit: 'Editar',
    delete: 'Excluir',
    close: 'Fechar',
    openMeeting: 'Entrar na reunião',
    quickCreateTitle: 'Novo evento ou tarefa',
    quickEditTitle: 'Editar item da agenda',
    fieldTitle: 'Título',
    fieldKind: 'Tipo',
    fieldSource: 'Calendário',
    fieldAllDay: 'Dia inteiro / apenas data',
    fieldStartDate: 'Data inicial',
    fieldEndDate: 'Data final',
    fieldStartTime: 'Início',
    fieldEndTime: 'Término',
    fieldPriority: 'Prioridade',
    fieldLocation: 'Local',
    fieldMeetingUrl: 'Link da reunião',
    fieldDescription: 'Descrição',
    priorityLow: 'Baixa',
    priorityMedium: 'Média',
    priorityHigh: 'Alta',
    priorityUrgent: 'Urgente',
    save: 'Salvar',
    cancel: 'Cancelar',
    createOnDay: 'Criar neste dia',
    viewSwitcherLabel: 'Modo de visualização',
  },
  'en-US': {
    today: 'Today',
    prev: 'Previous period',
    next: 'Next period',
    create: 'Create',
    toggleSidebar: 'Toggle sidebar',
    searchPlaceholder: 'Search events and tasks...',
    filterAll: 'All',
    filterEvents: 'Events',
    filterTasks: 'Tasks',
    viewDay: 'Day',
    view3Day: '3 Days',
    viewWeek: 'Week',
    viewWorkWeek: 'Work week',
    viewMonth: 'Month',
    viewAgenda: 'Agenda',
    myCalendars: 'My calendars',
    showCompleted: 'Show completed tasks',
    unscheduledTasks: 'Unscheduled tasks',
    noUnscheduledTasks: 'No unscheduled tasks in backlog.',
    scheduleTask: 'Schedule',
    allDay: 'All day',
    moreItems: 'more',
    showLess: 'Less',
    noAgendaItems: 'No events or tasks in this range.',
    overdue: 'Overdue',
    eventLabel: 'Event',
    taskLabel: 'Task',
    completedLabel: 'Completed',
    markComplete: 'Mark completed',
    edit: 'Edit',
    delete: 'Delete',
    close: 'Close',
    openMeeting: 'Join meeting',
    quickCreateTitle: 'Create event or task',
    quickEditTitle: 'Edit schedule item',
    fieldTitle: 'Title',
    fieldKind: 'Type',
    fieldSource: 'Calendar',
    fieldAllDay: 'All day / date only',
    fieldStartDate: 'Start date',
    fieldEndDate: 'End date',
    fieldStartTime: 'Start time',
    fieldEndTime: 'End time',
    fieldPriority: 'Priority',
    fieldLocation: 'Location',
    fieldMeetingUrl: 'Meeting URL',
    fieldDescription: 'Description',
    priorityLow: 'Low',
    priorityMedium: 'Medium',
    priorityHigh: 'High',
    priorityUrgent: 'Urgent',
    save: 'Save',
    cancel: 'Cancel',
    createOnDay: 'Create on this day',
    viewSwitcherLabel: 'Calendar view mode',
  },
  'es-ES': {
    today: 'Hoy',
    prev: 'Período anterior',
    next: 'Próximo período',
    create: 'Crear',
    toggleSidebar: 'Alternar barra lateral',
    searchPlaceholder: 'Buscar eventos y tareas...',
    filterAll: 'Todos',
    filterEvents: 'Eventos',
    filterTasks: 'Tareas',
    viewDay: 'Día',
    view3Day: '3 días',
    viewWeek: 'Semana',
    viewWorkWeek: 'Sem. laboral',
    viewMonth: 'Mes',
    viewAgenda: 'Agenda',
    myCalendars: 'Mis calendarios',
    showCompleted: 'Mostrar tareas completadas',
    unscheduledTasks: 'Tareas sin horario',
    noUnscheduledTasks: 'No hay tareas pendientes sin horario.',
    scheduleTask: 'Programar',
    allDay: 'Todo el día',
    moreItems: 'más',
    showLess: 'Menos',
    noAgendaItems: 'No hay eventos ni tareas en este período.',
    overdue: 'Atrasada',
    eventLabel: 'Evento',
    taskLabel: 'Tarea',
    completedLabel: 'Completada',
    markComplete: 'Marcar completada',
    edit: 'Editar',
    delete: 'Eliminar',
    close: 'Cerrar',
    openMeeting: 'Unirse a la reunión',
    quickCreateTitle: 'Nuevo evento o tarea',
    quickEditTitle: 'Editar elemento',
    fieldTitle: 'Título',
    fieldKind: 'Tipo',
    fieldSource: 'Calendario',
    fieldAllDay: 'Todo el día / solo fecha',
    fieldStartDate: 'Fecha de inicio',
    fieldEndDate: 'Fecha de fin',
    fieldStartTime: 'Hora de inicio',
    fieldEndTime: 'Hora de fin',
    fieldPriority: 'Prioridad',
    fieldLocation: 'Ubicación',
    fieldMeetingUrl: 'Enlace de reunión',
    fieldDescription: 'Descripción',
    priorityLow: 'Baja',
    priorityMedium: 'Media',
    priorityHigh: 'Alta',
    priorityUrgent: 'Urgente',
    save: 'Guardar',
    cancel: 'Cancelar',
    createOnDay: 'Crear en este día',
    viewSwitcherLabel: 'Modo de vista',
  },
};

const booleanAttrConverter = {
  fromAttribute(value: string | null): boolean {
    if (value === null) return false;
    return value.trim().toLowerCase() !== 'false';
  },
};

const optionalNumberConverter = {
  fromAttribute(value: string | null): number | undefined {
    if (value === null || value.trim() === '') return undefined;
    const num = Number(value);
    return Number.isFinite(num) ? num : undefined;
  },
};

interface QuickDialogDraft {
  id: string;
  kind: 'event' | 'task';
  title: string;
  calendarId: string;
  allDay: boolean;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  priority: FzlCalendarPriority;
  completed: boolean;
  location: string;
  meetingUrl: string;
  description: string;
}

const HOURS = Array.from({ length: 24 }, (_, h) => h);

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function minutesToTimeInput(minutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(minutes)));
  return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
}

/**
 * Google Calendar–style Composite Scheduling Widget (`<fzl-calendar>`).
 *
 * Unifies **Events** (meetings, multi-day spans, location/meeting URLs) and
 * **Tasks** (checkable due-date tasks, hourly timeboxed blocks, and an Unscheduled Tasks backlog)
 * for `fzl-tasktodayapp` and any host application.
 *
 * Supports Day, 3-Day, Week, Work-Week, Month, and Agenda views, overlapping column layout,
 * multi-day spanning tracks, reactive `FzlStore` binding, i18n (`pt-BR`, `en-US`, `es-ES`),
 * quick-view popover, and an overrideable Quick Create/Edit dialog.
 *
 * @customElement fzl-calendar
 * @tag fzl-calendar
 *
 * @fires {CustomEvent<{ item: FzlCalendarItem }>} fzl-calendar-item-click - Dispatched when clicking an event or task
 * @fires {CustomEvent<{ date: string; start?: string; end?: string; allDay: boolean }>} fzl-calendar-slot-select - Dispatched when clicking an empty slot or month day
 * @fires {CustomEvent<{ date?: string; start?: string; end?: string; allDay?: boolean; kind?: 'event' | 'task' }>} fzl-calendar-create-request - Cancelable event before opening Quick Create dialog
 * @fires {CustomEvent<{ item: FzlCalendarItem }>} fzl-calendar-edit-request - Cancelable event before opening Quick Edit dialog
 * @fires {CustomEvent<{ item: FzlCalendarItem; date: string }>} fzl-calendar-schedule-request - Cancelable event before scheduling an unscheduled task
 * @fires {CustomEvent<{ item: FzlCalendarItem }>} fzl-calendar-delete-request - Cancelable event before deleting an item
 * @fires {CustomEvent<{ item: FzlCalendarItem; isNew: boolean }>} fzl-calendar-item-save - Dispatched after creating or updating an item
 * @fires {CustomEvent<{ item: FzlCalendarItem }>} fzl-calendar-item-delete - Dispatched after deleting an item
 * @fires {CustomEvent<{ item: FzlCalendarItem; completed: boolean }>} fzl-calendar-task-toggle - Dispatched when toggling a task completion checkbox
 * @fires {CustomEvent<{ view: string; rangeStart: string; rangeEnd: string }>} fzl-calendar-view-change - Dispatched when changing calendar view mode
 * @fires {CustomEvent<{ date: string; rangeStart: string; rangeEnd: string }>} fzl-calendar-date-change - Dispatched when navigating dates
 * @fires {CustomEvent<{ kindFilter: string; hiddenSourceIds: string[]; showCompletedTasks: boolean; searchQuery: string }>} fzl-calendar-filter-change - Dispatched when filters change
 *
 * @slot toolbar-end - Extra controls aligned at the end of the top toolbar
 * @slot sidebar-footer - Custom content below the sidebar lists
 * @slot empty-state - Custom empty placeholder in Agenda view
 *
 * @csspart container - Outer calendar shell
 * @csspart toolbar - Top navigation and view-switcher bar
 * @csspart sidebar - Left sidebar containing mini-calendar, source filters, and unscheduled tasks
 * @csspart mini-calendar - Embedded `<fzl-mini-calendar>` element
 * @csspart time-grid - Day / 3-Day / Week / Work-Week hourly time grid
 * @csspart month-grid - Month 7-column matrix view
 * @csspart agenda-list - Agenda timeline list view
 * @csspart event-block - Rendered event card inside any view
 * @csspart task-item - Rendered task card/pill inside any view
 * @csspart now-line - Current-time horizontal indicator bar
 * @csspart popover - Item quick-view / day overflow popover dialog
 */
export class FzlCalendar extends FzlWidgetMixin(LitElement) {
  static override styles = [
    unsafeCSS(fzlDesignTokensCss),
    css`
      :host {
        display: flex;
        flex-direction: column;
        width: 100%;
        min-height: 540px;
        height: 100%;
        background: var(--_fzl-color-surface, #ffffff);
        border: 1px solid var(--_fzl-color-border, #cbd5e1);
        border-radius: var(--_fzl-radius-lg, 12px);
        box-shadow: var(--_fzl-shadow-sm, 0 1px 3px rgba(0, 0, 0, 0.06));
        color: var(--_fzl-color-text, #0f172a);
        font-family: var(--_fzl-font-family, system-ui, -apple-system, sans-serif);
        overflow: hidden;
        box-sizing: border-box;
        position: relative;
      }

      *,
      *::before,
      *::after {
        box-sizing: border-box;
      }

      .cal-shell {
        display: flex;
        flex-direction: column;
        width: 100%;
        height: 100%;
        min-height: inherit;
        position: relative;
      }

      /* Top Toolbar */
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 14px;
        background: var(--_fzl-color-surface, #ffffff);
        border-bottom: 1px solid var(--_fzl-color-border, #e2e8f0);
      }

      .toolbar-left,
      .toolbar-center,
      .toolbar-right {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }

      .toolbar-title {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 600;
        text-transform: capitalize;
        min-width: 150px;
      }

      .btn {
        appearance: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        min-height: 34px;
        padding: 6px 12px;
        border-radius: var(--_fzl-radius-md, 8px);
        border: 1px solid var(--_fzl-color-border, #cbd5e1);
        background: var(--_fzl-color-surface, #ffffff);
        color: var(--_fzl-color-text, #0f172a);
        font-family: inherit;
        font-size: 0.82rem;
        font-weight: 500;
        cursor: pointer;
        transition: background-color 0.15s ease, border-color 0.15s ease;
      }

      .btn:hover {
        background: var(--_fzl-color-surface-hover, #f1f5f9);
      }

      .btn:focus-visible,
      .chip-btn:focus-visible,
      .view-btn:focus-visible,
      .slot-btn:focus-visible {
        outline: 2px solid var(--_fzl-color-primary, #0284c7);
        outline-offset: 1px;
      }

      .btn-icon {
        width: 34px;
        padding: 0;
      }

      .btn-primary {
        background: var(--_fzl-color-primary, #0284c7);
        border-color: var(--_fzl-color-primary, #0284c7);
        color: #ffffff;
        font-weight: 600;
      }

      .btn-primary:hover {
        filter: brightness(0.94);
        background: var(--_fzl-color-primary, #0284c7);
      }

      .btn-danger {
        color: #dc2626;
        border-color: #fecaca;
      }

      .btn-danger:hover {
        background: #fef2f2;
      }

      .segmented {
        display: inline-flex;
        align-items: center;
        background: var(--_fzl-color-surface-hover, #f1f5f9);
        padding: 2px;
        border-radius: 8px;
        border: 1px solid var(--_fzl-color-border, #e2e8f0);
      }

      .view-btn,
      .chip-btn {
        appearance: none;
        border: none;
        background: transparent;
        color: var(--_fzl-color-text-muted, #475569);
        font-family: inherit;
        font-size: 0.78rem;
        font-weight: 500;
        padding: 5px 9px;
        border-radius: 6px;
        cursor: pointer;
        white-space: nowrap;
      }

      .view-btn.active,
      .chip-btn.active {
        background: var(--_fzl-color-surface, #ffffff);
        color: var(--_fzl-color-primary, #0284c7);
        font-weight: 600;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
      }

      .search-input {
        min-height: 34px;
        padding: 5px 10px;
        border-radius: 8px;
        border: 1px solid var(--_fzl-color-border, #cbd5e1);
        background: var(--_fzl-color-surface, #ffffff);
        color: inherit;
        font-family: inherit;
        font-size: 0.82rem;
        width: 185px;
      }

      /* Main Workspace Body */
      .body {
        display: flex;
        flex: 1 1 auto;
        min-height: 0;
        overflow: hidden;
      }

      .sidebar {
        width: 268px;
        flex: 0 0 268px;
        border-inline-end: 1px solid var(--_fzl-color-border, #e2e8f0);
        background: color-mix(in srgb, var(--_fzl-color-surface-hover, #f8fafc) 55%, var(--_fzl-color-surface, #ffffff));
        padding: 12px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .sidebar-section {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .sidebar-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 0.74rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--_fzl-color-text-muted, #64748b);
      }

      .badge-count {
        background: var(--_fzl-color-surface-hover, #e2e8f0);
        color: var(--_fzl-color-text, #0f172a);
        border-radius: 999px;
        padding: 1px 7px;
        font-size: 0.7rem;
        font-weight: 600;
      }

      .source-list {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .source-row {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.82rem;
        cursor: pointer;
        padding: 3px 4px;
        border-radius: 6px;
      }

      .source-row:hover {
        background: var(--_fzl-color-surface-hover, #f1f5f9);
      }

      .source-swatch {
        width: 10px;
        height: 10px;
        border-radius: 3px;
        flex: 0 0 10px;
      }

      .backlog-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .backlog-card {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 8px;
        border-radius: 8px;
        border: 1px solid var(--_fzl-color-border, #e2e8f0);
        background: var(--_fzl-color-surface, #ffffff);
        font-size: 0.78rem;
      }

      .backlog-card.completed .backlog-title {
        text-decoration: line-through;
        opacity: 0.6;
      }

      .backlog-title {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        cursor: pointer;
        font-weight: 500;
      }

      .priority-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        flex: 0 0 7px;
      }

      .priority-low { background: #64748b; }
      .priority-medium { background: #0284c7; }
      .priority-high { background: #d97706; }
      .priority-urgent { background: #dc2626; }

      .schedule-btn {
        appearance: none;
        border: 1px solid var(--_fzl-color-border, #cbd5e1);
        background: transparent;
        color: var(--_fzl-color-primary, #0284c7);
        font-family: inherit;
        font-size: 0.7rem;
        font-weight: 600;
        padding: 2px 6px;
        border-radius: 6px;
        cursor: pointer;
        flex-shrink: 0;
      }

      .schedule-btn:hover {
        background: color-mix(in srgb, var(--_fzl-color-primary, #0284c7) 10%, transparent);
      }

      .empty-hint {
        margin: 0;
        font-size: 0.78rem;
        color: var(--_fzl-color-text-muted, #64748b);
      }

      /* Main Viewport */
      .viewport {
        flex: 1 1 auto;
        min-width: 0;
        min-height: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        background: var(--_fzl-color-surface, #ffffff);
      }

      /* Time Grid View */
      .time-grid {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
        overflow: hidden;
      }

      .tg-header-row {
        display: grid;
        grid-template-columns: 58px minmax(0, 1fr);
        border-bottom: 1px solid var(--_fzl-color-border, #e2e8f0);
        background: var(--_fzl-color-surface, #ffffff);
      }

      .tg-gutter-head {
        display: flex;
        align-items: flex-end;
        justify-content: center;
        padding: 6px 4px;
        font-size: 0.68rem;
        font-weight: 600;
        color: var(--_fzl-color-text-muted, #64748b);
        border-inline-end: 1px solid var(--_fzl-color-border, #e2e8f0);
      }

      .tg-days-head {
        display: grid;
      }

      .tg-day-head {
        appearance: none;
        border: none;
        border-inline-end: 1px solid var(--_fzl-color-border, #e2e8f0);
        background: transparent;
        color: inherit;
        font-family: inherit;
        padding: 8px 4px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 3px;
        cursor: pointer;
      }

      .tg-day-head:last-child {
        border-inline-end: none;
      }

      .tg-day-head:hover {
        background: var(--_fzl-color-surface-hover, #f8fafc);
      }

      .tg-weekday {
        font-size: 0.7rem;
        text-transform: uppercase;
        font-weight: 600;
        color: var(--_fzl-color-text-muted, #64748b);
      }

      .tg-day-num {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 0.95rem;
        font-weight: 600;
      }

      .tg-day-head.today .tg-weekday {
        color: var(--_fzl-color-primary, #0284c7);
      }

      .tg-day-head.today .tg-day-num {
        background: var(--_fzl-color-primary, #0284c7);
        color: #ffffff;
      }

      /* All-Day & Due Tasks Strip */
      .allday-row {
        display: grid;
        grid-template-columns: 58px minmax(0, 1fr);
        border-bottom: 1px solid var(--_fzl-color-border, #e2e8f0);
        background: color-mix(in srgb, var(--_fzl-color-surface-hover, #f8fafc) 50%, var(--_fzl-color-surface, #ffffff));
      }

      .allday-label {
        font-size: 0.68rem;
        color: var(--_fzl-color-text-muted, #64748b);
        padding: 6px 4px;
        text-align: center;
        border-inline-end: 1px solid var(--_fzl-color-border, #e2e8f0);
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .allday-tracks {
        padding: 4px 2px;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }

      .span-track {
        display: grid;
        gap: 2px;
        align-items: center;
      }

      .span-pill {
        display: flex;
        align-items: center;
        gap: 5px;
        min-height: 22px;
        padding: 2px 7px;
        border-radius: 5px;
        font-size: 0.74rem;
        font-weight: 500;
        color: #ffffff;
        cursor: pointer;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        border: 1px solid transparent;
      }

      .span-pill.is-task {
        background: var(--_fzl-color-surface, #ffffff);
        color: var(--_fzl-color-text, #0f172a);
        border-color: var(--_cal-accent, #0f766e);
        border-inline-start-width: 4px;
      }

      .span-pill.completed .pill-title {
        text-decoration: line-through;
        opacity: 0.6;
      }

      .pill-title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        flex: 1 1 auto;
      }

      .more-btn {
        appearance: none;
        border: none;
        background: transparent;
        color: var(--_fzl-color-primary, #0284c7);
        font-family: inherit;
        font-size: 0.72rem;
        font-weight: 600;
        padding: 2px 6px;
        cursor: pointer;
        text-align: start;
      }

      /* Scrollable Hour Body */
      .tg-scroll {
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
      }

      .tg-body {
        display: grid;
        grid-template-columns: 58px minmax(0, 1fr);
        position: relative;
      }

      .tg-gutter {
        border-inline-end: 1px solid var(--_fzl-color-border, #e2e8f0);
        position: relative;
      }

      .tg-hour-label {
        position: relative;
        font-size: 0.68rem;
        color: var(--_fzl-color-text-muted, #64748b);
        text-align: end;
        padding-inline-end: 6px;
        padding-top: 2px;
      }

      .tg-columns {
        display: grid;
        position: relative;
      }

      .tg-day-col {
        position: relative;
        border-inline-end: 1px solid var(--_fzl-color-border, #e2e8f0);
      }

      .tg-day-col:last-child {
        border-inline-end: none;
      }

      .slot-btn {
        appearance: none;
        display: block;
        width: 100%;
        border: none;
        border-bottom: 1px solid color-mix(in srgb, var(--_fzl-color-border, #e2e8f0) 65%, transparent);
        background: transparent;
        padding: 0;
        cursor: pointer;
      }

      .slot-btn.off-hours {
        background: color-mix(in srgb, var(--_fzl-color-surface-hover, #f8fafc) 60%, transparent);
      }

      .slot-btn:hover {
        background: color-mix(in srgb, var(--_fzl-color-primary, #0284c7) 7%, transparent);
      }

      .events-layer {
        position: absolute;
        inset: 0 2px;
        pointer-events: none;
      }

      .timed-item {
        position: absolute;
        pointer-events: auto;
        border-radius: 6px;
        padding: 4px 6px;
        overflow: hidden;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        gap: 2px;
        font-size: 0.74rem;
        line-height: 1.25;
        border: 1px solid rgba(255, 255, 255, 0.45);
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.14);
        transition: filter 0.12s ease, transform 0.12s ease;
      }

      .timed-item:hover {
        filter: brightness(0.96);
        z-index: 4;
      }

      .timed-item.kind-event {
        background: color-mix(in srgb, var(--_cal-accent, #0284c7) 18%, #ffffff);
        color: #0f172a;
        border-inline-start: 4px solid var(--_cal-accent, #0284c7);
      }

      .timed-item.kind-task {
        background: color-mix(in srgb, var(--_cal-accent, #0f766e) 14%, #ffffff);
        color: #0f172a;
        border-inline-start: 4px dashed var(--_cal-accent, #0f766e);
      }

      .timed-item.completed .timed-title {
        text-decoration: line-through;
        opacity: 0.6;
      }

      .timed-top {
        display: flex;
        align-items: center;
        gap: 4px;
        font-weight: 600;
      }

      .timed-title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .timed-meta {
        font-size: 0.68rem;
        color: #475569;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .now-line {
        position: absolute;
        left: 0;
        right: 0;
        height: 2px;
        background: #ef4444;
        z-index: 5;
        pointer-events: none;
      }

      .now-line::before {
        content: '';
        position: absolute;
        inset-inline-start: -4px;
        top: -3px;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #ef4444;
      }

      /* Month View */
      .month-grid {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
      }

      .month-weekdays {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        border-bottom: 1px solid var(--_fzl-color-border, #e2e8f0);
        background: var(--_fzl-color-surface, #ffffff);
      }

      .month-weekday {
        text-align: center;
        padding: 8px 4px;
        font-size: 0.74rem;
        font-weight: 600;
        text-transform: uppercase;
        color: var(--_fzl-color-text-muted, #64748b);
        border-inline-end: 1px solid var(--_fzl-color-border, #e2e8f0);
      }

      .month-weekday:last-child {
        border-inline-end: none;
      }

      .month-weeks {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
      }

      .month-week-row {
        position: relative;
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        min-height: 112px;
        flex: 1 1 0;
        border-bottom: 1px solid var(--_fzl-color-border, #e2e8f0);
      }

      .month-week-row:last-child {
        border-bottom: none;
      }

      .month-day-bg {
        border-inline-end: 1px solid var(--_fzl-color-border, #e2e8f0);
        padding: 4px 6px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        cursor: pointer;
        min-width: 0;
      }

      .month-day-bg:last-of-type {
        border-inline-end: none;
      }

      .month-day-bg:hover {
        background: color-mix(in srgb, var(--_fzl-color-surface-hover, #f8fafc) 75%, transparent);
      }

      .month-day-bg.outside {
        background: color-mix(in srgb, var(--_fzl-color-surface-hover, #f8fafc) 70%, transparent);
        color: var(--_fzl-color-text-muted, #94a3b8);
      }

      .month-day-num {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        font-size: 0.78rem;
        font-weight: 600;
      }

      .month-day-bg.today .month-day-num {
        background: var(--_fzl-color-primary, #0284c7);
        color: #ffffff;
      }

      .month-events-overlay {
        position: absolute;
        top: 30px;
        left: 2px;
        right: 2px;
        display: flex;
        flex-direction: column;
        gap: 3px;
        pointer-events: none;
      }

      .month-events-overlay .span-track > * {
        pointer-events: auto;
      }

      /* Agenda View */
      .agenda-list {
        flex: 1 1 auto;
        overflow-y: auto;
        padding: 16px 20px;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .agenda-group {
        display: flex;
        flex-direction: column;
        gap: 8px;
        border-bottom: 1px solid var(--_fzl-color-border, #e2e8f0);
        padding-bottom: 12px;
      }

      .agenda-day-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.9rem;
        font-weight: 700;
        text-transform: capitalize;
      }

      .agenda-day-badge {
        font-size: 0.7rem;
        padding: 2px 7px;
        border-radius: 999px;
        background: var(--_fzl-color-primary, #0284c7);
        color: #ffffff;
      }

      .agenda-item-row {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 12px;
        border-radius: 8px;
        border: 1px solid var(--_fzl-color-border, #e2e8f0);
        border-inline-start: 4px solid var(--_cal-accent, #0284c7);
        background: var(--_fzl-color-surface, #ffffff);
        cursor: pointer;
      }

      .agenda-item-row:hover {
        background: var(--_fzl-color-surface-hover, #f8fafc);
      }

      .agenda-item-row.completed .agenda-item-title {
        text-decoration: line-through;
        opacity: 0.6;
      }

      .agenda-time {
        min-width: 110px;
        font-size: 0.78rem;
        color: var(--_fzl-color-text-muted, #64748b);
        font-weight: 500;
      }

      .agenda-item-main {
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .agenda-item-title {
        font-size: 0.88rem;
        font-weight: 600;
      }

      .agenda-item-sub {
        font-size: 0.76rem;
        color: var(--_fzl-color-text-muted, #64748b);
      }

      .kind-badge {
        font-size: 0.68rem;
        font-weight: 600;
        padding: 2px 7px;
        border-radius: 999px;
        background: var(--_fzl-color-surface-hover, #f1f5f9);
        color: var(--_fzl-color-text-muted, #475569);
      }

      /* Quick-View Popover & Modal Dialog */
      .overlay-backdrop {
        position: absolute;
        inset: 0;
        background: rgba(15, 23, 42, 0.36);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        z-index: 20;
      }

      .dialog-card {
        width: 100%;
        max-width: 440px;
        max-height: 90%;
        overflow-y: auto;
        background: var(--_fzl-color-surface, #ffffff);
        color: var(--_fzl-color-text, #0f172a);
        border: 1px solid var(--_fzl-color-border, #cbd5e1);
        border-radius: 12px;
        box-shadow: 0 12px 32px rgba(15, 23, 42, 0.22);
        padding: 16px 18px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .dialog-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
      }

      .dialog-head h3 {
        margin: 0;
        font-size: 1rem;
        font-weight: 600;
      }

      .dialog-meta {
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 0.84rem;
        color: var(--_fzl-color-text-muted, #475569);
      }

      .dialog-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 8px;
        padding-top: 8px;
        border-top: 1px solid var(--_fzl-color-border, #e2e8f0);
      }

      .form-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }

      .form-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: 0.8rem;
      }

      .form-field.full {
        grid-column: 1 / -1;
      }

      .form-field input,
      .form-field select,
      .form-field textarea {
        width: 100%;
        padding: 7px 9px;
        border-radius: 6px;
        border: 1px solid var(--_fzl-color-border, #cbd5e1);
        background: var(--_fzl-color-surface, #ffffff);
        color: inherit;
        font-family: inherit;
        font-size: 0.84rem;
      }

      .checkbox-inline {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        font-size: 0.82rem;
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
      }

      @media (max-width: 780px) {
        .body {
          flex-direction: column;
        }
        .sidebar {
          width: 100%;
          flex: 0 0 auto;
          max-height: 300px;
          border-inline-end: none;
          border-bottom: 1px solid var(--_fzl-color-border, #e2e8f0);
        }
        .search-input {
          width: 100%;
        }
        .btn,
        .view-btn,
        .chip-btn {
          min-height: 40px;
        }
      }
    `,
  ];

  private readonly _locale = new FzlLocaleController(this, { dictionary: CALENDAR_LOCALE });
  readonly controller = new FzlCalendarController(this);

  /** Active view mode (`'day' | '3day' | 'week' | 'workweek' | 'month' | 'agenda'`). */
  @property({ type: String, reflect: true })
  view: 'day' | '3day' | 'week' | 'workweek' | 'month' | 'agenda' = 'week';

  /** Anchor date (`YYYY-MM-DD`). Defaults to today. */
  @property({ type: String, reflect: true })
  date = todayDateKey();

  /** Items array (events and tasks) or JSON string. */
  @property({
    converter: { fromAttribute: (val) => parseCalendarItems(val) },
  })
  items: FzlCalendarItem[] = [];

  /** Calendar/category sources array or JSON string. */
  @property({
    converter: { fromAttribute: (val) => parseCalendarSources(val) },
  })
  sources: FzlCalendarSource[] = [...DEFAULT_CALENDAR_SOURCES];

  /** Optional reactive `FzlStore<FzlCalendarItem>` (`store.observe()`). */
  @property({ attribute: false })
  store: FzlStore<FzlCalendarItem> | null = null;

  /** First day of week override (`0` = Sun, `1` = Mon, `6` = Sat). */
  @property({ converter: optionalNumberConverter, attribute: 'first-day-of-week' })
  firstDayOfWeek: number | undefined = undefined;

  /** Hour row height in pixels for Day/Week time grid. */
  @property({ type: Number, attribute: 'hour-height' })
  hourHeight = 48;

  /** Working day start hour (`0..23`) shaded differently from off-hours. */
  @property({ type: Number, attribute: 'workday-start' })
  workdayStart = 8;

  /** Working day end hour (`1..24`). */
  @property({ type: Number, attribute: 'workday-end' })
  workdayEnd = 18;

  /** Shows left sidebar with mini-calendar, source filters, and unscheduled tasks. */
  @property({ type: Boolean, converter: booleanAttrConverter, attribute: 'show-sidebar' })
  showSidebar = true;

  /** Shows collapsible Unscheduled Tasks backlog panel inside sidebar. */
  @property({ type: Boolean, converter: booleanAttrConverter, attribute: 'show-unscheduled-tasks' })
  showUnscheduledTasks = true;

  /** Includes completed tasks (`completed: true`) in views & backlog. */
  @property({ type: Boolean, converter: booleanAttrConverter, attribute: 'show-completed-tasks' })
  showCompletedTasks = true;

  /** Active entity filter (`'all' | 'event' | 'task'`). */
  @property({ type: String, attribute: 'kind-filter', reflect: true })
  kindFilter: 'all' | 'event' | 'task' = 'all';

  /** Enables interactive create, edit, delete, and task completion actions. */
  @property({ type: Boolean, converter: booleanAttrConverter })
  editable = true;

  /** Disables built-in Quick Create/Edit dialog so host apps always handle modals themselves. */
  @property({ type: Boolean, converter: booleanAttrConverter, attribute: 'no-quick-dialog' })
  noQuickDialog = false;

  @state()
  private _searchQuery = '';

  @state()
  private _selectedItemId: string | null = null;

  @state()
  private _overflowDayKey: string | null = null;

  @state()
  private _allDayExpanded = false;

  @state()
  private _quickDraft: QuickDialogDraft | null = null;

  @state()
  private _liveAnnouncement = '';

  @state()
  private _nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  private _nowTimer: number | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
    this._syncControllerFromProps();
    if (typeof window !== 'undefined') {
      this._nowTimer = window.setInterval(() => {
        const d = new Date();
        this._nowMinutes = d.getHours() * 60 + d.getMinutes();
      }, 60_000);
    }
  }

  override disconnectedCallback(): void {
    if (this._nowTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this._nowTimer);
      this._nowTimer = null;
    }
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this._syncControllerFromProps(changed);
  }

  private _syncControllerFromProps(changed?: PropertyValues): void {
    this.controller.setLocale(this._locale.locale, false);
    this.controller.firstDayOfWeek = this.firstDayOfWeek;

    if (!changed || changed.has('view')) {
      this.controller.view = this.view;
    }
    if (!changed || changed.has('date')) {
      if (parseLocalDateKey(this.date)) {
        this.controller.anchorDate = this.date;
      }
    }
    if (!changed || changed.has('kindFilter')) {
      this.controller.kindFilter = this.kindFilter;
    }
    if (!changed || changed.has('showCompletedTasks')) {
      this.controller.showCompletedTasks = this.showCompletedTasks;
    }
    if (!changed || changed.has('sources')) {
      this.controller.setSources(this.sources, false);
    }
    if (!changed || changed.has('items')) {
      this.controller.setItems(this.items, false);
    }
    if (!changed || changed.has('store')) {
      if (this.store !== this.controller.store) {
        this.controller.bindStore(this.store, false);
      }
    }
  }

  private _emit(name: string, detail: Record<string, unknown>, cancelable = false): boolean {
    const ev = new CustomEvent(name, {
      detail,
      bubbles: true,
      composed: true,
      cancelable,
    });
    return this.dispatchEvent(ev);
  }

  /** Navigates to today's date. */
  today(): void {
    this.controller.today();
    this._syncDatePropAndNotify();
  }

  /** Navigates to the previous period for the active view. */
  prev(): void {
    this.controller.prev();
    this._syncDatePropAndNotify();
  }

  /** Navigates to the next period for the active view. */
  next(): void {
    this.controller.next();
    this._syncDatePropAndNotify();
  }

  /** Navigates to a specific `YYYY-MM-DD` date. */
  goToDate(dateKey: string): void {
    if (!parseLocalDateKey(dateKey)) return;
    this.controller.goToDate(dateKey);
    this._syncDatePropAndNotify();
  }

  private _syncDatePropAndNotify(): void {
    this.date = this.controller.anchorDate;
    const info = this.controller.getVisibleDaysInfo();
    this._liveAnnouncement = formatRangeTitle(this.date, this.view, info.days, this._locale.locale);
    this._emit('fzl-calendar-date-change', {
      date: this.date,
      rangeStart: info.rangeStart,
      rangeEnd: info.rangeEnd,
    });
  }

  private _changeView(nextView: 'day' | '3day' | 'week' | 'workweek' | 'month' | 'agenda'): void {
    if (this.view === nextView) return;
    this.view = nextView;
    this.controller.setView(nextView);
    const info = this.controller.getVisibleDaysInfo();
    this._emit('fzl-calendar-view-change', {
      view: nextView,
      rangeStart: info.rangeStart,
      rangeEnd: info.rangeEnd,
    });
  }

  private _emitFilterChange(): void {
    this._emit('fzl-calendar-filter-change', {
      kindFilter: this.controller.kindFilter,
      hiddenSourceIds: Array.from(this.controller.hiddenSourceIds),
      showCompletedTasks: this.controller.showCompletedTasks,
      searchQuery: this.controller.searchQuery,
    });
  }

  private _handleKindFilter(kind: 'all' | 'event' | 'task'): void {
    this.kindFilter = kind;
    this.controller.setKindFilter(kind);
    this._emitFilterChange();
  }

  private _handleToggleSource(sourceId: string): void {
    this.controller.toggleSource(sourceId);
    this._emitFilterChange();
    this.requestUpdate();
  }

  private _handleSearchInput(e: Event): void {
    const val = (e.target as HTMLInputElement).value;
    this._searchQuery = val;
    this.controller.setSearchQuery(val);
    this._emitFilterChange();
  }

  private _handleToggleCompletedFilter(e: Event): void {
    const checked = (e.target as HTMLInputElement).checked;
    this.showCompletedTasks = checked;
    this.controller.setShowCompletedTasks(checked);
    this._emitFilterChange();
  }

  private _handleTaskCheckbox(e: Event, item: FzlCalendarItem): void {
    e.stopPropagation();
    if (!this.editable || item.readOnly) return;
    const updated = this.controller.toggleTaskCompletion(item.id);
    if (!updated) return;
    if (!this.store) {
      this.items = this.controller.allItems;
    }
    this._liveAnnouncement = `${updated.title} — ${
      updated.completed ? this._locale.t('completedLabel') : this._locale.t('taskLabel')
    }`;
    this._emit('fzl-calendar-task-toggle', {
      item: updated,
      completed: Boolean(updated.completed),
    });
  }

  private _openItemDetails(e: Event, item: FzlCalendarItem): void {
    e.stopPropagation();
    this._overflowDayKey = null;
    this._selectedItemId = item.id;
    this._emit('fzl-calendar-item-click', { item });
  }

  private _requestCreate(opts: {
    date?: string;
    hour?: number;
    allDay?: boolean;
    kind?: 'event' | 'task';
  } = {}): void {
    const baseDate = opts.date || this.controller.anchorDate || todayDateKey();
    const isAllDay = Boolean(opts.allDay);
    const startHour = opts.hour ?? 9;
    const startStr = isAllDay ? baseDate : `${baseDate}T${pad2(startHour)}:00`;
    const endStr = isAllDay ? baseDate : `${baseDate}T${pad2((startHour + 1) % 24)}:00`;

    this._emit('fzl-calendar-slot-select', {
      date: baseDate,
      start: startStr,
      end: endStr,
      allDay: isAllDay,
    });

    if (!this.editable) return;

    const shouldOpenBuiltIn = this._emit(
      'fzl-calendar-create-request',
      {
        date: baseDate,
        start: startStr,
        end: endStr,
        allDay: isAllDay,
        kind: opts.kind ?? 'event',
      },
      true
    );

    if (!shouldOpenBuiltIn || this.noQuickDialog) return;

    const defaultSource = this.controller.sources[0]?.id ?? 'work';
    this._quickDraft = {
      id: '',
      kind: opts.kind ?? 'event',
      title: '',
      calendarId: defaultSource,
      allDay: isAllDay,
      startDate: baseDate,
      endDate: baseDate,
      startTime: minutesToTimeInput(startHour * 60),
      endTime: minutesToTimeInput(Math.min(23 * 60 + 45, (startHour + 1) * 60)),
      priority: 'medium',
      completed: false,
      location: '',
      meetingUrl: '',
      description: '',
    };
  }

  private _requestScheduleTask(item: FzlCalendarItem): void {
    if (!this.editable) return;
    const targetDate = this.controller.anchorDate || todayDateKey();
    const shouldOpenBuiltIn = this._emit(
      'fzl-calendar-schedule-request',
      { item, date: targetDate },
      true
    );
    if (!shouldOpenBuiltIn || this.noQuickDialog) return;

    this._quickDraft = {
      id: item.id,
      kind: 'task',
      title: item.title,
      calendarId: item.calendarId || this.controller.sources[0]?.id || 'work',
      allDay: false,
      startDate: targetDate,
      endDate: targetDate,
      startTime: '09:00',
      endTime: minutesToTimeInput(9 * 60 + (item.estimatedMinutes ?? 30)),
      priority: item.priority ?? 'medium',
      completed: Boolean(item.completed),
      location: item.location ?? '',
      meetingUrl: item.meetingUrl ?? '',
      description: item.description ?? '',
    };
  }

  private _requestEdit(item: FzlCalendarItem): void {
    if (!this.editable || item.readOnly) return;
    this._selectedItemId = null;

    const shouldOpenBuiltIn = this._emit('fzl-calendar-edit-request', { item }, true);
    if (!shouldOpenBuiltIn || this.noQuickDialog) return;

    const parsedStart = parseCalendarDateTime(item.start);
    const parsedEnd = parseCalendarDateTime(item.end);
    const isAllDay = isAllDayOrDateOnlyItem(item);
    const fallbackDate = this.controller.anchorDate || todayDateKey();

    this._quickDraft = {
      id: item.id,
      kind: item.kind,
      title: item.title,
      calendarId: item.calendarId || this.controller.sources[0]?.id || 'work',
      allDay: isAllDay,
      startDate: parsedStart?.dateKey ?? fallbackDate,
      endDate: parsedEnd?.dateKey ?? parsedStart?.dateKey ?? fallbackDate,
      startTime: parsedStart && !parsedStart.dateOnly ? minutesToTimeInput(parsedStart.minutes) : '09:00',
      endTime:
        parsedEnd && !parsedEnd.dateOnly
          ? minutesToTimeInput(parsedEnd.minutes)
          : parsedStart && !parsedStart.dateOnly
            ? minutesToTimeInput(Math.min(23 * 60 + 55, parsedStart.minutes + 60))
            : '10:00',
      priority: item.priority ?? 'medium',
      completed: Boolean(item.completed),
      location: item.location ?? '',
      meetingUrl: item.meetingUrl ?? '',
      description: item.description ?? '',
    };
  }

  private _requestDelete(item: FzlCalendarItem): void {
    if (!this.editable || item.readOnly) return;
    const shouldProceed = this._emit('fzl-calendar-delete-request', { item }, true);
    if (!shouldProceed) return;

    const deleted = this.controller.deleteItem(item.id);
    if (deleted) {
      if (!this.store) {
        this.items = this.controller.allItems;
      }
      this._selectedItemId = null;
      this._emit('fzl-calendar-item-delete', { item: deleted });
    }
  }

  private _submitQuickDraft(e: Event): void {
    e.preventDefault();
    const draft = this._quickDraft;
    if (!draft || !draft.title.trim()) return;

    let start: string | undefined;
    let end: string | undefined;

    if (draft.startDate) {
      if (draft.allDay) {
        start = draft.startDate;
        end = draft.endDate >= draft.startDate ? draft.endDate : draft.startDate;
      } else {
        start = `${draft.startDate}T${draft.startTime || '09:00'}`;
        const endDate = draft.endDate >= draft.startDate ? draft.endDate : draft.startDate;
        end = `${endDate}T${draft.endTime || '10:00'}`;
        if (endDate === draft.startDate && end <= start) {
          const parsed = parseCalendarDateTime(start);
          const nextMin = Math.min(23 * 60 + 59, (parsed?.minutes ?? 540) + 30);
          end = `${endDate}T${minutesToTimeInput(nextMin)}`;
        }
      }
    }

    const result = this.controller.upsertItem({
      id: draft.id || undefined,
      kind: draft.kind,
      title: draft.title.trim(),
      calendarId: draft.calendarId,
      allDay: draft.allDay,
      start,
      end,
      priority: draft.kind === 'task' ? draft.priority : undefined,
      completed: draft.kind === 'task' ? draft.completed : undefined,
      location: draft.location.trim() || undefined,
      meetingUrl: draft.meetingUrl.trim() || undefined,
      description: draft.description.trim() || undefined,
    });

    if (!this.store) {
      this.items = this.controller.allItems;
    }

    this._quickDraft = null;
    this._emit('fzl-calendar-item-save', result);
  }

  private _onHostKeyDown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      if (e.key === 'Escape') {
        this._quickDraft = null;
        this._selectedItemId = null;
        this._overflowDayKey = null;
      }
      return;
    }

    if (e.key === 'Escape') {
      this._quickDraft = null;
      this._selectedItemId = null;
      this._overflowDayKey = null;
      return;
    }
    const lower = e.key.toLowerCase();
    if (lower === 't') this.today();
    else if (lower === 'd') this._changeView('day');
    else if (lower === 'w') this._changeView('week');
    else if (lower === 'm') this._changeView('month');
    else if (lower === 'a') this._changeView('agenda');
  }

  private _renderToolbar(rangeTitle: string) {
    const views: { id: 'day' | '3day' | 'week' | 'workweek' | 'month' | 'agenda'; label: string }[] = [
      { id: 'day', label: this._locale.t('viewDay') },
      { id: '3day', label: this._locale.t('view3Day') },
      { id: 'week', label: this._locale.t('viewWeek') },
      { id: 'workweek', label: this._locale.t('viewWorkWeek') },
      { id: 'month', label: this._locale.t('viewMonth') },
      { id: 'agenda', label: this._locale.t('viewAgenda') },
    ];

    const kinds: { id: 'all' | 'event' | 'task'; label: string }[] = [
      { id: 'all', label: this._locale.t('filterAll') },
      { id: 'event', label: this._locale.t('filterEvents') },
      { id: 'task', label: this._locale.t('filterTasks') },
    ];

    return html`
      <header part="toolbar" class="toolbar">
        <div class="toolbar-left">
          <button
            type="button"
            class="btn btn-icon"
            aria-label=${this._locale.t('toggleSidebar')}
            aria-pressed=${this.showSidebar ? 'true' : 'false'}
            title=${this._locale.t('toggleSidebar')}
            @click=${() => (this.showSidebar = !this.showSidebar)}
          >
            ☰
          </button>
          <button type="button" class="btn" @click=${this.today}>
            ${this._locale.t('today')}
          </button>
          <div style="display:inline-flex; gap:4px;">
            <button
              type="button"
              class="btn btn-icon"
              aria-label=${this._locale.t('prev')}
              title=${this._locale.t('prev')}
              @click=${this.prev}
            >
              ‹
            </button>
            <button
              type="button"
              class="btn btn-icon"
              aria-label=${this._locale.t('next')}
              title=${this._locale.t('next')}
              @click=${this.next}
            >
              ›
            </button>
          </div>
          <h2 class="toolbar-title">${rangeTitle}</h2>
        </div>

        <div class="toolbar-center">
          <div class="segmented" role="group" aria-label=${this._locale.t('filterAll')}>
            ${kinds.map(
              (k) => html`
                <button
                  type="button"
                  class="chip-btn ${this.kindFilter === k.id ? 'active' : ''}"
                  aria-pressed=${this.kindFilter === k.id ? 'true' : 'false'}
                  @click=${() => this._handleKindFilter(k.id)}
                >
                  ${k.label}
                </button>
              `
            )}
          </div>

          <input
            type="search"
            class="search-input"
            .value=${this._searchQuery}
            placeholder=${this._locale.t('searchPlaceholder')}
            aria-label=${this._locale.t('searchPlaceholder')}
            @input=${this._handleSearchInput}
          />
        </div>

        <div class="toolbar-right">
          <div
            class="segmented"
            role="tablist"
            aria-label=${this._locale.t('viewSwitcherLabel')}
          >
            ${views.map(
              (v) => html`
                <button
                  type="button"
                  role="tab"
                  class="view-btn ${this.view === v.id ? 'active' : ''}"
                  aria-selected=${this.view === v.id ? 'true' : 'false'}
                  data-view=${v.id}
                  @click=${() => this._changeView(v.id)}
                >
                  ${v.label}
                </button>
              `
            )}
          </div>

          ${this.editable
            ? html`
                <button
                  type="button"
                  class="btn btn-primary"
                  data-action="create"
                  @click=${() => this._requestCreate({ date: this.controller.anchorDate })}
                >
                  + ${this._locale.t('create')}
                </button>
              `
            : nothing}
          <slot name="toolbar-end"></slot>
        </div>
      </header>
    `;
  }

  private _renderSidebar() {
    if (!this.showSidebar) return nothing;

    const unscheduled = this.controller.getUnscheduledTasks();
    const indicators = this.controller.getDateIndicators();

    return html`
      <aside part="sidebar" class="sidebar">
        <fzl-mini-calendar
          part="mini-calendar"
          compact
          .value=${this.controller.anchorDate}
          .firstDayOfWeek=${this.firstDayOfWeek}
          .indicators=${indicators}
          @fzl-mini-calendar-select=${(e: CustomEvent<{ date: string }>) =>
            this.goToDate(e.detail.date)}
        ></fzl-mini-calendar>

        <div class="sidebar-section">
          <div class="sidebar-heading">
            <span>${this._locale.t('myCalendars')}</span>
          </div>
          <div class="source-list">
            ${this.controller.sources.map((src) => {
              const checked = this.controller.isSourceVisible(src.id);
              return html`
                <label class="source-row">
                  <input
                    type="checkbox"
                    .checked=${checked}
                    @change=${() => this._handleToggleSource(src.id)}
                  />
                  <span class="source-swatch" style="background: ${src.color}"></span>
                  <span>${src.label}</span>
                </label>
              `;
            })}
            <label class="source-row">
              <input
                type="checkbox"
                .checked=${this.showCompletedTasks}
                @change=${this._handleToggleCompletedFilter}
              />
              <span>${this._locale.t('showCompleted')}</span>
            </label>
          </div>
        </div>

        ${this.showUnscheduledTasks
          ? html`
              <div class="sidebar-section" data-section="unscheduled-tasks">
                <div class="sidebar-heading">
                  <span>${this._locale.t('unscheduledTasks')}</span>
                  <span class="badge-count">${unscheduled.length}</span>
                </div>
                ${unscheduled.length === 0
                  ? html`<p class="empty-hint">${this._locale.t('noUnscheduledTasks')}</p>`
                  : html`
                      <div class="backlog-list">
                        ${unscheduled.map(
                          (task) => html`
                            <div
                              part="task-item"
                              class="backlog-card ${task.completed ? 'completed' : ''}"
                            >
                              <input
                                type="checkbox"
                                .checked=${Boolean(task.completed)}
                                aria-label=${`${this._locale.t('markComplete')}: ${task.title}`}
                                @click=${(e: Event) => this._handleTaskCheckbox(e, task)}
                              />
                              <span
                                class="priority-dot priority-${task.priority ?? 'medium'}"
                                title=${task.priority ?? 'medium'}
                              ></span>
                              <span
                                class="backlog-title"
                                @click=${(e: Event) => this._openItemDetails(e, task)}
                              >
                                ${task.title}
                              </span>
                              ${this.editable
                                ? html`
                                    <button
                                      type="button"
                                      class="schedule-btn"
                                      @click=${() => this._requestScheduleTask(task)}
                                    >
                                      ${this._locale.t('scheduleTask')}
                                    </button>
                                  `
                                : nothing}
                            </div>
                          `
                        )}
                      </div>
                    `}
              </div>
            `
          : nothing}

        <slot name="sidebar-footer"></slot>
      </aside>
    `;
  }

  private _renderSpanSegmentPill(seg: { item: FzlCalendarItem; startCol: number; spanCols: number }) {
    const color = resolveItemColor(seg.item, this.controller.sources);
    const isTask = seg.item.kind === 'task';
    return html`
      <div
        part=${isTask ? 'task-item' : 'event-block'}
        class="span-pill ${isTask ? 'is-task' : 'is-event'} ${seg.item.completed ? 'completed' : ''}"
        style="grid-column: ${seg.startCol + 1} / span ${seg.spanCols}; --_cal-accent: ${color}; ${isTask
          ? ''
          : `background: ${color};`}"
        role="button"
        tabindex="0"
        @click=${(e: Event) => this._openItemDetails(e, seg.item)}
        @keydown=${(e: KeyboardEvent) => {
          if (e.key === 'Enter') this._openItemDetails(e, seg.item);
        }}
      >
        ${isTask
          ? html`
              <input
                type="checkbox"
                .checked=${Boolean(seg.item.completed)}
                aria-label=${`${this._locale.t('markComplete')}: ${seg.item.title}`}
                @click=${(e: Event) => this._handleTaskCheckbox(e, seg.item)}
              />
            `
          : nothing}
        <span class="pill-title">${seg.item.title}</span>
      </div>
    `;
  }

  private _renderTimeGrid(days: string[]) {
    const locale = this._locale.locale;
    const todayKey = todayDateKey();
    const hourH = Math.max(32, Math.min(96, this.hourHeight || 48));
    const totalHeight = hourH * 24;
    const allDayLayout = this.controller.getAllDayHeaderItems(days);
    const maxTracks = this._allDayExpanded ? allDayLayout.tracks.length : 3;
    const visibleTracks = allDayLayout.tracks.slice(0, maxTracks);
    const hiddenTracksCount = Math.max(0, allDayLayout.tracks.length - maxTracks);
    const nowTopPct = (this._nowMinutes / 1440) * 100;

    return html`
      <div part="time-grid" class="time-grid">
        <div class="tg-header-row">
          <div class="tg-gutter-head">
            ${Intl.DateTimeFormat().resolvedOptions().timeZone?.split('/').pop()?.replace('_', ' ') ??
            'Local'}
          </div>
          <div
            class="tg-days-head"
            style="grid-template-columns: repeat(${days.length}, minmax(0, 1fr));"
          >
            ${days.map((dayKey) => {
              const meta = formatDayHeader(dayKey, locale);
              const isToday = dayKey === todayKey;
              return html`
                <button
                  type="button"
                  class="tg-day-head ${isToday ? 'today' : ''}"
                  aria-label=${meta.fullLabel}
                  @click=${() => this.goToDate(dayKey)}
                >
                  <span class="tg-weekday">${meta.weekday}</span>
                  <span class="tg-day-num">${meta.dayNum}</span>
                </button>
              `;
            })}
          </div>
        </div>

        ${allDayLayout.allSegments.length > 0
          ? html`
              <div class="allday-row">
                <div class="allday-label">${this._locale.t('allDay')}</div>
                <div class="allday-tracks">
                  ${visibleTracks.map(
                    (track) => html`
                      <div
                        class="span-track"
                        style="grid-template-columns: repeat(${days.length}, minmax(0, 1fr));"
                      >
                        ${track.map((seg) => this._renderSpanSegmentPill(seg))}
                      </div>
                    `
                  )}
                  ${hiddenTracksCount > 0 || (this._allDayExpanded && allDayLayout.tracks.length > 3)
                    ? html`
                        <button
                          type="button"
                          class="more-btn"
                          @click=${() => (this._allDayExpanded = !this._allDayExpanded)}
                        >
                          ${this._allDayExpanded
                            ? this._locale.t('showLess')
                            : `+${hiddenTracksCount} ${this._locale.t('moreItems')}`}
                        </button>
                      `
                    : nothing}
                </div>
              </div>
            `
          : nothing}

        <div class="tg-scroll">
          <div class="tg-body" style="height: ${totalHeight}px;">
            <div class="tg-gutter">
              ${HOURS.map(
                (h) => html`
                  <div class="tg-hour-label" style="height: ${hourH}px;">
                    ${formatTimeLabel(h, locale)}
                  </div>
                `
              )}
            </div>

            <div
              class="tg-columns"
              style="grid-template-columns: repeat(${days.length}, minmax(0, 1fr));"
            >
              ${days.map((dayKey) => {
                const blocks = this.controller.getDayTimedBlocks(dayKey);
                const isToday = dayKey === todayKey;
                return html`
                  <div class="tg-day-col" data-day=${dayKey}>
                    ${HOURS.map((h) => {
                      const isOffHour = h < this.workdayStart || h >= this.workdayEnd;
                      return html`
                        <button
                          type="button"
                          class="slot-btn ${isOffHour ? 'off-hours' : ''}"
                          style="height: ${hourH}px;"
                          aria-label=${`${dayKey} ${formatTimeLabel(h, locale)}`}
                          @click=${() => this._requestCreate({ date: dayKey, hour: h })}
                        ></button>
                      `;
                    })}

                    <div class="events-layer">
                      ${isToday
                        ? html`<div part="now-line" class="now-line" style="top: ${nowTopPct}%;"></div>`
                        : nothing}
                      ${blocks.map((block) => this._renderTimedBlock(block))}
                    </div>
                  </div>
                `;
              })}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private _renderTimedBlock(block: FzlCalendarTimedBlock) {
    const { item } = block;
    const color = resolveItemColor(item, this.controller.sources);
    const widthPct = (block.colSpan / block.totalCols) * 100;
    const leftPct = (block.colIndex / block.totalCols) * 100;
    const isTask = item.kind === 'task';
    const timeRange = formatTimeRange(item, this._locale.locale);

    return html`
      <div
        part=${isTask ? 'task-item' : 'event-block'}
        class="timed-item kind-${item.kind} ${item.completed ? 'completed' : ''}"
        style="top: ${block.topPct}%; height: ${block.heightPct}%; left: ${leftPct}%; width: calc(${widthPct}% - 2px); --_cal-accent: ${color};"
        data-item-id=${item.id}
        role="button"
        tabindex="0"
        @click=${(e: Event) => this._openItemDetails(e, item)}
        @keydown=${(e: KeyboardEvent) => {
          if (e.key === 'Enter') this._openItemDetails(e, item);
        }}
      >
        <div class="timed-top">
          ${isTask
            ? html`
                <input
                  type="checkbox"
                  .checked=${Boolean(item.completed)}
                  aria-label=${`${this._locale.t('markComplete')}: ${item.title}`}
                  @click=${(e: Event) => this._handleTaskCheckbox(e, item)}
                />
              `
            : nothing}
          <span class="timed-title">${item.title}</span>
        </div>
        ${timeRange ? html`<div class="timed-meta">${timeRange}</div>` : nothing}
      </div>
    `;
  }

  private _renderMonthView() {
    const locale = this._locale.locale;
    const matrix = this.controller.getMonthMatrix();
    const anchorDate = parseLocalDateKey(this.controller.anchorDate) ?? new Date();
    const anchorMonth = anchorDate.getMonth();
    const todayKey = todayDateKey();
    const headerWeek = matrix[0] ?? [];

    return html`
      <div part="month-grid" class="month-grid">
        <div class="month-weekdays">
          ${headerWeek.map(
            (dayKey) => html`
              <div class="month-weekday">${formatWeekdayShort(dayKey, locale)}</div>
            `
          )}
        </div>

        <div class="month-weeks">
          ${matrix.map((weekRow) => {
            const layout = this.controller.getMonthWeekTracks(weekRow);
            const maxVisibleTracks = 3;
            const visibleTracks = layout.tracks.slice(0, maxVisibleTracks);
            const hiddenPerCol = weekRow.map((_, colIdx) => {
              const totalOnDay = layout.dayCounts[colIdx] ?? 0;
              const shownOnDay = visibleTracks.filter(
                (t) => t.some((s) => colIdx >= s.startCol && colIdx < s.startCol + s.spanCols)
              ).length;
              return Math.max(0, totalOnDay - shownOnDay);
            });

            return html`
              <div class="month-week-row">
                ${weekRow.map((dayKey, colIdx) => {
                  const parsed = parseLocalDateKey(dayKey)!;
                  const outside = parsed.getMonth() !== anchorMonth;
                  const isToday = dayKey === todayKey;
                  const overflowCount = hiddenPerCol[colIdx] ?? 0;

                  return html`
                    <div
                      class="month-day-bg ${outside ? 'outside' : ''} ${isToday ? 'today' : ''}"
                      data-day=${dayKey}
                      @click=${() => this._requestCreate({ date: dayKey, allDay: true })}
                    >
                      <span class="month-day-num">${parsed.getDate()}</span>
                      ${overflowCount > 0
                        ? html`
                            <button
                              type="button"
                              class="more-btn"
                              @click=${(e: Event) => {
                                e.stopPropagation();
                                this._overflowDayKey = dayKey;
                              }}
                            >
                              +${overflowCount} ${this._locale.t('moreItems')}
                            </button>
                          `
                        : nothing}
                    </div>
                  `;
                })}

                <div class="month-events-overlay">
                  ${visibleTracks.map(
                    (track) => html`
                      <div
                        class="span-track"
                        style="grid-template-columns: repeat(7, minmax(0, 1fr));"
                      >
                        ${track.map((seg) => this._renderSpanSegmentPill(seg))}
                      </div>
                    `
                  )}
                </div>
              </div>
            `;
          })}
        </div>
      </div>
    `;
  }

  private _renderAgendaView() {
    const groups = this.controller.getAgendaGroups();
    const todayKey = todayDateKey();
    const locale = this._locale.locale;

    return html`
      <div part="agenda-list" class="agenda-list">
        ${groups.length === 0
          ? html`
              <slot name="empty-state">
                <p class="empty-hint">${this._locale.t('noAgendaItems')}</p>
              </slot>
            `
          : groups.map((group) => {
              const header = formatDayHeader(group.dateKey, locale);
              const isToday = group.dateKey === todayKey;
              return html`
                <section class="agenda-group">
                  <div class="agenda-day-title">
                    <span>${header.fullLabel}</span>
                    ${isToday
                      ? html`<span class="agenda-day-badge">${this._locale.t('today')}</span>`
                      : nothing}
                  </div>
                  ${group.items.map((item) => {
                    const accent = resolveItemColor(item, this.controller.sources);
                    const isTask = item.kind === 'task';
                    const timeStr = isAllDayOrDateOnlyItem(item)
                      ? this._locale.t('allDay')
                      : formatTimeRange(item, locale);
                    const isOverdue =
                      isTask && !item.completed && group.dateKey < todayKey;
                    return html`
                      <div
                        part=${isTask ? 'task-item' : 'event-block'}
                        class="agenda-item-row ${item.completed ? 'completed' : ''}"
                        style="--_cal-accent: ${accent};"
                        @click=${(e: Event) => this._openItemDetails(e, item)}
                      >
                        ${isTask
                          ? html`
                              <input
                                type="checkbox"
                                .checked=${Boolean(item.completed)}
                                aria-label=${`${this._locale.t('markComplete')}: ${item.title}`}
                                @click=${(e: Event) => this._handleTaskCheckbox(e, item)}
                              />
                            `
                          : nothing}
                        <span class="agenda-time">${timeStr}</span>
                        <div class="agenda-item-main">
                          <span class="agenda-item-title">${item.title}</span>
                          ${item.location || item.description
                            ? html`<span class="agenda-item-sub"
                                >${item.location || item.description}</span
                              >`
                            : nothing}
                        </div>
                        ${isOverdue
                          ? html`<span class="kind-badge" style="color:#b91c1c;background:#fee2e2;"
                              >${this._locale.t('overdue')}</span
                            >`
                          : nothing}
                        <span class="kind-badge">
                          ${isTask ? this._locale.t('taskLabel') : this._locale.t('eventLabel')}
                        </span>
                      </div>
                    `;
                  })}
                </section>
              `;
            })}
      </div>
    `;
  }

  private _renderPopover() {
    if (this._overflowDayKey) {
      const dayKey = this._overflowDayKey;
      const itemsOnDay = this.controller.getFilteredItems().filter((item) => {
        const span = parseCalendarDateTime(item.start);
        if (!span) return false;
        const end = parseCalendarDateTime(item.end);
        const endKey = end ? end.dateKey : span.dateKey;
        return dayKey >= span.dateKey && dayKey <= endKey;
      });
      const meta = formatDayHeader(dayKey, this._locale.locale);

      return html`
        <div class="overlay-backdrop" @click=${() => (this._overflowDayKey = null)}>
          <div
            part="popover"
            class="dialog-card"
            role="dialog"
            aria-label=${meta.fullLabel}
            @click=${(e: Event) => e.stopPropagation()}
          >
            <div class="dialog-head">
              <h3>${meta.fullLabel}</h3>
              <button
                type="button"
                class="btn"
                @click=${() => (this._overflowDayKey = null)}
              >
                ✕
              </button>
            </div>
            <div class="backlog-list">
              ${itemsOnDay.map(
                (item) => html`
                  <div class="backlog-card ${item.completed ? 'completed' : ''}">
                    ${item.kind === 'task'
                      ? html`
                          <input
                            type="checkbox"
                            .checked=${Boolean(item.completed)}
                            aria-label=${`${this._locale.t('markComplete')}: ${item.title}`}
                            @click=${(e: Event) => this._handleTaskCheckbox(e, item)}
                          />
                        `
                      : html`<span
                          class="source-swatch"
                          style="background:${resolveItemColor(item, this.controller.sources)}"
                        ></span>`}
                    <span
                      class="backlog-title"
                      @click=${(e: Event) => this._openItemDetails(e, item)}
                    >
                      ${item.title}
                    </span>
                  </div>
                `
              )}
            </div>
            <div class="dialog-actions">
              ${this.editable
                ? html`
                    <button
                      type="button"
                      class="btn btn-primary"
                      @click=${() => {
                        this._overflowDayKey = null;
                        this._requestCreate({ date: dayKey, allDay: true });
                      }}
                    >
                      + ${this._locale.t('createOnDay')}
                    </button>
                  `
                : nothing}
              <button type="button" class="btn" @click=${() => (this._overflowDayKey = null)}>
                ${this._locale.t('close')}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (!this._selectedItemId) return nothing;
    const item = this.controller.getItemById(this._selectedItemId);
    if (!item) return nothing;

    const src = this.controller.sources.find((s) => s.id === item.calendarId);
    const accent = resolveItemColor(item, this.controller.sources);
    const timeText = isAllDayOrDateOnlyItem(item)
      ? `${item.start ?? ''} (${this._locale.t('allDay')})`
      : `${item.start ?? ''} ${formatTimeRange(item, this._locale.locale)}`;

    return html`
      <div class="overlay-backdrop" @click=${() => (this._selectedItemId = null)}>
        <div
          part="popover"
          class="dialog-card"
          role="dialog"
          aria-label=${item.title}
          @click=${(e: Event) => e.stopPropagation()}
        >
          <div class="dialog-head">
            <div style="display:flex; align-items:center; gap:8px;">
              <span class="source-swatch" style="background:${accent};"></span>
              <h3>${item.title}</h3>
            </div>
            <span class="kind-badge">
              ${item.kind === 'task' ? this._locale.t('taskLabel') : this._locale.t('eventLabel')}
            </span>
          </div>

          <div class="dialog-meta">
            ${timeText ? html`<div>🕒 ${timeText}</div>` : nothing}
            ${src ? html`<div>📅 ${src.label}</div>` : nothing}
            ${item.location ? html`<div>📍 ${item.location}</div>` : nothing}
            ${item.meetingUrl
              ? html`<div>
                  🔗
                  <a href=${item.meetingUrl} target="_blank" rel="noopener noreferrer">
                    ${this._locale.t('openMeeting')}
                  </a>
                </div>`
              : nothing}
            ${item.kind === 'task'
              ? html`
                  <label class="checkbox-inline">
                    <input
                      type="checkbox"
                      .checked=${Boolean(item.completed)}
                      @click=${(e: Event) => this._handleTaskCheckbox(e, item)}
                    />
                    <span>${this._locale.t('completedLabel')}</span>
                  </label>
                `
              : nothing}
            ${item.description ? html`<p style="margin:4px 0 0;">${item.description}</p>` : nothing}
          </div>

          <div class="dialog-actions">
            ${this.editable && !item.readOnly
              ? html`
                  <button
                    type="button"
                    class="btn btn-danger"
                    data-action="delete"
                    @click=${() => this._requestDelete(item)}
                  >
                    ${this._locale.t('delete')}
                  </button>
                  <button
                    type="button"
                    class="btn"
                    data-action="edit"
                    @click=${() => this._requestEdit(item)}
                  >
                    ${this._locale.t('edit')}
                  </button>
                `
              : nothing}
            <button type="button" class="btn btn-primary" @click=${() => (this._selectedItemId = null)}>
              ${this._locale.t('close')}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private _renderQuickDialog() {
    const draft = this._quickDraft;
    if (!draft) return nothing;
    const isEditing = Boolean(draft.id);

    const updateDraft = (patch: Partial<QuickDialogDraft>) => {
      if (!this._quickDraft) return;
      this._quickDraft = { ...this._quickDraft, ...patch };
    };

    return html`
      <div class="overlay-backdrop" @click=${() => (this._quickDraft = null)}>
        <div
          class="dialog-card"
          role="dialog"
          aria-modal="true"
          aria-label=${isEditing ? this._locale.t('quickEditTitle') : this._locale.t('quickCreateTitle')}
          @click=${(e: Event) => e.stopPropagation()}
        >
          <div class="dialog-head">
            <h3>
              ${isEditing ? this._locale.t('quickEditTitle') : this._locale.t('quickCreateTitle')}
            </h3>
          </div>

          <form class="form-grid" @submit=${this._submitQuickDraft}>
            <label class="form-field full">
              <span>${this._locale.t('fieldTitle')}</span>
              <input
                type="text"
                required
                name="title"
                .value=${draft.title}
                @input=${(e: Event) => updateDraft({ title: (e.target as HTMLInputElement).value })}
              />
            </label>

            <label class="form-field">
              <span>${this._locale.t('fieldKind')}</span>
              <select
                name="kind"
                .value=${draft.kind}
                @change=${(e: Event) =>
                  updateDraft({ kind: (e.target as HTMLSelectElement).value as 'event' | 'task' })}
              >
                <option value="event">${this._locale.t('eventLabel')}</option>
                <option value="task">${this._locale.t('taskLabel')}</option>
              </select>
            </label>

            <label class="form-field">
              <span>${this._locale.t('fieldSource')}</span>
              <select
                name="calendarId"
                .value=${draft.calendarId}
                @change=${(e: Event) =>
                  updateDraft({ calendarId: (e.target as HTMLSelectElement).value })}
              >
                ${this.controller.sources.map(
                  (src) => html`<option value=${src.id}>${src.label}</option>`
                )}
              </select>
            </label>

            <label class="checkbox-inline form-field full">
              <input
                type="checkbox"
                .checked=${draft.allDay}
                @change=${(e: Event) =>
                  updateDraft({ allDay: (e.target as HTMLInputElement).checked })}
              />
              <span>${this._locale.t('fieldAllDay')}</span>
            </label>

            <label class="form-field">
              <span>${this._locale.t('fieldStartDate')}</span>
              <input
                type="date"
                .value=${draft.startDate}
                @input=${(e: Event) => {
                  const val = (e.target as HTMLInputElement).value;
                  updateDraft({
                    startDate: val,
                    endDate: draft.endDate < val ? val : draft.endDate,
                  });
                }}
              />
            </label>

            <label class="form-field">
              <span>${this._locale.t('fieldEndDate')}</span>
              <input
                type="date"
                .value=${draft.endDate}
                @input=${(e: Event) => updateDraft({ endDate: (e.target as HTMLInputElement).value })}
              />
            </label>

            ${!draft.allDay
              ? html`
                  <label class="form-field">
                    <span>${this._locale.t('fieldStartTime')}</span>
                    <input
                      type="time"
                      .value=${draft.startTime}
                      @input=${(e: Event) =>
                        updateDraft({ startTime: (e.target as HTMLInputElement).value })}
                    />
                  </label>
                  <label class="form-field">
                    <span>${this._locale.t('fieldEndTime')}</span>
                    <input
                      type="time"
                      .value=${draft.endTime}
                      @input=${(e: Event) =>
                        updateDraft({ endTime: (e.target as HTMLInputElement).value })}
                    />
                  </label>
                `
              : nothing}

            ${draft.kind === 'task'
              ? html`
                  <label class="form-field">
                    <span>${this._locale.t('fieldPriority')}</span>
                    <select
                      .value=${draft.priority}
                      @change=${(e: Event) =>
                        updateDraft({
                          priority: (e.target as HTMLSelectElement).value as FzlCalendarPriority,
                        })}
                    >
                      <option value="low">${this._locale.t('priorityLow')}</option>
                      <option value="medium">${this._locale.t('priorityMedium')}</option>
                      <option value="high">${this._locale.t('priorityHigh')}</option>
                      <option value="urgent">${this._locale.t('priorityUrgent')}</option>
                    </select>
                  </label>
                  <div class="form-field" style="justify-content: flex-end;">
                    <label class="checkbox-inline">
                      <input
                        type="checkbox"
                        .checked=${draft.completed}
                        @change=${(e: Event) =>
                          updateDraft({ completed: (e.target as HTMLInputElement).checked })}
                      />
                      <span>${this._locale.t('completedLabel')}</span>
                    </label>
                  </div>
                `
              : html`
                  <label class="form-field">
                    <span>${this._locale.t('fieldLocation')}</span>
                    <input
                      type="text"
                      .value=${draft.location}
                      @input=${(e: Event) =>
                        updateDraft({ location: (e.target as HTMLInputElement).value })}
                    />
                  </label>
                  <label class="form-field">
                    <span>${this._locale.t('fieldMeetingUrl')}</span>
                    <input
                      type="url"
                      placeholder="https://..."
                      .value=${draft.meetingUrl}
                      @input=${(e: Event) =>
                        updateDraft({ meetingUrl: (e.target as HTMLInputElement).value })}
                    />
                  </label>
                `}

            <label class="form-field full">
              <span>${this._locale.t('fieldDescription')}</span>
              <textarea
                rows="2"
                .value=${draft.description}
                @input=${(e: Event) =>
                  updateDraft({ description: (e.target as HTMLTextAreaElement).value })}
              ></textarea>
            </label>

            <div class="dialog-actions form-field full" style="flex-direction: row;">
              <button type="button" class="btn" @click=${() => (this._quickDraft = null)}>
                ${this._locale.t('cancel')}
              </button>
              <button type="submit" class="btn btn-primary" data-action="save-draft">
                ${this._locale.t('save')}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  protected override render() {
    const locale = this._locale.locale;
    const { days } = this.controller.getVisibleDaysInfo();
    const rangeTitle = formatRangeTitle(this.controller.anchorDate, this.view, days, locale);

    return html`
      <div
        part="container"
        class="cal-shell"
        dir=${this._locale.dir}
        tabindex="0"
        @keydown=${this._onHostKeyDown}
      >
        <div class="sr-only" role="status" aria-live="polite">${this._liveAnnouncement}</div>

        ${this._renderToolbar(rangeTitle)}

        <div class="body">
          ${this._renderSidebar()}
          <main class="viewport">
            ${this.view === 'month'
              ? this._renderMonthView()
              : this.view === 'agenda'
                ? this._renderAgendaView()
                : this._renderTimeGrid(days)}
          </main>
        </div>

        ${this._renderPopover()}
        ${this._renderQuickDialog()}
      </div>
    `;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('fzl-calendar')) {
  customElements.define('fzl-calendar', FzlCalendar);
}

declare global {
  interface HTMLElementTagNameMap {
    'fzl-calendar': FzlCalendar;
  }
}
