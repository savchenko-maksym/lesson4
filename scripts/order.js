// Переменные, нужные для работы функционала

// элементы формы расчета
const fromInput = document.getElementById("from");
const toInput = document.getElementById("to");
const calcButton = document.getElementById("calc");
const submitButton = document.getElementById("submit");

// элементы в расчетах
const distanceValue = document.getElementById("distanceValue");
const durationValue = document.getElementById("durationValue");
const rateValue = document.getElementById("rateValue");
const totalValue = document.getElementById("totalValue");

// элементы формы заявки
const orderForm = document.getElementById("orderForm");
const nameInput = document.getElementById("customerName");
const phoneInput = document.getElementById("customerPhone");
const commentInput = document.getElementById("comment");
const orderSuccessBlock = document.getElementById("orderSuccess");
const orderIdValue = document.getElementById("orderId");

// Элементы карточек размеров
const sizes = document.querySelectorAll(".main-size-card");

const speeds = document.querySelectorAll(".main-speed-card");

// Переменные для карты, маршрута и расчетов
let map;
let mapRoute;
let calculation;

// Ставка за км для расчета стоимости в зависимости от размера посылки
const RATES = { xs: 9, s: 13, m: 20, l: 27, xl: 35, max: 70 };
// Минимальные тарифы стоимости в зависимости от размера посылки
const MIN_BY_SIZE = { xs: 149, s: 199, m: 249, l: 349, xl: 499, max: 999 };

const API_KEY = "b3a9073c8d7e4d0db8895ad89126ce52";

map = L.map("map", {
  center: [45.1139, 34.0139],
  zoom: 9,
  zoomControl: false,
});

L.tileLayer(
  `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${API_KEY}`,
  {
    maxZoom: 20,
    attribution:
      'Powered by <a href="https://www.geoapify.com/">Geoapify</a> | ' +
      '© <a href="https://openmaptiles.org/">OpenMapTiles</a> | ' +
      '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
).addTo(map);

// Добавляем кнопки увеличения и уменьшения карты
L.control
  .zoom({
    position: "bottomright",
  })
  .addTo(map);

// Подключаем автоматические подсказки адресов
function setupAutocomplete(input, suggestions) {
  let timer;
  let controller;

  suggestions.hidden = true;

  // Скрываем подсказки и отменяем старые запросы
  function closeSuggestions() {
    clearTimeout(timer);

    if (controller) {
      controller.abort();
    }

    suggestions.innerHTML = "";
    suggestions.hidden = true;
  }

  // Отслеживаем ввод адреса
  input.addEventListener("input", () => {
    closeSuggestions();

    delete input.dataset.lat;
    delete input.dataset.lon;

    const text = input.value.trim();

    // Начинаем поиск после трех символов
    if (text.length < 3) {
      return;
    }

    // Отправляем запрос через 400 мс
    timer = setTimeout(async () => {
      controller = new AbortController();

      const url =
        `https://api.geoapify.com/v1/geocode/autocomplete` +
        `?text=${encodeURIComponent(text)}` +
        // `&filter=countrycode:ua` +
        `&lang=ru` +
        `&limit=5` +
        `&format=json` +
        `&apiKey=${API_KEY}`;

      try {
        const response = await fetch(url, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        // Проверяем, не изменился ли адрес
        if (input.value.trim() !== text) {
          return;
        }

        // Создаем список найденных адресов
        data.results.forEach((address) => {
          const item = document.createElement("button");

          item.type = "button";
          item.className = "main-ac-item";
          item.textContent = address.formatted;

          // Выбор адреса из списка
          item.addEventListener("click", () => {
            input.value = address.formatted;

            // Сохраняем координаты адреса
            input.dataset.lat = address.lat;
            input.dataset.lon = address.lon;

            closeSuggestions();

            input.dispatchEvent(
              new Event("change", {
                bubbles: true,
              }),
            );
          });

          suggestions.appendChild(item);
        });

        suggestions.hidden = data.results.length === 0;
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Ошибка поиска адреса:", error);
        }
      }
    }, 400);
  });

  // Закрываем список при клике за его пределами
  document.addEventListener("click", (event) => {
    if (event.target !== input && !suggestions.contains(event.target)) {
      closeSuggestions();
    }
  });

  // Закрываем список при нажатии Escape
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeSuggestions();
    }
  });
}

// Активируем подсказки для двух полей
setupAutocomplete(fromInput, document.getElementById("fromAc"));
setupAutocomplete(toInput, document.getElementById("toAc"));

// Логика выбора размера посылки и скорости доставки
[sizes, speeds].forEach((group) => {
  group.forEach((element) => {
    element.addEventListener("click", () => {
      group.forEach((c) =>
        c.classList.toggle(
          "is-active",
          c.dataset.value === element.dataset.value,
        ),
      );
      renderInfo();
      // resetCalculation();
    });
  });
});

// Активация кнопки Рассчитать
[fromInput, toInput].forEach((input) => {
  ["input", "change"].forEach((eventName) => {
    input.addEventListener(eventName, () => {
      calcButton.disabled = !(
        fromInput.dataset.lat &&
        fromInput.dataset.lon &&
        toInput.dataset.lat &&
        toInput.dataset.lon
      );
      renderInfo();
    });
  });
});

// Основной расчет: строим маршрут
calcButton.addEventListener("click", async () => {
  // Проверяем, выбраны ли адреса из подсказок
  if (
    !fromInput.dataset.lat ||
    !fromInput.dataset.lon ||
    !toInput.dataset.lat ||
    !toInput.dataset.lon
  ) {
    alert("Выберите оба адреса из списка подсказок.");
    return;
  }

  // Удаляем старый маршрут с карты
  if (mapRoute) {
    map.removeLayer(mapRoute);
    mapRoute = null;
  }

  // Сбрасываем предыдущий расчет
  calculation = null;
  renderInfo();
  submitButton.disabled = true;

  // Получаем координаты начальной точки
  const fromLat = fromInput.dataset.lat;
  const fromLon = fromInput.dataset.lon;

  // Получаем координаты конечной точки
  const toLat = toInput.dataset.lat;
  const toLon = toInput.dataset.lon;

  // Формируем запрос к Geoapify
  const url =
    `https://api.geoapify.com/v1/routing` +
    `?waypoints=${fromLat},${fromLon}|${toLat},${toLon}` +
    `&mode=drive` +
    `&format=geojson` +
    `&apiKey=${API_KEY}`;

  // Блокируем кнопку на время запроса
  calcButton.disabled = true;
  calcButton.textContent = "Рассчитываем...";

  try {
    // Отправляем запрос
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    // Получаем данные маршрута
    const data = await response.json();

    // Проверяем наличие маршрута
    if (!data.features || !data.features.length) {
      throw new Error("Маршрут не найден");
    }

    // Проверяем, не изменились ли адреса
    if (
      fromLat !== fromInput.dataset.lat ||
      fromLon !== fromInput.dataset.lon ||
      toLat !== toInput.dataset.lat ||
      toLon !== toInput.dataset.lon
    ) {
      return;
    }

    // Добавляем маршрут на карту
    mapRoute = L.geoJSON(data, {
      style: {
        color: "#2563eb",
        weight: 5,
        opacity: 0.9,
      },
    }).addTo(map);

    // Масштабируем карту под маршрут
    map.fitBounds(mapRoute.getBounds(), {
      padding: [40, 40],
    });

    // Выводим данные маршрута в консоль

    // Получаем данные построенного маршрута
    const activeRoute = data.features[0];

    // Извлекаем расстояние и переводим метры в километры
    const km = activeRoute.properties.distance / 1000;

    // Получаем выбранный размер посылки
    const size = document.querySelector(".main-size-card.is-active").dataset
      .value;

    // Считаем стоимость доставки с учетом минимального тарифа
    let total = Math.max(MIN_BY_SIZE[size], Math.ceil(km * RATES[size]));

    // Рассчитываем длительность доставки
    let duration = Math.min(30, 1 + Math.ceil(km / 80));

    // Увеличиваем стоимость на 15% и сокращаем срок на 30%
    const speed = document.querySelector(".main-speed-card.is-active").dataset
      .value;

    if (speed === "fast") {
      total = Math.ceil(total * 1.15);
      duration = Math.ceil(duration - duration * 0.3);
    }

    // Сохраняем результаты расчета
    calculation = {
      from: fromInput.value,
      to: toInput.value,
      size: size,
      distance: km.toFixed(1),
      duration: duration,
      rate: RATES[size],
      total: total,
      speed: speed,
    };

    // Выводим результат на экран
    renderInfo({
      distanceText: `${calculation.distance} км`,
      durationText: `${calculation.duration} дн.`,
      rateText: `${calculation.rate} ₽/км`,
      totalText: `${calculation.total} ₽`,
    });

    // Активируем кнопку отправки заявки
    submitButton.disabled = false;
  } catch (error) {
    console.error("Ошибка маршрута:", error);

    failedCalculation();
  } finally {
    calcButton.disabled = !(fromInput.dataset.lat && toInput.dataset.lat);
    calcButton.textContent = "Рассчитать";
  }
});

// Вывод значений расчета в форму
function renderInfo(info = null) {
  distanceValue.textContent = info ? info["distanceText"] : "—";
  durationValue.textContent = info ? info["durationText"] : "—";
  rateValue.textContent = info ? info["rateText"] : "—";
  totalValue.textContent = info ? info["totalText"] : "—";
}

// Вывод ошибки и сброс расчета
function failedCalculation() {
  calculation = null;

  renderInfo();

  alert(
    "Не удалось построить маршрут. Проверьте адреса и выбранные параметры.",
  );

  submitButton.disabled = true;
}

// Отправка заявки (демо без реального бэкенда)
submitButton.addEventListener("click", () => {
  // Проверяем наличие расчета
  if (!calculation) {
    alert("Сначала рассчитайте стоимость, чтобы оформить заявку.");
    return;
  }

  // Считываем данные клиента
  const name = nameInput.value.trim();
  const phone = phoneInput.value.trim();
  const comment = commentInput.value.trim();

  // Проверяем имя
  if (!name) {
    alert("Введите имя");
    return;
  }

  // Проверяем телефон
  if (!phone) {
    alert("Введите корректный телефон");
    return;
  }

  // Формируем данные заказа
  const payload = {
    id: Math.floor(Math.random() * 90000) + 10000,

    customer: {
      name,
      phone,
      comment,
    },

    delivery: calculation,

    createdAt: new Date().toISOString(),
  };

  // Выводим информацию о заказе в консоль
  console.log("Заказ: " + payload.id, payload);

  // Показываем номер отправления
  orderIdValue.textContent = payload.id;

  // Скрываем форму оформления
  orderForm.style.display = "none";

  // Показываем сообщение об успешном оформлении
  orderSuccessBlock.classList.add("is-visible");
});
