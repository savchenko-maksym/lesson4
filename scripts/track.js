// Переменные, нужные для работы функционала
const trackButton = document.getElementById("trackButton");
const trackResult = document.getElementById("trackResult");
const trackNumber = document.getElementById("trackNumber");
const trackIdValue = document.getElementById("trackIdValue");
const trackFromValue = document.getElementById("trackFromValue");
const trackToValue = document.getElementById("trackToValue");
const trackStatusList = document.getElementById("trackStatusList");

// Основной обработчик кнопки "Отследить"
trackButton.addEventListener("click", () => {
  // Получаем номер отправления
  const number = trackNumber.value.trim();

  // Проверяем, заполнено ли поле
  if (!number) {
    alert("Заполните номер отправления");
    trackResult.classList.remove("is-visible");
    return;
  }

  // Проверяем корректность номера отправления
  if (Number(trackNumber.value) < 1000 || Number(trackNumber.value) > 10000) {
    alert("К сожалению, мы не смогли найти отправление по данному номеру");
    trackResult.classList.remove("is-visible");
    return;
  }

  // Тестовые данные по отправлению
  const response = {
    id: number,

    route: {
      from: "Симферополь, вулиця Соборна, 1",
      to: "Джанкой, вулиця Хрещатик, 22",
    },

    statuses: [
      {
        type: "created",
        label: "Создан",
        date: "10.01.2026",
      },
      {
        type: "in-way",
        label: "В пути: Симферополь",
        date: "11.01.2026",
      },
      {
        type: "in-way",
        label: "В пути: Бердичев",
        date: "12.01.2026",
      },
      {
        type: "in-way",
        label: "В пути: Джанкой",
        date: "13.01.2026",
      },
      {
        type: "ready",
        label: "Готов к выдаче",
        date: "14.01.2026",
      },
      {
        type: "done",
        label: "Вручен",
        date: "15.01.2026",
      },
    ],
  };

  // Показываем блок результата
  trackResult.classList.add("is-visible");

  // Заполняем основные данные
  trackIdValue.textContent = `№${response.id}`;
  trackFromValue.textContent = `Откуда: ${response.route.from}`;
  trackToValue.textContent = `Куда: ${response.route.to}`;

  // Отображаем историю статусов
  renderStatuses(response.statuses);
});

// Рендерим список статусов в ленте
function renderStatuses(statuses) {
  // Очищаем предыдущий список
  trackStatusList.innerHTML = "";

  // Перебираем все статусы
  statuses.forEach((status) => {
    // Создаем элемент статуса
    const item = document.createElement("div");
    item.className = `track-status ${status.type}`;

    // Создаем иконку статуса
    const icon = document.createElement("img");
    icon.className = "track-status-icon";
    icon.src = `./images/icons/${status.type}.svg`;
    icon.alt = "";

    // Создаем текстовый блок
    const text = document.createElement("div");
    text.className = "track-status-text";

    // Название статуса
    const state = document.createElement("div");
    state.className = "track-status-text-state";
    state.textContent = status.label;

    // Дата статуса
    const date = document.createElement("div");
    date.className = "track-status-text-date";
    date.textContent = status.date;

    // Собираем карточку статуса
    text.append(state, date);
    item.append(icon, text);

    // Добавляем карточку на страницу
    trackStatusList.appendChild(item);
  });
}
