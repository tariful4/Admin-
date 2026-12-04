import { dbAuth, dbApp, dbChat } from "./database.js";
import {
  collection, doc, getDocs, setDoc, updateDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import {
  ref, get, set, update, remove
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

const sourceSelect = document.getElementById("sourceSelect");
const dbSelect = document.getElementById("dbSelect");
const pathInput = document.getElementById("pathInput");
const searchInput = document.getElementById("searchInput");
const loadBtn = document.getElementById("loadBtn");
const newBtn = document.getElementById("newBtn");
const saveBtn = document.getElementById("saveBtn");
const deleteSelectedBtn = document.getElementById("deleteSelectedBtn");
const docIdInput = document.getElementById("docIdInput");
const jsonEditor = document.getElementById("jsonEditor");
const listEl = document.getElementById("list");
const countEl = document.getElementById("count");
const statusEl = document.getElementById("status");

let records = [];

function setStatus(msg, isError = false) {
  statusEl.textContent = msg;
  statusEl.style.color = isError ? "#fca5a5" : "#86efac";
}

function getTarget() {
  if (sourceSelect.value !== "custom") {
    const [db, path] = sourceSelect.value.split(":");
    return { db, path };
  }
  return { db: dbSelect.value, path: pathInput.value.trim() };
}

sourceSelect.addEventListener("change", () => {
  if (sourceSelect.value === "custom") {
    dbSelect.style.display = "inline-block";
  } else {
    dbSelect.style.display = "none";
    const [, path] = sourceSelect.value.split(":");
    pathInput.value = path;
    loadData();
  }
});

searchInput.addEventListener("input", renderList);

newBtn.addEventListener("click", () => {
  docIdInput.value = "";
  jsonEditor.value = JSON.stringify({}, null, 2);
  setStatus("New record ready. Enter ID/Key and JSON, then click Save / Update.");
});

async function loadData() {
  const { db, path } = getTarget();
  if (!path) return setStatus("Path cannot be empty.", true);

  setStatus("Loading...");
  records = [];

  try {
    if (db === "auth" || db === "app") {
      const firestore = db === "auth" ? dbAuth : dbApp;
      const snap = await getDocs(collection(firestore, path));
      snap.forEach((d) => {
        records.push({ id: d.id, data: d.data() });
      });
    } else {
      const snap = await get(ref(dbChat, path));
      if (snap.exists()) {
        const val = snap.val();
        if (val && typeof val === "object") {
          for (const [id, data] of Object.entries(val)) {
            records.push({ id, data });
          }
        }
      }
    }
    renderList();
    setStatus(`Loaded ${records.length} records from ${db}:${path}`);
  } catch (err) {
    setStatus(`Load failed: ${err.message}`, true);
  }
}

function renderList() {
  const q = searchInput.value.trim().toLowerCase();
  const filtered = records.filter((r) => {
    const text = `${r.id} ${JSON.stringify(r.data)}`.toLowerCase();
    return !q || text.includes(q);
  });

  countEl.textContent = filtered.length;
  listEl.innerHTML = "";

  for (const item of filtered) {
    const div = document.createElement("div");
    div.className = "item";

    const preview = JSON.stringify(item.data).slice(0, 140);
    div.innerHTML = `
      <div class="item-top">
        <span class="key">${escapeHtml(item.id)}</span>
      </div>
      <div style="font-size:12px; color:#cbd5e1; margin-top:4px; word-break:break-all;">${escapeHtml(preview)}</div>
      <div class="actions">
        <button class="secondary edit-btn">Edit</button>
        <button class="danger del-btn">Delete</button>
      </div>
    `;

    div.querySelector(".edit-btn").addEventListener("click", () => {
      docIdInput.value = item.id;
      jsonEditor.value = JSON.stringify(item.data, null, 2);
      setStatus(`Editing ${item.id}`);
    });

    div.querySelector(".del-btn").addEventListener("click", () => {
      deleteRecord(item.id);
    });

    listEl.appendChild(div);
  }
}

saveBtn.addEventListener("click", async () => {
  const { db, path } = getTarget();
  const id = docIdInput.value.trim();
  if (!path || !id) return setStatus("Path and ID/Key are required.", true);

  let parsed;
  try {
    parsed = JSON.parse(jsonEditor.value);
  } catch {
    return setStatus("Invalid JSON format.", true);
  }

  try {
    if (db === "auth" || db === "app") {
      const firestore = db === "auth" ? dbAuth : dbApp;
      await setDoc(doc(firestore, path, id), parsed, { merge: false });
    } else {
      await set(ref(dbChat, `${path}/${id}`), parsed);
    }
    setStatus(`Saved ${id} in ${db}:${path}`);
    await loadData();
  } catch (err) {
    setStatus(`Save failed: ${err.message}`, true);
  }
});

deleteSelectedBtn.addEventListener("click", () => {
  const id = docIdInput.value.trim();
  if (!id) return setStatus("Enter an ID/Key to delete.", true);
  deleteRecord(id);
});

async function deleteRecord(id) {
  const { db, path } = getTarget();
  if (!confirm(`Delete "${id}" from ${db}:${path}?`)) return;

  try {
    if (db === "auth" || db === "app") {
      const firestore = db === "auth" ? dbAuth : dbApp;
      await deleteDoc(doc(firestore, path, id));
    } else {
      await remove(ref(dbChat, `${path}/${id}`));
    }
    if (docIdInput.value.trim() === id) {
      docIdInput.value = "";
      jsonEditor.value = "";
    }
    setStatus(`Deleted ${id} from ${db}:${path}`);
    await loadData();
  } catch (err) {
    setStatus(`Delete failed: ${err.message}`, true);
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

loadBtn.addEventListener("click", loadData);
loadData();
