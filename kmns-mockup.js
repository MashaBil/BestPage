/* eslint-disable no-alert */
/* global document, navigator */

const STAGES = [
  { id: "registration", label: "Регистрация / рассмотрение", sla: "до 30 РД" },
  { id: "survey", label: "Натурное обследование", sla: "срок неопределенный" },
  { id: "commission", label: "Проведение комиссии", sla: "протокол ≤ 5 РД" },
  { id: "approval", label: "Утверждение результатов", sla: "≤ 15 РД" },
  { id: "response", label: "Ответ на заявление", sla: "выписки/уведомления" },
];

const ACTION_TYPES = [
  "Включение в домохозяйство",
  "Создание нового домохозяйства",
  "Перевод из одного домохозяйства в другое",
  "Исключение из домохозяйства",
];

const REG_DOCS = [
  { id: "statement", name: "Заявление" },
  { id: "consent", name: "Согласие об избрании" },
  { id: "id_docs", name: "Документы, подтверждающие личность" },
];

const SURVEY_DOCS = [
  { id: "survey_act", name: "Акт натурного обследования" },
  { id: "survey_note", name: "Пояснительная записка" },
];

const COMM_ATTACH = [
  { id: "protocol", name: "Протокол комиссии" },
  { id: "app_ttp_pos", name: "Приложение: положительное решение ТТП" },
  { id: "app_ttp_neg", name: "Приложение: отрицательное решение ТТП" },
  { id: "app_thd_pos", name: "Приложение: положительное решение ТХД" },
  { id: "app_thd_neg", name: "Приложение: отрицательное решение ТХД" },
];

function nowIso() {
  return new Date().toISOString();
}

function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = d.getFullYear();
  return `${dd}.${mm}.${yy}`;
}

function fmtDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${dd}.${mm}.${yy} ${hh}:${mi}`;
}

function uid(prefix) {
  return `${prefix}-${Math.random().toString(16).slice(2, 8)}-${Date.now().toString(16).slice(-4)}`;
}

function calcSlaTag(app) {
  const created = new Date(app.createdAt);
  const days = Math.floor((Date.now() - created.getTime()) / 86400000);
  if (app.statusKey === "rejected" || app.statusKey === "answered") return { kind: "ok", text: "OK" };
  if (app.stage === "registration" && days >= 20) return { kind: "warn", text: `Риск (${days}д)` };
  if (app.stage === "approval" && days >= 40) return { kind: "warn", text: `Риск (${days}д)` };
  return { kind: "soft", text: `${days}д` };
}

function stageLabel(stageId) {
  return STAGES.find((s) => s.id === stageId)?.label ?? stageId;
}

function stageSla(stageId) {
  return STAGES.find((s) => s.id === stageId)?.sla ?? "—";
}

function docBadge(doc) {
  if (!doc) return `<span class="tag tag--warn">не приложено</span>`;
  return `<span class="tag tag--ok">${escapeHtml(doc.name)}</span>`;
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

const state = {
  stage: "registration",
  quickFilter: "all",
  q: "",
  statusFilter: "all",
  selectedAppId: null,
  bulkSelected: new Set(),
  events: [],
  apps: [
    {
      id: "Z-2026-00031",
      createdAt: new Date(Date.now() - 18 * 86400000).toISOString(),
      applicant: { fio: "Петрова Анна Сергеевна", email: "petrova@example.ru" },
      actionType: ACTION_TYPES[0],
      stage: "registration",
      statusKey: "draft",
      statusLabel: "Черновик (ввод в ГИС)",
      assignedTo: "Эргашева",
      sed: { registered: false, regNumber: null },
      gis: { created: false, gisId: null },
      docs: {},
      persons: [
        { id: "P1", fio: "Петрова Анна Сергеевна", decisionDraft: null, finalStatus: "—" },
        { id: "P2", fio: "Петров Сергей Николаевич", decisionDraft: null, finalStatus: "—" },
      ],
      survey: { date: null, docs: {} },
      commission: { date: null, basis: null, attachments: {}, isDraft: false },
      response: { sentAt: null, outboxModule: false, deloSigned: false },
    },
    {
      id: "Z-2026-00028",
      createdAt: new Date(Date.now() - 27 * 86400000).toISOString(),
      applicant: { fio: "Ненашев Игорь Павлович", email: "nenashev@example.ru" },
      actionType: ACTION_TYPES[1],
      stage: "survey",
      statusKey: "accepted",
      statusLabel: "Принято к рассмотрению (ожидает обследование)",
      assignedTo: "Комиссаров",
      sed: { registered: true, regNumber: "Дело-12-445/2026" },
      gis: { created: true, gisId: "KMNS-88421" },
      docs: { statement: { name: "statement.pdf" }, consent: { name: "consent.pdf" }, id_docs: { name: "passport.zip" } },
      persons: [{ id: "P1", fio: "Ненашев Игорь Павлович", decisionDraft: null, finalStatus: "—" }],
      survey: { date: new Date(Date.now() - 2 * 86400000).toISOString(), docs: { survey_act: { name: "act.pdf" } } },
      commission: { date: null, basis: null, attachments: {}, isDraft: false },
      response: { sentAt: null, outboxModule: false, deloSigned: false },
    },
    {
      id: "Z-2026-00022",
      createdAt: new Date(Date.now() - 42 * 86400000).toISOString(),
      applicant: { fio: "Юдина Мария Викторовна", email: "yudina@example.ru" },
      actionType: ACTION_TYPES[2],
      stage: "approval",
      statusKey: "commission_draft",
      statusLabel: "Комиссия: черновик решений (ожидает утверждения)",
      assignedTo: "Эргашева",
      sed: { registered: true, regNumber: "Дело-12-399/2026" },
      gis: { created: true, gisId: "KMNS-87110" },
      docs: { statement: { name: "statement.pdf" }, consent: { name: "consent.pdf" }, id_docs: { name: "id_docs.pdf" } },
      persons: [
        { id: "P1", fio: "Юдина Мария Викторовна", decisionDraft: "Одобрено", finalStatus: "—" },
        { id: "P2", fio: "Юдин Артем Андреевич", decisionDraft: "Отклонено", finalStatus: "—" },
      ],
      survey: { date: new Date(Date.now() - 20 * 86400000).toISOString(), docs: { survey_act: { name: "act.pdf" }, survey_note: { name: "note.docx" } } },
      commission: {
        date: new Date(Date.now() - 10 * 86400000).toISOString(),
        basis: "Протокол №2 от 03.01.2026",
        attachments: { protocol: { name: "protocol_2.pdf" }, app_ttp_pos: { name: "ttp_pos.pdf" }, app_ttp_neg: { name: "ttp_neg.pdf" } },
        isDraft: true,
      },
      response: { sentAt: null, outboxModule: false, deloSigned: false },
    },
  ],
};

function pushEvent(message) {
  state.events.unshift({ at: nowIso(), message });
  if (state.events.length > 30) state.events.length = 30;
}

function setStage(stageId) {
  state.stage = stageId;
  state.statusFilter = "all";
  renderAll();
}

function setQuickFilter(filterId) {
  state.quickFilter = filterId;
  renderList();
}

function filteredApps() {
  const q = state.q.trim().toLowerCase();
  return state.apps
    .filter((a) => a.stage === state.stage)
    .filter((a) => (state.statusFilter === "all" ? true : a.statusKey === state.statusFilter))
    .filter((a) => {
      if (!q) return true;
      const hay = [
        a.id,
        a.applicant?.fio,
        a.applicant?.email,
        a.actionType,
        a.statusLabel,
        a.sed?.regNumber,
        a.gis?.gisId,
        ...a.persons.map((p) => p.fio),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    })
    .filter((a) => {
      if (state.quickFilter === "all") return true;
      if (state.quickFilter === "mine") return a.assignedTo === "Эргашева";
      if (state.quickFilter === "sla") return calcSlaTag(a).kind === "warn";
      return true;
    });
}

function renderStageUi() {
  document.getElementById("stageBadge").textContent = stageLabel(state.stage);
  document.getElementById("slaBadge").textContent = stageSla(state.stage);
  document.getElementById("listTitle").textContent = state.stage === "commission" ? "Заявки для комиссии (группировка)" : "Заявления";

  const nav = document.getElementById("stageNav");
  nav.querySelectorAll(".nav__item").forEach((btn) => btn.classList.toggle("is-active", btn.dataset.stage === state.stage));
}

function renderStatusFilterOptions() {
  const sel = document.getElementById("statusFilter");
  const keys = Array.from(new Set(filteredApps().map((a) => a.statusKey)));
  const current = state.statusFilter;
  sel.innerHTML = `<option value="all">Все</option>`;
  keys.forEach((k) => {
    const sample = state.apps.find((a) => a.statusKey === k);
    sel.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(k)}">${escapeHtml(sample?.statusLabel ?? k)}</option>`);
  });
  if (keys.includes(current) || current === "all") sel.value = current;
}

function renderBulkBar() {
  const bar = document.getElementById("bulkBar");
  if (state.stage !== "commission") {
    bar.hidden = true;
    return;
  }
  const count = state.bulkSelected.size;
  bar.hidden = count === 0;
  document.getElementById("bulkCount").textContent = String(count);
}

function renderList() {
  renderStatusFilterOptions();
  const rows = filteredApps();
  const tbody = document.getElementById("appsTbody");
  tbody.innerHTML = "";

  rows.forEach((a) => {
    const sla = calcSlaTag(a);
    const slaTag =
      sla.kind === "warn"
        ? `<span class="tag tag--warn">${escapeHtml(sla.text)}</span>`
        : sla.kind === "ok"
          ? `<span class="tag tag--ok">${escapeHtml(sla.text)}</span>`
          : `<span class="tag">${escapeHtml(sla.text)}</span>`;

    const isBulkOn = state.bulkSelected.has(a.id);
    const bulkCol =
      state.stage === "commission"
        ? `<button class="${isBulkOn ? "rowbtn is-on" : "rowbtn"}" type="button" data-bulk="${escapeHtml(a.id)}">${isBulkOn ? "Выбрано" : "Выбрать"}</button>`
        : `<span class="muted">—</span>`;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><button class="rowbtn" type="button" data-open="${escapeHtml(a.id)}">${escapeHtml(a.id)}</button></td>
      <td><div class="v">${escapeHtml(a.applicant.fio)}</div><div class="k">${escapeHtml(a.applicant.email || "—")}</div></td>
      <td>${escapeHtml(a.actionType)}</td>
      <td><span class="badge">${escapeHtml(stageLabel(a.stage))}</span></td>
      <td>${escapeHtml(a.statusLabel || "—")}</td>
      <td>${slaTag}</td>
      <td class="right">${bulkCol}</td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById("listHint").textContent = rows.length
    ? "Выберите заявление, чтобы открыть карточку справа."
    : "На этом этапе нет заявлений (по текущим фильтрам).";

  renderBulkBar();
}

function findApp(id) {
  return state.apps.find((a) => a.id === id) ?? null;
}

function renderEvents() {
  const el = document.getElementById("eventsList");
  el.innerHTML = "";
  state.events.forEach((e) => {
    const li = document.createElement("li");
    li.innerHTML = `<span class="k">${escapeHtml(fmtDateTime(e.at))}</span> — ${escapeHtml(e.message)}`;
    el.appendChild(li);
  });
}

function renderActionsForApp(app) {
  const buttons = [];
  const add = (id, label, cls = "btn") => buttons.push(`<button class="${cls}" type="button" data-action="${escapeHtml(id)}">${escapeHtml(label)}</button>`);

  if (app.stage === "registration") {
    add("reg_sed", "Зарегистрировать документы в СЭД «Дело»", "btn btn--secondary");
    add("create_gis", "Создать заявление в ГИС КМНС");
    add("attach_reg_docs", "Прикрепить обязательные документы");
    add("enter_persons", "Ввести ФЛ из заявления");
    add("accept_to_commission", "Решение: Принято (на комиссию)");
    add("reject", "Решение: Отказано (закрыть)", "btn btn--ghost");
  }
  if (app.stage === "survey") {
    add("set_survey_date", "Указать дату обследования", "btn btn--secondary");
    add("attach_survey_docs", "Прикрепить результаты обследования");
    add("move_to_commission", "Передать на комиссию");
  }
  if (app.stage === "commission") {
    add("open_bulk", "Назначить комиссию (группировка)", "btn btn--secondary");
    add("attach_commission_docs", "Приложить протокол/приложения (в карточке)");
    add("save_commission_draft", "Сохранить черновик решений комиссии");
  }
  if (app.stage === "approval") add("approve_commission", "Утвердить результаты комиссии", "btn btn--secondary");
  if (app.stage === "response") {
    add("generate_outputs", "Сформировать выписки/уведомления");
    add("send_to_outbox", "Направить в модуль «Выписки ТТП»");
    add("sign_in_delo", "Подписать через СЭД «Дело»", "btn btn--secondary");
    add("email_send", "Отправить на почту заявителя");
    add("finish", "Завершить (Ответ отправлен)", "btn btn--ghost");
  }

  if (app.statusKey === "rejected" || app.statusKey === "answered") return `<span class="muted">Заявка завершена. Действия недоступны.</span>`;
  return buttons.join("");
}

function renderDetails() {
  const body = document.getElementById("detailsBody");
  const badge = document.getElementById("appStatusBadge");
  const copyBtn = document.getElementById("copyIdBtn");
  const app = state.selectedAppId ? findApp(state.selectedAppId) : null;

  if (!app) {
    badge.textContent = "—";
    copyBtn.disabled = true;
    body.innerHTML = `<div class="empty">Выберите заявление из списка слева.<div class="empty__hint">В макете доступны основные поля, документы и действия по этапам TO‑BE.</div></div>`;
    renderEvents();
    return;
  }

  badge.textContent = app.statusLabel;
  copyBtn.disabled = false;

  const docsReg = REG_DOCS.map((d) => `<tr><td>${escapeHtml(d.name)}</td><td>${docBadge(app.docs[d.id])}</td></tr>`).join("");
  const docsSurvey = SURVEY_DOCS.map((d) => `<tr><td>${escapeHtml(d.name)}</td><td>${docBadge(app.survey.docs[d.id])}</td></tr>`).join("");
  const docsComm = COMM_ATTACH.map((d) => `<tr><td>${escapeHtml(d.name)}</td><td>${docBadge(app.commission.attachments[d.id])}</td></tr>`).join("");

  const personsRows = app.persons
    .map((p) => {
      const draft =
        p.decisionDraft === "Одобрено"
          ? `<span class="tag tag--ok">Одобрено</span>`
          : p.decisionDraft === "Отклонено"
            ? `<span class="tag tag--bad">Отклонено</span>`
            : `<span class="tag">—</span>`;
      return `
        <tr>
          <td>${escapeHtml(p.fio)}</td>
          <td>${draft}</td>
          <td><span class="tag">${escapeHtml(p.finalStatus || "—")}</span></td>
          <td class="right">
            ${
              app.stage === "commission"
                ? `
                  <button class="rowbtn" type="button" data-person-dec="${escapeHtml(app.id)}|${escapeHtml(p.id)}|approve">Одобрить</button>
                  <button class="rowbtn" type="button" data-person-dec="${escapeHtml(app.id)}|${escapeHtml(p.id)}|reject">Отклонить</button>
                `
                : `<span class="muted">—</span>`
            }
          </td>
        </tr>
      `;
    })
    .join("");

  body.innerHTML = `
    <div class="details">
      <div class="card">
        <div class="card__head">
          <div class="card__title">${escapeHtml(app.id)}</div>
          <div class="badge">${escapeHtml(stageLabel(app.stage))}</div>
        </div>
        <div class="card__body">
          <div class="kv">
            <div class="k">Дата подачи</div><div class="v">${escapeHtml(fmtDate(app.createdAt))}</div>
            <div class="k">Заявитель</div><div class="v">${escapeHtml(app.applicant.fio)}</div>
            <div class="k">Почта заявителя</div><div class="v">${escapeHtml(app.applicant.email || "—")}</div>
            <div class="k">Действие</div><div class="v">${escapeHtml(app.actionType)}</div>
            <div class="k">Ответственный</div><div class="v">${escapeHtml(app.assignedTo)}</div>
            <div class="k">СЭД «Дело»</div><div class="v">${escapeHtml(app.sed.regNumber || "не зарегистрировано")}</div>
            <div class="k">ГИС КМНС</div><div class="v">${escapeHtml(app.gis.gisId || "не создано")}</div>
          </div>
          <div class="sep"></div>
          <div class="card__actions">${renderActionsForApp(app)}</div>
        </div>
      </div>

      <div class="card">
        <div class="card__head">
          <div class="card__title">Участники (ФЛ)</div>
          <div class="k">Решение комиссии — черновик до утверждения</div>
        </div>
        <div class="card__body">
          <table class="persons">
            <thead>
              <tr>
                <th>ФИО</th>
                <th>Решение (черновик)</th>
                <th>Статус (после утверждения)</th>
                <th class="right">Действия</th>
              </tr>
            </thead>
            <tbody>${personsRows || `<tr><td colspan="4" class="muted">Нет ФЛ</td></tr>`}</tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card__head">
          <div class="card__title">Документы</div>
          <div class="k">Приложения и шаблоны (демо)</div>
        </div>
        <div class="card__body">
          <div class="k">Регистрация/рассмотрение</div>
          <table class="persons"><tbody>${docsReg}</tbody></table>
          <div class="sep"></div>
          <div class="k">Натурное обследование</div>
          <table class="persons"><tbody>${docsSurvey}</tbody></table>
          <div class="sep"></div>
          <div class="k">Комиссия</div>
          <table class="persons"><tbody>${docsComm}</tbody></table>
        </div>
      </div>
    </div>
  `;

  renderEvents();
}

function setSelectedApp(id) {
  state.selectedAppId = id;
  renderDetails();
}

function toggleBulk(appId) {
  if (state.bulkSelected.has(appId)) state.bulkSelected.delete(appId);
  else state.bulkSelected.add(appId);
  renderList();
}

function actionAttachDocs(docList, targetObj, labelPrefix) {
  docList.forEach((d) => {
    if (!targetObj[d.id]) {
      const name = prompt(`${labelPrefix}: имя файла для «${d.name}» (демо)`, `${d.id}.pdf`);
      if (name) targetObj[d.id] = { name };
    }
  });
}

function setAppStage(app, stage, statusKey, statusLabel) {
  app.stage = stage;
  app.statusKey = statusKey;
  app.statusLabel = statusLabel;
}

function handlePersonDecision(appId, personId, kind) {
  const app = findApp(appId);
  const p = app?.persons.find((x) => x.id === personId);
  if (!app || !p) return;
  p.decisionDraft = kind === "approve" ? "Одобрено" : "Отклонено";
  pushEvent(`${app.id}: решение (черновик комиссии) по ФЛ «${p.fio}» = ${p.decisionDraft}.`);
  renderDetails();
}

function applyBulkCommissionDraft(formData) {
  const ids = Array.from(state.bulkSelected);
  if (!ids.length) return;

  ids.forEach((id) => {
    const app = findApp(id);
    if (!app) return;

    app.commission.date = new Date(formData.commissionDate).toISOString();
    app.commission.basis = formData.protocolName;

    const attachMap = {
      protocol: formData.protocolFile,
      app_ttp_pos: formData.appendixTtpPos,
      app_ttp_neg: formData.appendixTtpNeg,
      app_thd_pos: formData.appendixThdPos,
      app_thd_neg: formData.appendixThdNeg,
    };
    Object.entries(attachMap).forEach(([k, v]) => {
      if (v) app.commission.attachments[k] = { name: v };
    });

    app.commission.isDraft = true;
    app.statusKey = "commission_in_progress";
    app.statusLabel = "Комиссия: назначена, ведется черновик решений";
    pushEvent(`${app.id}: назначена комиссия (${fmtDate(app.commission.date)}), основание: «${app.commission.basis}».`);
  });

  state.bulkSelected.clear();
}

function handleAction(actionId) {
  const app = state.selectedAppId ? findApp(state.selectedAppId) : null;
  if (!app) return;

  if (actionId === "reg_sed") {
    if (!app.sed.registered) {
      app.sed.registered = true;
      app.sed.regNumber = `Дело-${Math.floor(Math.random() * 90 + 10)}-${Math.floor(Math.random() * 900 + 100)}/2026`;
      pushEvent(`${app.id}: зарегистрированы документы в СЭД «Дело» (${app.sed.regNumber}).`);
    } else {
      pushEvent(`${app.id}: уже зарегистрировано в СЭД «Дело» (${app.sed.regNumber}).`);
    }
  }

  if (actionId === "create_gis") {
    if (!app.gis.created) {
      app.gis.created = true;
      app.gis.gisId = `KMNS-${Math.floor(Math.random() * 90000 + 10000)}`;
      pushEvent(`${app.id}: создано заявление в ГИС КМНС (ID: ${app.gis.gisId}).`);
    } else {
      pushEvent(`${app.id}: заявление уже создано в ГИС (ID: ${app.gis.gisId}).`);
    }
  }

  if (actionId === "attach_reg_docs") {
    actionAttachDocs(REG_DOCS, app.docs, "Регистрация/рассмотрение");
    pushEvent(`${app.id}: приложены обязательные документы (заявление/согласие/личность).`);
  }

  if (actionId === "enter_persons") {
    const fio = prompt("Введите ФИО дополнительного ФЛ (демо).", "");
    if (fio) {
      app.persons.push({ id: uid("P"), fio, decisionDraft: null, finalStatus: "—" });
      pushEvent(`${app.id}: добавлен ФЛ: ${fio}.`);
    }
  }

  if (actionId === "accept_to_commission") {
    setAppStage(app, "survey", "accepted", "Принято к рассмотрению (ожидает обследование)");
    pushEvent(`${app.id}: решение по заявлению — принято к рассмотрению (далее натурное обследование/комиссия).`);
  }

  if (actionId === "reject") {
    app.statusKey = "rejected";
    app.statusLabel = "Отказано в принятии заявления (закрыто)";
    pushEvent(`${app.id}: решение — отказано. Сформировать/отправить уведомление через СЭД «Дело».`);
  }

  if (actionId === "set_survey_date") {
    const date = prompt("Дата обследования (ГГГГ-ММ-ДД)", new Date().toISOString().slice(0, 10));
    if (date) {
      app.survey.date = new Date(date).toISOString();
      pushEvent(`${app.id}: указана дата натурного обследования: ${fmtDate(app.survey.date)}.`);
    }
  }

  if (actionId === "attach_survey_docs") {
    actionAttachDocs(SURVEY_DOCS, app.survey.docs, "Натурное обследование");
    pushEvent(`${app.id}: приложены документы с результатами обследования.`);
  }

  if (actionId === "move_to_commission") {
    setAppStage(app, "commission", "ready_for_commission", "Готово к комиссии (ожидает группировку)");
    pushEvent(`${app.id}: передано на этап «Проведение комиссии» (группировка заявок).`);
  }

  if (actionId === "open_bulk") document.getElementById("bulkDialog").showModal();

  if (actionId === "attach_commission_docs") {
    COMM_ATTACH.forEach((d) => {
      if (!app.commission.attachments[d.id]) {
        const name = prompt(`Комиссия: имя файла для «${d.name}» (демо)`, `${d.id}.pdf`);
        if (name) app.commission.attachments[d.id] = { name };
      }
    });
    pushEvent(`${app.id}: приложены файлы комиссии (протокол/приложения).`);
  }

  if (actionId === "save_commission_draft") {
    app.commission.isDraft = true;
    setAppStage(app, "approval", "commission_draft", "Комиссия: черновик решений (ожидает утверждения)");
    pushEvent(`${app.id}: сохранен черновик решений комиссии (статусы ФЛ не менялись).`);
  }

  if (actionId === "approve_commission") {
    app.persons.forEach((p) => {
      if (p.decisionDraft === "Одобрено") p.finalStatus = "Включено/одобрено (после комиссии)";
      else if (p.decisionDraft === "Отклонено") p.finalStatus = "Отказано (после комиссии)";
      else p.finalStatus = "Без решения";
    });
    app.commission.isDraft = false;
    setAppStage(app, "response", "approved", "Результаты комиссии утверждены");
    pushEvent(`${app.id}: результаты комиссии утверждены; статусы ФЛ обновлены; сформированы папки/события ФЛ (по TO‑BE).`);
  }

  if (actionId === "generate_outputs") pushEvent(`${app.id}: сформированы выписки/уведомления по шаблонам (для каждого ФЛ).`);
  if (actionId === "send_to_outbox") pushEvent(`${app.id}: документы направлены в модуль «Выписки ТТП».`);
  if (actionId === "sign_in_delo") pushEvent(`${app.id}: документы отправлены на подписание через СЭД «Дело» (демо).`);
  if (actionId === "email_send") pushEvent(`${app.id}: отправлено на почту заявителя (${app.applicant.email || "—"}) — скоупом для всех ФЛ в заявлении.`);
  if (actionId === "finish") {
    app.statusKey = "answered";
    app.statusLabel = "Ответ отправлен (завершено)";
    pushEvent(`${app.id}: процесс завершен — ответ отправлен.`);
  }

  renderAll();
}

function createDemoApp() {
  const id = `Z-2026-${String(Math.floor(Math.random() * 90000 + 10000)).padStart(5, "0")}`;
  const fio = prompt("ФИО заявителя (демо)", "Иванова Елена Петровна") || "Иванова Елена Петровна";
  const email = prompt("Email заявителя (демо)", "ivanova@example.ru") || "ivanova@example.ru";
  const actionType = ACTION_TYPES[Math.floor(Math.random() * ACTION_TYPES.length)];
  const app = {
    id,
    createdAt: nowIso(),
    applicant: { fio, email },
    actionType,
    stage: "registration",
    statusKey: "draft",
    statusLabel: "Черновик (ввод в ГИС)",
    assignedTo: "Эргашева",
    sed: { registered: false, regNumber: null },
    gis: { created: false, gisId: null },
    docs: {},
    persons: [{ id: "P1", fio, decisionDraft: null, finalStatus: "—" }],
    survey: { date: null, docs: {} },
    commission: { date: null, basis: null, attachments: {}, isDraft: false },
    response: { sentAt: null, outboxModule: false, deloSigned: false },
  };
  state.apps.unshift(app);
  pushEvent(`${id}: создано демо‑заявление.`);
  state.stage = "registration";
  setSelectedApp(id);
  renderAll();
}

function renderAll() {
  renderStageUi();
  renderList();
  renderDetails();
}

function init() {
  document.getElementById("stageNav").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-stage]");
    if (!btn) return;
    setStage(btn.dataset.stage);
  });

  document.getElementById("quickFilters").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-filter]");
    if (!btn) return;
    document.querySelectorAll("#quickFilters .chip").forEach((c) => c.classList.toggle("is-active", c === btn));
    setQuickFilter(btn.dataset.filter);
  });

  document.getElementById("q").addEventListener("input", (e) => {
    state.q = e.target.value;
    renderList();
  });
  document.getElementById("statusFilter").addEventListener("change", (e) => {
    state.statusFilter = e.target.value;
    renderList();
  });

  document.getElementById("appsTbody").addEventListener("click", (e) => {
    const open = e.target.closest("[data-open]")?.dataset.open;
    if (open) setSelectedApp(open);
    const bulk = e.target.closest("[data-bulk]")?.dataset.bulk;
    if (bulk) toggleBulk(bulk);
  });

  document.getElementById("detailsBody").addEventListener("click", (e) => {
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (action) handleAction(action);
    const pd = e.target.closest("[data-person-dec]")?.dataset.personDec;
    if (pd) {
      const [appId, personId, kind] = pd.split("|");
      handlePersonDecision(appId, personId, kind);
    }
  });

  document.getElementById("copyIdBtn").addEventListener("click", async () => {
    const app = state.selectedAppId ? findApp(state.selectedAppId) : null;
    if (!app) return;
    try {
      await navigator.clipboard.writeText(app.id);
      pushEvent(`${app.id}: № скопирован в буфер обмена.`);
    } catch {
      pushEvent(`${app.id}: не удалось скопировать № (ограничения браузера).`);
    }
    renderEvents();
  });

  document.getElementById("newDemoBtn").addEventListener("click", () => createDemoApp());

  document.getElementById("bulkClear").addEventListener("click", () => {
    state.bulkSelected.clear();
    renderList();
  });
  document.getElementById("bulkSetCommission").addEventListener("click", () => document.getElementById("bulkDialog").showModal());

  const bulkDialog = document.getElementById("bulkDialog");
  document.getElementById("bulkApplyBtn").addEventListener("click", (e) => {
    e.preventDefault();
    const formData = {
      commissionDate: document.getElementById("commissionDate").value,
      protocolName: document.getElementById("protocolName").value,
      protocolFile: document.getElementById("protocolFile").value,
      appendixTtpPos: document.getElementById("appendixTtpPos").value,
      appendixTtpNeg: document.getElementById("appendixTtpNeg").value,
      appendixThdPos: document.getElementById("appendixThdPos").value,
      appendixThdNeg: document.getElementById("appendixThdNeg").value,
    };
    if (!formData.commissionDate || !formData.protocolName) {
      alert("Заполните дату комиссии и наименование протокола.");
      return;
    }
    applyBulkCommissionDraft(formData);
    bulkDialog.close();
    renderAll();
  });

  pushEvent("Макет загружен. Выберите этап и заявление для просмотра карточки.");
  renderAll();
}

init();

