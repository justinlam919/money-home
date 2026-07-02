const STORAGE_KEY = "moneyHomeRecordsV1";
const CATEGORY_KEY = "moneyHomeCategoriesV1";

const recordTypes = ["expense", "income", "savings", "investment", "fixed"];

const typeLabels = {
  expense: "支出 Expense",
  income: "收入 Income",
  savings: "储蓄 Savings",
  investment: "投资 Investment",
  fixed: "固定 Fixed"
};

const defaultCategories = {
  expense: ["餐饮 Food", "交通 Transport", "车油 Petrol", "日常 Daily", "娱乐 Fun", "医疗 Medical"],
  income: ["工资 Salary", "副业 Side Income", "红包 Gift", "退款 Refund"],
  savings: ["银行 Bank", "TNG Go+", "Emergency Fund", "Cash"],
  investment: ["股票 Stock", "基金 Fund", "FD 定存", "Crypto"],
  fixed: ["房租 Rent", "电话 Phone", "保险 Insurance", "贷款 Loan", "订阅 Sub"]
};

let categories = loadCategories();

const today = new Date().toISOString().slice(0, 10);

function makeId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `record-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

const demoRecords = [
  { id: makeId(), type: "expense", amount: 18.9, category: "餐饮 Food", account: "TNG", note: "Lunch", date: today },
  { id: makeId(), type: "income", amount: 2800, category: "工资 Salary", account: "Maybank", note: "Monthly salary", date: today },
  { id: makeId(), type: "savings", amount: 450, category: "Emergency Fund", account: "RYT Bank", note: "Auto save", date: today },
  { id: makeId(), type: "investment", amount: 300, category: "基金 Fund", account: "Broker", note: "DCA", date: today },
  { id: makeId(), type: "fixed", amount: 88, category: "电话 Phone", account: "Card", note: "Monthly plan", date: today }
];

let records = loadRecords();

function money(value) {
  return `RM${Number(value || 0).toFixed(2)}`;
}

function cloneCategories(source) {
  return Object.fromEntries(recordTypes.map((type) => [type, [...source[type]]]));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function loadRecords() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return demoRecords;

  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : demoRecords;
  } catch {
    return demoRecords;
  }
}

function saveRecords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function loadCategories() {
  const saved = localStorage.getItem(CATEGORY_KEY);
  if (!saved) return cloneCategories(defaultCategories);

  try {
    const parsed = JSON.parse(saved);
    return recordTypes.reduce((map, type) => {
      const savedList = Array.isArray(parsed[type]) ? parsed[type] : [];
      const cleanList = [...new Set(savedList.map((item) => String(item).trim()).filter(Boolean))];
      map[type] = cleanList.length ? cleanList : [...defaultCategories[type]];
      return map;
    }, {});
  } catch {
    return cloneCategories(defaultCategories);
  }
}

function saveCategories() {
  localStorage.setItem(CATEGORY_KEY, JSON.stringify(categories));
}

function totals() {
  const currentMonth = new Date().toISOString().slice(0, 7);

  return records.reduce((sum, item) => {
    const amount = Number(item.amount);
    const isThisMonth = String(item.date).startsWith(currentMonth);

    if (item.date === today && ["expense", "fixed"].includes(item.type)) sum.today += amount;
    if (isThisMonth && ["expense", "fixed"].includes(item.type)) sum.expense += amount;
    if (isThisMonth && item.type === "income") sum.income += amount;
    if (["savings", "investment"].includes(item.type)) sum.assets += amount;

    return sum;
  }, { today: 0, income: 0, expense: 0, assets: 0 });
}

function byNewest(a, b) {
  return String(b.date).localeCompare(String(a.date));
}

function groupTotals(items, key) {
  return items.reduce((map, item) => {
    const name = item[key] || "Other";
    map[name] = (map[name] || 0) + Number(item.amount);
    return map;
  }, {});
}

function recordRow(item, withDelete = false) {
  const note = item.note ? `<p>${escapeHtml(item.note)}</p>` : "";
  const deleteButton = withDelete
    ? `<button class="mini-delete" data-delete="${escapeHtml(item.id)}">Delete</button>`
    : "";

  return `
    <div class="list-row">
      <div>
        <strong>${escapeHtml(item.category)}</strong>
        <small>${escapeHtml(typeLabels[item.type])} · ${escapeHtml(item.account || "Cash")} · ${escapeHtml(item.date)}</small>
        ${note}
      </div>
      <div class="row-actions">
        <span class="amount ${escapeHtml(item.type)}">${money(item.amount)}</span>
        ${deleteButton}
      </div>
    </div>
  `;
}

function renderSummary() {
  const sum = totals();
  document.getElementById("todaySpend").textContent = money(sum.today);
  document.getElementById("monthlyBalance").textContent = money(sum.income - sum.expense);
  document.getElementById("monthlyIncome").textContent = money(sum.income);
  document.getElementById("monthlyExpense").textContent = money(sum.expense);
  document.getElementById("assetTotal").textContent = money(sum.assets);
}

function renderTrack() {
  const recent = [...records].sort(byNewest).slice(0, 5).map((item) => recordRow(item, true)).join("");
  const typeOptions = recordTypes.map((type) => `<option value="${type}">${typeLabels[type]}</option>`).join("");
  const categoryOptions = categories.expense.map((category) => `<option>${escapeHtml(category)}</option>`).join("");

  document.getElementById("track").innerHTML = `
    <section class="card">
      <h2>快速记账 Quick Add</h2>
      <form id="recordForm" class="form-grid">
        <label>类型 Type
          <select id="typeInput" name="type">${typeOptions}</select>
        </label>
        <label>分类 Category
          <select id="categoryInput" name="category">${categoryOptions}</select>
        </label>
        <label>金额 Amount
          <input name="amount" type="number" min="0.01" step="0.01" placeholder="RM 0.00" required>
        </label>
        <label>账户 Account
          <input name="account" placeholder="TNG / Cash / Bank">
        </label>
        <label>日期 Date
          <input name="date" type="date" value="${today}" required>
        </label>
        <label class="full">备注 Note
          <input name="note" placeholder="Lunch, salary, DCA...">
        </label>
        <button class="primary-btn full" type="submit">Add Record 添加</button>
        <div id="formMessage" class="message full"></div>
      </form>
    </section>

    <section class="card">
      <h2>最近记录 Recent</h2>
      <div class="list">${recent || '<p class="empty">No records yet.</p>'}</div>
    </section>
  `;

  const typeInput = document.getElementById("typeInput");
  const categoryInput = document.getElementById("categoryInput");
  typeInput.addEventListener("change", () => {
    categoryInput.innerHTML = categories[typeInput.value]
      .map((category) => `<option>${escapeHtml(category)}</option>`)
      .join("");
  });
  document.getElementById("recordForm").addEventListener("submit", addRecord);
  wireDeleteButtons();
}

function renderFixed() {
  const fixed = records.filter((item) => item.type === "fixed").sort(byNewest);
  const total = fixed.reduce((sum, item) => sum + Number(item.amount), 0);

  document.getElementById("fixed").innerHTML = `
    <section class="card">
      <h2>固定付款 Fixed Payments</h2>
      <div class="stats-grid">
        <div class="stat-box"><strong>${money(total)}</strong>每月固定 Monthly</div>
        <div class="stat-box"><strong>${fixed.length}</strong>项目 Items</div>
      </div>
    </section>
    <section class="card">
      <h2>付款列表 Payment List</h2>
      <div class="list">${fixed.map((item) => recordRow(item, true)).join("") || '<p class="empty">No fixed payments yet.</p>'}</div>
    </section>
  `;
  wireDeleteButtons();
}

function renderStats() {
  const sum = totals();
  const expenseItems = records.filter((item) => ["expense", "fixed"].includes(item.type));
  const categoryTotals = groupTotals(expenseItems, "category");
  const max = Math.max(...Object.values(categoryTotals), 1);
  const bars = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .map(([category, amount]) => `
      <div>
        <div class="bar-label"><span>${escapeHtml(category)}</span><strong>${money(amount)}</strong></div>
        <div class="bar"><span style="width: ${Math.max(5, (amount / max) * 100)}%"></span></div>
      </div>
    `)
    .join("");

  document.getElementById("stats").innerHTML = `
    <section class="card">
      <h2>统计 Stats</h2>
      <div class="stats-grid">
        <div class="stat-box"><strong>${money(sum.income)}</strong>月收入 Income</div>
        <div class="stat-box"><strong>${money(sum.expense)}</strong>月支出 Expense</div>
        <div class="stat-box"><strong>${money(sum.income - sum.expense)}</strong>结余 Balance</div>
        <div class="stat-box"><strong>${money(sum.assets)}</strong>资产 Assets</div>
      </div>
    </section>
    <section class="card">
      <h2>支出分类 Category Spend</h2>
      <div class="bar-list">${bars || '<p class="empty">No spending yet.</p>'}</div>
    </section>
  `;
}

function renderAssets() {
  const assetItems = records.filter((item) => ["savings", "investment"].includes(item.type)).sort(byNewest);
  const grouped = groupTotals(assetItems, "type");

  document.getElementById("assets").innerHTML = `
    <section class="card">
      <h2>资产 Assets</h2>
      <div class="stats-grid">
        <div class="stat-box"><strong>${money(grouped.savings || 0)}</strong>储蓄 Savings</div>
        <div class="stat-box"><strong>${money(grouped.investment || 0)}</strong>投资 Investment</div>
      </div>
    </section>
    <section class="card">
      <h2>资产记录 Asset Records</h2>
      <div class="list">${assetItems.map((item) => recordRow(item, true)).join("") || '<p class="empty">No assets yet.</p>'}</div>
    </section>
  `;
  wireDeleteButtons();
}

function renderHistory() {
  const rows = [...records].sort(byNewest).map((item) => recordRow(item, true)).join("");

  document.getElementById("history").innerHTML = `
    <section class="card">
      <h2>记录 History</h2>
      <label>搜索 Search
        <input id="historySearch" placeholder="category, account, note">
      </label>
    </section>
    <section class="card">
      <div id="historyList" class="list">${rows || '<p class="empty">No records yet.</p>'}</div>
    </section>
  `;

  document.getElementById("historySearch").addEventListener("input", (event) => {
    const query = event.target.value.toLowerCase();
    const filtered = records.filter((item) => JSON.stringify(item).toLowerCase().includes(query));
    document.getElementById("historyList").innerHTML = filtered
      .sort(byNewest)
      .map((item) => recordRow(item, true))
      .join("") || '<p class="empty">No matching records.</p>';
    wireDeleteButtons();
  });
  wireDeleteButtons();
}

function renderSettings() {
  document.getElementById("settings").innerHTML = `
    <section class="card">
      <h2>设置 Settings</h2>
      <div class="button-row">
        <button class="ghost-btn" id="exportBtn">导出 CSV Export</button>
        <label class="ghost-btn" for="importInput">导入 CSV Import</label>
        <input id="importInput" type="file" accept=".csv,text/csv" hidden>
        <button class="danger-btn" id="resetBtn">清除 Reset</button>
      </div>
      <p id="settingsMessage" class="message"></p>
    </section>
    <section class="card">
      <h2>分类 Categories</h2>
      <form id="categoryForm" class="category-form">
        <label>类型 Type
          <select name="type">
            ${recordTypes.map((type) => `<option value="${type}">${typeLabels[type]}</option>`).join("")}
          </select>
        </label>
        <label>新分类 New Category
          <input name="category" placeholder="Shopping 购物" required>
        </label>
        <button class="primary-btn" type="submit">Add Category 添加</button>
      </form>
      ${Object.entries(categories).map(([type, list]) => `
        <div class="category-group">
          <h3>${typeLabels[type]}</h3>
          <div class="category-chips">
            ${list.map((category) => `
              <button class="category-chip" type="button" data-category-type="${type}" data-category-name="${escapeHtml(category)}">
                <span>${escapeHtml(category)}</span>
                <b aria-hidden="true">×</b>
              </button>
            `).join("")}
          </div>
        </div>
      `).join("")}
    </section>
  `;

  document.getElementById("exportBtn").addEventListener("click", exportCsv);
  document.getElementById("importInput").addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (file) importCsv(file);
    event.target.value = "";
  });
  document.getElementById("resetBtn").addEventListener("click", resetData);
  document.getElementById("categoryForm").addEventListener("submit", addCategory);
  wireCategoryButtons();
}

function renderAll() {
  renderSummary();
  renderTrack();
  renderFixed();
  renderStats();
  renderAssets();
  renderHistory();
  renderSettings();
}

function addRecord(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const amount = Number(formData.get("amount"));
  const type = formData.get("type");
  const category = formData.get("category");
  const date = formData.get("date");
  const message = document.getElementById("formMessage");

  if (!recordTypes.includes(type) || !category || !date || !Number.isFinite(amount) || amount <= 0) {
    message.textContent = "Please enter valid type, category, date, and amount.";
    return;
  }

  records.unshift({
    id: makeId(),
    type,
    amount,
    category,
    account: String(formData.get("account") || "Cash").trim(),
    note: String(formData.get("note") || "").trim(),
    date
  });

  saveRecords();
  form.reset();
  renderAll();
}

function deleteRecord(id) {
  records = records.filter((item) => item.id !== id);
  saveRecords();
  renderAll();
}

function addCategory(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const type = formData.get("type");
  const category = String(formData.get("category") || "").trim();

  if (!recordTypes.includes(type) || !category) {
    setSettingsMessage("Choose a type and enter a category name.");
    return;
  }

  const exists = categories[type].some((item) => item.toLowerCase() === category.toLowerCase());
  if (exists) {
    setSettingsMessage("This category already exists.");
    return;
  }

  categories[type].push(category);
  saveCategories();
  renderAll();
  setSettingsMessage(`Added category: ${category}`);
}

function removeCategory(type, category) {
  if (!recordTypes.includes(type)) return;
  categories[type] = categories[type].filter((item) => item !== category);

  if (categories[type].length === 0) {
    categories[type] = [...defaultCategories[type]];
  }

  saveCategories();
  renderAll();
  setSettingsMessage(`Removed category: ${category}`);
}

function wireDeleteButtons() {
  document.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => deleteRecord(button.dataset.delete));
  });
}

function wireCategoryButtons() {
  document.querySelectorAll("[data-category-type][data-category-name]").forEach((button) => {
    button.addEventListener("click", () => {
      removeCategory(button.dataset.categoryType, button.dataset.categoryName);
    });
  });
}

function csvEscape(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function exportCsv() {
  const header = ["date", "type", "category", "amount", "account", "note"];
  const rows = records.map((item) => header.map((key) => csvEscape(item[key])).join(","));
  const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `MoneyHome_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  setSettingsMessage("CSV exported.");
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell);
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

function importCsv(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const rows = parseCsv(String(reader.result || ""));
      const [header, ...body] = rows;
      const expected = ["date", "type", "category", "amount", "account", "note"];

      if (!header || expected.some((key, index) => header[index] !== key)) {
        throw new Error("CSV headers must match Money Home export format.");
      }

      const imported = body.map((row) => {
        const item = Object.fromEntries(expected.map((key, index) => [key, row[index] || ""]));
        const amount = Number(item.amount);

        if (!recordTypes.includes(item.type) || !item.date || !item.category || !Number.isFinite(amount) || amount <= 0) {
          throw new Error("CSV contains an invalid record.");
        }

        return {
          id: makeId(),
          type: item.type,
          amount,
          category: item.category,
          account: item.account || "Cash",
          note: item.note || "",
          date: item.date
        };
      });

      imported.forEach((item) => {
        if (!categories[item.type].includes(item.category)) {
          categories[item.type].push(item.category);
        }
      });

      records = [...imported, ...records];
      saveCategories();
      saveRecords();
      renderAll();
      setSettingsMessage(`${imported.length} records imported.`);
    } catch (error) {
      setSettingsMessage(error.message);
    }
  };
  reader.readAsText(file);
}

function resetData() {
  if (!confirm("Clear all Money Home data?")) return;
  records = [];
  saveRecords();
  renderAll();
  setSettingsMessage("All records cleared.");
}

function setSettingsMessage(text) {
  const message = document.getElementById("settingsMessage");
  if (message) message.textContent = text;
}

document.querySelectorAll(".tab").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((tab) => tab.classList.remove("active"));
    document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
    button.classList.add("active");
    document.getElementById(button.dataset.tab).classList.add("active");
  });
});

renderAll();
