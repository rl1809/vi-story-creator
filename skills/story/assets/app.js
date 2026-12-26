// Chủ đề sáng/tối lưu cục bộ trên trình duyệt; mặc định theo hệ thống.
const THEME_KEY = "story_dashboard_theme";
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
let themeChoice = null;
try {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "light" || saved === "dark") themeChoice = saved;
} catch {}

function effectiveTheme() {
  return themeChoice || (systemDark.matches ? "dark" : "light");
}

function applyTheme() {
  if (themeChoice) document.documentElement.dataset.theme = themeChoice;
  else delete document.documentElement.dataset.theme;
  const button = document.querySelector("#themeButton");
  if (!button) return;
  const label = effectiveTheme() === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối";
  button.title = label;
  button.setAttribute("aria-label", label);
}

applyTheme();

const state = {
  workspace: null,
  activeView: "projects",
  activeFile: null,
  originalContent: "",
  dirty: false,
  mode: "edit",
  restored: false,
  showLineNumbers: true,
  filter: "",
  loadingFile: false,
  saving: false,
  deleting: false,
  searching: false,
  searchResults: [],
  searchTruncation: null,
  searchSequence: 0,
  searchTimer: null,
  // Ghi nhớ trạng thái đóng/mở thư mục của tác giả khi vẽ lại cây tệp
  expandedDirs: new Set(),
  revealTreePath: null,
  collapsedDirs: new Set(),
  // Đồng bộ và cập nhật nóng từ bên ngoài
  pendingExternalFile: null,
  dismissedExternalVersion: null,
  externalDeleted: false,
  syncHintTimer: null,
  syncInFlight: false,
  syncQueuedPaths: null,
  lastFocusCheckMs: 0,
  eventSource: null,
  offlineGraceTimer: null,
};

const elements = {
  workspaceIdentity: document.querySelector("#workspaceIdentity"),
  workspaceName: document.querySelector("#workspaceName"),
  connectionStatus: document.querySelector("#connectionStatus"),
  syncHint: document.querySelector("#syncHint"),
  syncHintLabel: document.querySelector("#syncHintLabel"),
  treeSearch: document.querySelector("#treeSearch"),
  librariesBadge: document.querySelector("#librariesBadge"),
  projectsBadge: document.querySelector("#projectsBadge"),
  archiveTabs: [...document.querySelectorAll(".archive-tabs [role='tab']")],
  treePanel: document.querySelector("#treePanel"),
  treeLoading: document.querySelector("#treeLoading"),
  fileTree: document.querySelector("#fileTree"),
  refreshButton: document.querySelector("#refreshButton"),
  themeButton: document.querySelector("#themeButton"),
  mobileBackButton: document.querySelector("#mobileBackButton"),
  editorEmpty: document.querySelector("#editorEmpty"),
  emptyQuickOpen: document.querySelector("#emptyQuickOpen"),
  editorWorkspace: document.querySelector("#editorWorkspace"),
  externalUpdateBanner: document.querySelector("#externalUpdateBanner"),
  externalUpdateMessage: document.querySelector("#externalUpdateMessage"),
  loadExternalButton: document.querySelector("#loadExternalButton"),
  dismissExternalButton: document.querySelector("#dismissExternalButton"),
  editorBody: document.querySelector("#editorBody"),
  editorContainer: document.querySelector("#editorContainer"),
  lineNumbersGutter: document.querySelector("#lineNumbersGutter"),
  lineNumbersButton: document.querySelector("#lineNumbersButton"),
  editorTitle: document.querySelector("#editorTitle"),
  prevChapter: document.querySelector("#prevChapter"),
  pairChapter: document.querySelector("#pairChapter"),
  nextChapter: document.querySelector("#nextChapter"),
  breadcrumbs: document.querySelector("#breadcrumbs"),
  dirtyStatus: document.querySelector("#dirtyStatus"),
  documentMeta: document.querySelector("#documentMeta"),
  editorInput: document.querySelector("#editorInput"),
  previewPane: document.querySelector("#previewPane"),
  modeButtons: [...document.querySelectorAll(".mode-switch button")],
  deleteButton: document.querySelector("#deleteButton"),
  saveButton: document.querySelector("#saveButton"),
  cursorPosition: document.querySelector("#cursorPosition"),
  toastRegion: document.querySelector("#toastRegion"),
  conflictDialog: document.querySelector("#conflictDialog"),
  conflictDescription: document.querySelector("#conflictDescription"),
  closeConflictButton: document.querySelector("#closeConflictButton"),
  copyConflictButton: document.querySelector("#copyConflictButton"),
  reloadConflictButton: document.querySelector("#reloadConflictButton"),
  forceSaveConflictButton: document.querySelector("#forceSaveConflictButton"),
  truncationNotice: null,
};

class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function requestJson(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    setConnection("offline", "Mất kết nối");
    throw new ApiError(0, "network_error", "Không thể kết nối tới dịch vụ Dashboard cục bộ");
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.code || "request_failed",
      payload?.error?.message || `Yêu cầu thất bại (${response.status})`,
      payload?.error || null,
    );
  }
  setConnection("online", "");
  return payload;
}

function setConnection(status, label) {
  if (!elements.connectionStatus) return;
  if (status === "online") {
    window.clearTimeout(state.offlineGraceTimer);
    state.offlineGraceTimer = null;
  }
  elements.connectionStatus.dataset.state = status;
  const textEl = elements.connectionStatus.querySelector("span:last-child");
  if (textEl) textEl.textContent = label || "";
}

function showSyncHint(label = "Đã đồng bộ") {
  if (!elements.syncHint) return;
  if (elements.syncHintLabel && elements.syncHintLabel.textContent !== label) {
    elements.syncHintLabel.textContent = label;
  }
  elements.syncHint.dataset.visible = "true";
  window.clearTimeout(state.syncHintTimer);
  state.syncHintTimer = window.setTimeout(() => {
    if (elements.syncHint) elements.syncHint.dataset.visible = "false";
  }, 1500);
}

function showToast(message, kind = "success") {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.dataset.kind = kind;
  const text = document.createElement("p");
  text.textContent = message;
  toast.append(text);
  elements.toastRegion.append(toast);
  window.setTimeout(() => toast.remove(), 4200);
}

function formatNumber(value) {
  return new Intl.NumberFormat("vi-VN").format(value || 0);
}

function countCharacters(content) {
  const cleaned = content.replace(/[^\p{L}\p{N}\s]/gu, " ").trim();
  return cleaned ? cleaned.split(/\s+/).filter(Boolean).length : 0;
}

// Textarea luôn dùng LF: chuẩn hóa khi đọc và khôi phục kiểu xuống dòng gốc khi ghi,
// tránh ghi lại toàn bộ file CRLF và làm sai trạng thái chưa lưu.
function detectEol(content) {
  let crlf = 0;
  let lf = 0;
  let cr = 0;
  for (let index = 0; index < content.length; index += 1) {
    if (content[index] === "\r") {
      if (content[index + 1] === "\n") {
        crlf += 1;
        index += 1;
      } else {
        cr += 1;
      }
    } else if (content[index] === "\n") {
      lf += 1;
    }
  }
  // Khôi phục theo kiểu xuống dòng chiếm đa số (LF/CRLF/CR).
  
  if (crlf > lf) return "\r\n";
  if (lf > 0) return "\n";
  if (cr > 0) return "\r";
  return "\n";
}

function normalizeEol(content) {
  return content.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
}

function applyEol(content, eol) {
  return !eol || eol === "\n" ? content : content.replaceAll("\n", eol);
}

function fileExtension(name) {
  const index = name.lastIndexOf(".");
  return index >= 0 ? name.slice(index + 1) : "";
}

function isMarkdownFile(file) {
  return fileExtension(file?.name || "").toLowerCase() === "md";
}

function relativeParentPath(fullPath) {
  if (!fullPath) return "";
  const parts = fullPath.split("/").filter(Boolean);
  if (parts.length <= 1) return "";
  const parents = parts.slice(0, -1);
  if (parents.length > 1 && ["truyen-dai", "truyen-ngan", "kho-phan-tich"].includes(parents[0])) {
    parents.shift();
  }
  return parents.join(" / ");
}

function iconSvg(kind) {
  if (kind === "folder") {
    return `<svg class="tree-icon folder-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6.5h6l2 2h9v10h-17z"></path></svg>`;
  }
  return `<svg class="tree-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h8l4 4v13H6z"></path><path d="M14 3.5v4h4M9 12h6M9 16h5"></path></svg>`;
}

function entryKey(node) {
  return `${node.type}:${node.path}`;
}

function syncDirectoryStatusRows(list, node) {
  const desired = [];
  if (node.loading) {
    desired.push({ kind: "loading", text: "Đang đọc thư mục…" });
  } else if (node.loadError) {
    desired.push({ kind: "error", text: "Tải thư mục thất bại, bấm để thử lại", action: () => loadDirectory(node) });
  } else if (node.loaded && node.children.length === 0) {
    desired.push({ kind: "empty", text: "Thư mục trống" });
  }
  if (node.nextCursor && !node.loading) {
    desired.push({ kind: "more", text: "Tải thêm", action: () => loadDirectory(node, { append: true }) });
  }

  const existing = [...(list.children || [])].filter((el) => el.dataset?.statusKind);
  if (
    existing.length === desired.length &&
    existing.every((el, idx) => el.dataset.statusKind === desired[idx].kind)
  ) {
    return;
  }
  existing.forEach((el) => el.remove());
  desired.forEach((spec) => {
    const row = document.createElement("li");
    row.className = "tree-inline-status";
    row.dataset.statusKind = spec.kind;
    if (spec.action) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = spec.text;
      button.addEventListener("click", spec.action);
      row.append(button);
    } else {
      row.textContent = spec.text;
    }
    list.append(row);
  });
}

function createTreeEntry(node, depth = 0, { isSearchResult = false } = {}) {
  const item = document.createElement("li");
  item.dataset.entryKey = entryKey(node);
  if (node.type === "directory") {
    const details = document.createElement("details");
    details.dataset.path = node.path;
    details.dataset.name = node.name;
    details.__treeNode = node;
    const shouldOpen =
      state.expandedDirs.has(node.path) ||
      (depth === 0 && !state.collapsedDirs.has(node.path));
    details.open = shouldOpen;
    // Chỉ lưu thao tác mở/đóng thủ công của người dùng.
    let recorded = shouldOpen;
    details.addEventListener("toggle", () => {
      if (details.open === recorded) return;
      recorded = details.open;
      const currentNode = details.__treeNode || node;
      if (details.open) {
        state.expandedDirs.add(currentNode.path);
        state.collapsedDirs.delete(currentNode.path);
        if (!currentNode.loaded && !currentNode.loading) loadDirectory(currentNode);
      } else {
        state.expandedDirs.delete(currentNode.path);
        state.collapsedDirs.add(currentNode.path);
      }
    });
    const summary = document.createElement("summary");
    summary.innerHTML = iconSvg("folder");
    const label = document.createElement("span");
    label.className = "tree-label";
    label.textContent = node.name;
    summary.append(label);
    details.append(summary);

    const list = document.createElement("ul");
    node.children.forEach((child) => {
      const childItem = createTreeEntry(child, depth + 1);
      if (childItem) list.append(childItem);
    });
    syncDirectoryStatusRows(list, node);
    details.append(list);
    item.append(details);
    if (shouldOpen && !node.loaded && !node.loading && !node.loadError && !node.loadQueued) {
      node.loadQueued = true;
      window.queueMicrotask(() => {
        node.loadQueued = false;
        if (!node.loaded && !node.loading && !node.loadError) loadDirectory(node);
      });
    }
    return item;
  }

  const button = document.createElement("button");
  button.type = "button";
  button.className = isSearchResult ? "file-row search-result-row" : "file-row";
  button.dataset.path = node.path;
  button.dataset.active = String(state.activeFile?.path === node.path);
  button.disabled = !node.editable;
  button.title = node.editable ? node.path : `${node.path} (chỉ xem, không chỉnh sửa trực tiếp)`;
  button.innerHTML = iconSvg("file");

  if (isSearchResult) {
    const textWrap = document.createElement("span");
    textWrap.className = "search-result-text";
    const label = document.createElement("span");
    label.className = "tree-label";
    label.textContent = node.name;
    textWrap.append(label);
    const parent = relativeParentPath(node.path);
    if (parent) {
      const sub = document.createElement("span");
      sub.className = "search-result-path";
      sub.textContent = parent;
      textWrap.append(sub);
    }
    button.append(textWrap);
  } else {
    const label = document.createElement("span");
    label.className = "tree-label";
    label.textContent = node.name;
    button.append(label);
  }

  const ext = fileExtension(node.name).toLowerCase();
  if (ext && ext !== "md" && node.editable) {
    const extension = document.createElement("span");
    extension.className = "file-ext";
    extension.textContent = ext;
    button.append(extension);
  }
  if (node.editable) {
    button.addEventListener("click", () => openFile(node.path));
  }
  item.append(button);
  return item;
}

function patchTreeList(list, nodes, depth = 0, parentNode = null) {
  const existingByKey = new Map();
  const statusNodes = [];
  for (const child of [...(list.children || [])]) {
    if (child.dataset?.statusKind) {
      statusNodes.push(child);
    } else if (child.dataset?.entryKey) {
      existingByKey.set(child.dataset.entryKey, child);
    } else {
      child.remove();
    }
  }

  const wantedKeys = new Set(nodes.map((node) => entryKey(node)));
  for (const [key, el] of existingByKey) {
    if (!wantedKeys.has(key)) {
      el.remove();
      existingByKey.delete(key);
    }
  }

  const anchor = statusNodes[0] || null;
  let cursorIndex = 0;
  for (const node of nodes) {
    const key = entryKey(node);
    let li = existingByKey.get(key);
    if (!li) {
      li = createTreeEntry(node, depth);
      const currentAtCursor = list.children?.[cursorIndex] || anchor;
      if (currentAtCursor && list.insertBefore) {
        list.insertBefore(li, currentAtCursor);
      } else {
        list.append(li);
      }
    } else {
      const currentAtCursor = list.children?.[cursorIndex];
      if (currentAtCursor && currentAtCursor !== li && list.insertBefore) {
        list.insertBefore(li, currentAtCursor);
      }
      if (node.type === "directory") {
        const details = li.querySelector(":scope > details");
        if (details) {
          details.__treeNode = node;
          const shouldOpen =
            state.expandedDirs.has(node.path) ||
            (depth === 0 && !state.collapsedDirs.has(node.path));
          if (shouldOpen && !details.open) {
            details.open = true;
          }
          if (shouldOpen && !node.loaded && !node.loading && !node.loadError && !node.loadQueued) {
            node.loadQueued = true;
            window.queueMicrotask(() => {
              node.loadQueued = false;
              if (!node.loaded && !node.loading && !node.loadError) loadDirectory(node);
            });
          }
          const childUl = details.querySelector(":scope > ul");
          if (childUl) {
            patchTreeList(childUl, node.children || [], depth + 1, node);
          }
        }
      } else {
        const button = li.querySelector(":scope > .file-row");
        if (button) {
          const activeVal = String(state.activeFile?.path === node.path);
          if (button.dataset.active !== activeVal) button.dataset.active = activeVal;
          const nextDisabled = !node.editable;
          if (button.disabled !== nextDisabled) button.disabled = nextDisabled;
        }
      }
    }
    cursorIndex += 1;
  }

  if (parentNode) {
    syncDirectoryStatusRows(list, parentNode);
  }
}

function mergeDirectoryEntries(node, entries, append) {
  if (!append) {
    const previousByPath = new Map(
      (node.children || []).filter((entry) => entry.type === "directory").map((entry) => [entry.path, entry]),
    );
    node.children = entries.map((entry) => {
      if (entry.type === "directory" && previousByPath.has(entry.path)) {
        const prev = previousByPath.get(entry.path);
        prev.name = entry.name;
        return prev;
      }
      return entry;
    });
    return;
  }
  const existingPaths = new Set(node.children.map((entry) => entry.path));
  node.children.push(...entries.filter((entry) => !existingPaths.has(entry.path)));
}

async function loadDirectory(node, { append = false, quiet = false } = {}) {
  if (node.loading) return;
  node.loading = true;
  node.loadError = "";
  if (!quiet) renderTree();
  try {
    const cursor = append && node.nextCursor ? `&cursor=${encodeURIComponent(node.nextCursor)}` : "";
    const page = await requestJson(`/api/tree?path=${encodeURIComponent(node.path)}${cursor}`);
    mergeDirectoryEntries(node, page.entries, append);
    node.nextCursor = page.nextCursor;
    node.loaded = true;
  } catch (error) {
    node.loadError = error.message;
    if (!quiet) showToast(error.message, "error");
  } finally {
    node.loading = false;
    renderTree();
  }
}

// Chỉ cập nhật dòng đang chọn để giữ nguyên trạng thái mở thư mục.
function syncActiveRow() {
  const activePath = state.activeFile?.path;
  elements.fileTree.querySelectorAll(".file-row").forEach((row) => {
    const next = String(row.dataset.path === activePath);
    if (row.dataset.active !== next) row.dataset.active = next;
  });
}

function revealCurrentRow() {
  const path = state.revealTreePath;
  if (!path || state.activeFile?.path !== path || !elements.treePanel.clientHeight) return;
  const row = elements.fileTree.querySelector('.file-row[data-active="true"]');
  if (row && row.getClientRects().length) {
    row.scrollIntoView({ block: "nearest", inline: "nearest" });
    state.revealTreePath = null;
    return;
  }
  // Khi đang lọc hoặc ở tab khác thì hoãn tự cuộn tới tệp.
  if (state.filter.trim() || deduceViewForPath(path) !== state.activeView) return;
  // Khi tải lại luôn mở từ trang đầu và chỉ nạp thêm nhánh dẫn tới tệp hiện tại.
  const containsPath = (node) => node.type === "directory" &&
    (node.path === "." || path.startsWith(`${node.path}/`));
  let parent = state.workspace?.[state.activeView].find(containsPath);
  while (parent?.loaded && !parent.loading && !parent.loadError) {
    const child = parent.children.find((entry) => entry.path === path || containsPath(entry));
    if (!child || child.path === path) {
      // Nếu đã nạp hết nhánh mà không thấy tệp thì dừng định vị.
      if (child || !parent.nextCursor) state.revealTreePath = null;
      else loadDirectory(parent, { append: true });
      return;
    }
    parent = child;
  }
  if (!parent) state.revealTreePath = null;
}

function searchTruncationMessage() {
  const status = state.searchTruncation;
  if (!status) return "";
  const messages = [];
  if (status.byResults) {
    messages.push(
      `Có hơn ${formatNumber(status.limits.maxResults)} kết quả, chỉ hiện phần đầu — hãy nhập tên tệp cụ thể hơn`,
    );
  }
  if (status.byNodes) {
    messages.push(
      `Đã chạm giới hạn quét ${formatNumber(status.limits.maxNodes)} mục, hãy mở trực tiếp thư mục cần tìm`,
    );
  }
  if (status.byDepth) {
    messages.push(
      `Một số thư mục sâu hơn ${formatNumber(status.limits.maxDepth)} cấp không được quét tiếp`,
    );
  }
  if (status.byReadError) {
    const paths = status.scanErrors.map((entry) => entry.path).filter(Boolean);
    const shown = paths.slice(0, 3).join(", ") || "một số thư mục";
    const more = paths.length > 3 ? `và ${formatNumber(paths.length)} nơi khác` : "";
    messages.push(
      `Không thể đọc ${shown}${more}, kết quả tìm kiếm có thể chưa đầy đủ.`,
    );
  }
  return messages.join("；");
}

function renderTree() {
  elements.treeLoading.hidden = true;
  const query = state.filter.trim();
  const collection = query
    ? state.searchResults
    : state.workspace?.[state.activeView] || [];

  if (query && state.searching) {
    elements.fileTree.replaceChildren();
    const message = document.createElement("div");
    message.className = "tree-message";
    const text = document.createElement("p");
    text.textContent = `Đang tìm "${query}"…`;
    message.append(text);
    elements.fileTree.append(message);
    return;
  }

  if (!collection.length) {
    elements.fileTree.replaceChildren();
    const message = document.createElement("div");
    message.className = "tree-message";
    const text = document.createElement("p");
    text.textContent = query
      ? state.searchTruncation
        ? `Tìm kiếm chưa hoàn tất, chưa thể xác nhận "${query}"`
        : `Không tìm thấy "${query}"`
      : state.activeView === "libraries"
        ? "Chưa có kho phân tích nào"
        : "Chưa có dự án viết nào";
    message.append(text);
    elements.fileTree.append(message);
    const truncation = searchTruncationMessage();
    if (query && truncation) {
      const status = document.createElement("div");
      status.className = "tree-message";
      status.setAttribute("role", "status");
      const statusText = document.createElement("p");
      statusText.textContent = truncation;
      status.append(statusText);
      elements.fileTree.append(status);
    }
    if (!query) renderEmptyQuickOpen();
    return;
  }

  if (query) {
    elements.fileTree.replaceChildren();
    const list = document.createElement("ul");
    list.dataset.treeMode = "search";
    collection.forEach((node) => {
      const item = createTreeEntry(node, 0, { isSearchResult: true });
      if (item) list.append(item);
    });
    const truncation = searchTruncationMessage();
    if (truncation) {
      const status = document.createElement("li");
      status.className = "tree-inline-status";
      status.setAttribute("role", "status");
      status.textContent = truncation;
      list.append(status);
    }
    elements.fileTree.append(list);
    return;
  }

  // Cập nhật cây thư mục theo đường dẫn để không mất trạng thái đang mở.
  const existingRoot = elements.fileTree.querySelector?.(':scope > ul[data-tree-mode="browse"]');
  if (existingRoot && existingRoot.dataset?.view === state.activeView) {
    patchTreeList(existingRoot, collection, 0, null);
  } else {
    elements.fileTree.replaceChildren();
    const list = document.createElement("ul");
    list.dataset.treeMode = "browse";
    list.dataset.view = state.activeView;
    collection.forEach((node) => {
      const item = createTreeEntry(node, 0);
      if (item) list.append(item);
    });
    elements.fileTree.append(list);
  }
  if (state.revealTreePath) window.requestAnimationFrame(revealCurrentRow);
  renderEmptyQuickOpen();
}

function collectLoadedEditableFiles(nodes, limit = 3, out = []) {
  for (const node of nodes || []) {
    if (out.length >= limit) break;
    if (node.type === "file" && node.editable) {
      out.push(node);
    } else if (node.type === "directory" && node.loaded && node.children?.length) {
      collectLoadedEditableFiles(node.children, limit, out);
    }
  }
  return out;
}

function renderEmptyQuickOpen() {
  if (!elements.emptyQuickOpen) return;
  const files = collectLoadedEditableFiles(state.workspace?.[state.activeView] || [], 3);
  if (!files.length) {
    elements.emptyQuickOpen.hidden = true;
    elements.emptyQuickOpen.replaceChildren();
    return;
  }
  elements.emptyQuickOpen.replaceChildren();
  files.forEach((node) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "empty-quick-item";
    button.dataset.path = node.path;
    button.title = node.path;
    button.innerHTML = iconSvg("file");
    const name = document.createElement("span");
    name.className = "empty-quick-name";
    name.textContent = node.name;
    button.append(name);
    const parent = relativeParentPath(node.path);
    if (parent) {
      const sub = document.createElement("span");
      sub.className = "empty-quick-parent";
      sub.textContent = parent;
      button.append(sub);
    }
    button.addEventListener("click", () => openFile(node.path));
    elements.emptyQuickOpen.append(button);
  });
  elements.emptyQuickOpen.hidden = false;
}

function truncationMessage(scanErrors = []) {
  const paths = scanErrors.map((entry) => entry.path).filter(Boolean);
  const shown = paths.slice(0, 3).join(", ") || "một số thư mục";
  const more = paths.length > 3 ? `và ${formatNumber(paths.length)} nơi khác` : "";
  return `Không thể đọc ${shown}${more}. Hãy kiểm tra quyền truy cập rồi làm mới thư mục.`;
}

function renderTruncationNotice(limits, scanErrors) {
  if (!limits?.truncated) {
    elements.truncationNotice?.remove();
    elements.truncationNotice = null;
    return;
  }
  if (!elements.truncationNotice) {
    const notice = document.createElement("div");
    notice.id = "treeTruncationNotice";
    notice.className = "tree-message";
    notice.setAttribute("role", "status");
    notice.append(document.createElement("p"));
    elements.treePanel.insertBefore(notice, elements.fileTree);
    elements.truncationNotice = notice;
  }
  const nextText = truncationMessage(scanErrors);
  const p = elements.truncationNotice.querySelector("p");
  if (p.textContent !== nextText) p.textContent = nextText;
}

function renderWorkspace() {
  const { workspace, libraries, projects, limits, scanErrors } = state.workspace;
  if (elements.workspaceName.textContent !== workspace.name) {
    elements.workspaceName.textContent = workspace.name;
  }
  const tooltip = workspace.path;
  if (elements.workspaceIdentity && elements.workspaceIdentity.title !== tooltip) {
    elements.workspaceIdentity.title = tooltip;
  }
  const libCount = formatNumber(libraries.length);
  const projCount = formatNumber(projects.length);
  if (elements.librariesBadge.textContent !== libCount) {
    elements.librariesBadge.textContent = libCount;
  }
  if (elements.projectsBadge.textContent !== projCount) {
    elements.projectsBadge.textContent = projCount;
  }
  renderTruncationNotice(limits, scanErrors);
  renderTree();
}

function mergeRootTrees(previousNodes, nextNodes) {
  const prevByPath = new Map((previousNodes || []).map((node) => [node.path, node]));
  return (nextNodes || []).map((node) => {
    const prev = prevByPath.get(node.path);
    if (!prev) return node;
    return {
      ...node,
      children: prev.children || [],
      loaded: Boolean(prev.loaded),
      nextCursor: prev.nextCursor || null,
    };
  });
}

function collectLoadedDirectories(nodes, out = []) {
  for (const node of nodes || []) {
    if (node.type !== "directory") continue;
    if (node.loaded) {
      out.push(node);
      collectLoadedDirectories(node.children, out);
    }
  }
  return out;
}

function pathMatchesDirectory(changedPaths, dirPath) {
  if (!changedPaths || changedPaths.length === 0) return true;
  if (changedPaths.includes(".")) return true;
  if (dirPath === ".") return true;
  return changedPaths.some((p) => {
    if (!p) return false;
    if (p === dirPath || p.startsWith(`${dirPath}/`) || dirPath.startsWith(`${p}/`)) {
      return true;
    }
    const parent = p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : ".";
    return parent === dirPath;
  });
}

function pathMatchesFile(changedPaths, filePath) {
  if (!filePath) return false;
  if (!changedPaths || changedPaths.length === 0) return true;
  if (changedPaths.includes(".")) return true;
  return changedPaths.some((p) => p === filePath || filePath.startsWith(`${p}/`));
}

async function refreshDirectoryInBackground(node) {
  if (node.loading) return;
  try {
    const collected = [];
    let cursor = null;
    const targetCount = Math.max(200, (node.children || []).length);
    let lastNextCursor = null;
    do {
      const qs = cursor ? `&cursor=${encodeURIComponent(cursor)}` : "";
      const page = await requestJson(`/api/tree?path=${encodeURIComponent(node.path)}${qs}`);
      collected.push(...page.entries);
      lastNextCursor = page.nextCursor;
      cursor = page.nextCursor;
    } while (cursor && collected.length < targetCount);
    mergeDirectoryEntries(node, collected, false);
    node.nextCursor = lastNextCursor;
    node.loaded = true;
    node.loadError = "";
  } catch {
    // Làm mới nền thất bại không bật popup làm gián đoạn việc viết.
  }
}

async function refreshLoadedTreeQuietly(changedPaths = null) {
  if (!state.workspace) return;
  const fresh = await requestJson("/api/workspace");
  fresh.libraries = mergeRootTrees(state.workspace.libraries, fresh.libraries);
  fresh.projects = mergeRootTrees(state.workspace.projects, fresh.projects);
  state.workspace = fresh;

  const loadedDirs = [
    ...collectLoadedDirectories(state.workspace.libraries),
    ...collectLoadedDirectories(state.workspace.projects),
  ]
    .filter((dir) => pathMatchesDirectory(changedPaths, dir.path))
    .sort((a, b) => a.path.length - b.path.length);

  for (const dir of loadedDirs) {
    await refreshDirectoryInBackground(dir);
  }
  chapterDirectoryCache.clear();
  if (state.activeFile) void updateChapterNav();
  if (state.filter.trim()) {
    await searchWorkspaceQuietly(state.filter.trim());
  } else {
    renderWorkspace();
  }
}

async function searchWorkspaceQuietly(query) {
  if (state.searching) return;
  const sequence = ++state.searchSequence;
  try {
    const result = await requestJson(
      `/api/search?q=${encodeURIComponent(query)}&scope=${encodeURIComponent(state.activeView)}`,
    );
    if (sequence !== state.searchSequence) return;
    const prevKey = state.searchResults.map((r) => r.path).join("\n");
    const nextKey = result.results.map((r) => r.path).join("\n");
    state.searchResults = result.results;
    state.searchTruncation = result.truncated
      ? {
          ...(result.truncation || {
            byResults: true,
            byNodes: false,
            byDepth: false,
            byReadError: false,
          }),
          scanErrors: result.scanErrors || [],
          limits: result.limits,
        }
      : null;
    if (prevKey !== nextKey) renderTree();
  } catch {}
}

function showExternalUpdateBanner({ message, actionLabel, deleted = false }) {
  if (!elements.externalUpdateBanner) return;
  state.externalDeleted = deleted;
  if (elements.externalUpdateMessage && elements.externalUpdateMessage.textContent !== message) {
    elements.externalUpdateMessage.textContent = message;
  }
  if (elements.loadExternalButton) {
    elements.loadExternalButton.hidden = deleted;
    if (!deleted && elements.loadExternalButton.textContent !== actionLabel) {
      elements.loadExternalButton.textContent = actionLabel;
    }
  }
  if (elements.externalUpdateBanner.hidden) {
    elements.externalUpdateBanner.hidden = false;
  }
}

function hideExternalUpdateBanner() {
  state.pendingExternalFile = null;
  state.externalDeleted = false;
  if (elements.externalUpdateBanner && !elements.externalUpdateBanner.hidden) {
    elements.externalUpdateBanner.hidden = true;
  }
}

function applyExternalFileUpdate(fetched, { hintLabel = "Đã đồng bộ" } = {}) {
  const file = state.activeFile;
  if (!file || file.path !== fetched.path) return;
  const normalized = normalizeEol(fetched.content);
  const eol = detectEol(fetched.content);
  file.version = fetched.version;
  file.mtimeMs = fetched.mtimeMs;
  file.size = fetched.size;
  file.eol = eol;
  file.content = normalized;
  state.originalContent = normalized;
  state.dismissedExternalVersion = null;
  hideExternalUpdateBanner();

  if (state.mode === "preview") {
    const prevTop = elements.previewPane.scrollTop;
    const prevLeft = elements.previewPane.scrollLeft;
    elements.editorInput.value = normalized;
    renderPreviewContent();
    elements.previewPane.scrollTop = prevTop;
    elements.previewPane.scrollLeft = prevLeft;
  } else {
    const prevTop = elements.editorInput.scrollTop;
    const prevStart = Math.min(elements.editorInput.selectionStart || 0, normalized.length);
    const prevEnd = Math.min(elements.editorInput.selectionEnd || 0, normalized.length);
    const wasFocused = document.activeElement === elements.editorInput;
    elements.editorInput.value = normalized;
    if (wasFocused || typeof elements.editorInput.setSelectionRange === "function") {
      try {
        elements.editorInput.setSelectionRange(prevStart, prevEnd);
      } catch {}
    }
    elements.editorInput.scrollTop = prevTop;
    if (elements.lineNumbersGutter) {
      elements.lineNumbersGutter.scrollTop = prevTop;
    }
    scheduleLineNumbers();
  }
  setDirty(false);
  updateDocumentMeta();
  updateCursorPosition();
  if (hintLabel) showSyncHint(hintLabel);
}

async function syncActiveFileIfChanged({ source = "sse" } = {}) {
  const file = state.activeFile;
  if (!file || state.loadingFile || state.saving || state.deleting) return false;
  let fetched;
  try {
    fetched = await requestJson(`/api/file?path=${encodeURIComponent(file.path)}`);
  } catch (error) {
    if (state.activeFile !== file) return false;
    if (error instanceof ApiError && error.status === 404) {
      if (state.dirty) {
        showExternalUpdateBanner({
          message: "Tệp trên ổ đĩa đã bị xóa từ bên ngoài; bản nháp chưa lưu vẫn được giữ lại",
          actionLabel: "",
          deleted: true,
        });
      } else {
        showExternalUpdateBanner({
          message: "Tệp trên ổ đĩa đã bị xóa từ bên ngoài",
          actionLabel: "",
          deleted: true,
        });
      }
      return true;
    }
    return false;
  }

  if (state.activeFile !== file) return false;
  if (fetched.version === file.version) {
    hideExternalUpdateBanner();
    return false;
  }

  // Trạng thái có thay đổi chưa lưu: không ghi đè bản nháp, không cướp focus.
  if (state.dirty) {
    state.pendingExternalFile = fetched;
    if (source === "manual" || state.dismissedExternalVersion !== fetched.version) {
      showExternalUpdateBanner({
        message: "Tệp trên ổ đĩa đã thay đổi; bản nháp chưa lưu của bạn vẫn được giữ nguyên",
        actionLabel: "Tải bản trên đĩa",
      });
    }
    return true;
  }

  // Chế độ xem trước không có chỉnh sửa: cập nhật âm thầm giữ nguyên vị trí cuộn.
  if (state.mode === "preview") {
    applyExternalFileUpdate(fetched, { hintLabel: "Đã đồng bộ" });
    return true;
  }

  // Đang focus trong ô soạn thảo: hiện thanh thông báo thay vì đổi nội dung trực tiếp.
  const editorFocused = document.activeElement === elements.editorInput;
  if (editorFocused && source !== "manual") {
    state.pendingExternalFile = fetched;
    if (state.dismissedExternalVersion !== fetched.version) {
      showExternalUpdateBanner({
        message: "Tệp trên ổ đĩa đã được cập nhật",
        actionLabel: "Tải bản mới",
      });
    }
    return true;
  }

  // Chế độ soạn thảo sạch không focus: cập nhật âm thầm.
  applyExternalFileUpdate(fetched, { hintLabel: "Đã đồng bộ bản mới nhất từ đĩa" });
  return true;
}

async function handleWorkspaceChanged(paths = null) {
  if (state.syncInFlight) {
    if (state.syncQueuedPaths === null) {
      state.syncQueuedPaths = paths ? [...paths] : ["."];
    } else if (!paths || paths.includes(".")) {
      state.syncQueuedPaths = ["."];
    } else if (!state.syncQueuedPaths.includes(".")) {
      state.syncQueuedPaths.push(...paths);
    }
    return;
  }
  state.syncInFlight = true;
  try {
    const tasks = [];
    if (state.activeFile && pathMatchesFile(paths, state.activeFile.path)) {
      tasks.push(syncActiveFileIfChanged({ source: "sse" }));
    }
    tasks.push(refreshLoadedTreeQuietly(paths));
    await Promise.all(tasks);
  } catch {
    // Bỏ qua lỗi listener nền.
  } finally {
    state.syncInFlight = false;
    if (state.syncQueuedPaths !== null) {
      const nextPaths = state.syncQueuedPaths;
      state.syncQueuedPaths = null;
      void handleWorkspaceChanged(nextPaths);
    }
  }
}

function connectEventStream() {
  if (typeof EventSource === "undefined" || state.eventSource) return;
  try {
    const es = new EventSource("/api/events");
    state.eventSource = es;
    let wasDisconnected = false;

    es.addEventListener("ready", () => {
      const shouldResync = wasDisconnected;
      wasDisconnected = false;
      setConnection("online", "");
      if (shouldResync && state.workspace) {
        void handleWorkspaceChanged(["."]);
      }
    });

    es.addEventListener("changed", (event) => {
      let paths = ["."];
      try {
        const parsed = JSON.parse(event.data || "{}");
        if (Array.isArray(parsed.paths) && parsed.paths.length) {
          paths = parsed.paths;
        }
      } catch {}
      void handleWorkspaceChanged(paths);
    });

    es.addEventListener("error", () => {
      wasDisconnected = true;
      if (!state.offlineGraceTimer) {
        state.offlineGraceTimer = window.setTimeout(() => {
          state.offlineGraceTimer = null;
          if (state.eventSource && state.eventSource.readyState !== 1) {
            setConnection("offline", "Mất kết nối");
          }
        }, 1800);
      }
    });
  } catch {}
}

async function loadWorkspace({ announce = false } = {}) {
  window.clearTimeout(state.searchTimer);
  state.searchSequence += 1;
  const isInitialLoad = !state.workspace;
  if (isInitialLoad) {
    elements.treeLoading.hidden = false;
    elements.fileTree.replaceChildren();
  }
  try {
    if (isInitialLoad) {
      state.workspace = await requestJson("/api/workspace");
      chapterDirectoryCache.clear();
      state.searchResults = [];
      state.searchTruncation = null;
      state.searching = Boolean(state.filter.trim());
      if (state.activeFile) {
        expandParentDirs(state.activeFile.path);
        state.revealTreePath = state.activeFile.path;
      }
      renderWorkspace();
      if (!state.restored) await restoreViewState();
      if (state.filter.trim()) scheduleSearch();
      connectEventStream();
    } else {
      state.searching = false;
      await Promise.all([
        refreshLoadedTreeQuietly(null),
        state.activeFile ? syncActiveFileIfChanged({ source: "manual" }) : Promise.resolve(false),
      ]);
    }
    if (announce) showToast("Đã làm mới thư mục workspace");
  } catch (error) {
    elements.treeLoading.hidden = true;
    if (isInitialLoad) {
      const message = document.createElement("div");
      message.className = "tree-message";
      const text = document.createElement("p");
      text.textContent = error.message;
      message.append(text);
      elements.fileTree.replaceChildren(message);
    }
    showToast(error.message, "error");
  }
}

function confirmDiscard() {
  return !state.dirty || window.confirm("Bản thảo hiện tại còn thay đổi chưa lưu. Bạn có chắc muốn bỏ để mở tệp khác không?");
}

function setDirty(dirty) {
  state.dirty = dirty;
  elements.dirtyStatus.dataset.state = dirty ? "dirty" : "saved";
  elements.dirtyStatus.querySelector("span:last-child").textContent = dirty ? "Chưa lưu" : "Đã lưu";
  syncActionAvailability();
}

function syncActionAvailability() {
  const busy = state.loadingFile || state.saving || state.deleting;
  elements.saveButton.disabled = busy || !state.dirty;
  elements.deleteButton.disabled = busy || !state.activeFile;
}

function setSaving(saving) {
  state.saving = saving;
  elements.dirtyStatus.dataset.state = saving ? "saving" : state.dirty ? "dirty" : "saved";
  elements.dirtyStatus.querySelector("span:last-child").textContent = saving
    ? "Đang lưu"
    : state.dirty
      ? "Chưa lưu"
      : "Đã lưu";
  syncActionAvailability();
}

function renderBreadcrumbs(path) {
  elements.breadcrumbs.replaceChildren();
  const parts = path.split("/").filter(Boolean);
  const parents = parts.slice(0, -1);
  if (parents.length > 1 && ["truyen-dai", "truyen-ngan"].includes(parents[0])) {
    parents.shift();
  }
  const displayParts = parents.length ? parents : parts;
  elements.breadcrumbs.title = path;
  displayParts.forEach((part, index, list) => {
    const label = document.createElement("span");
    label.textContent = part;
    elements.breadcrumbs.append(label);
    if (index < list.length - 1) {
      const divider = document.createElement("i");
      divider.textContent = "/";
      elements.breadcrumbs.append(divider);
    }
  });
}

function updateDocumentMeta() {
  if (!state.activeFile) return;
  const content = elements.editorInput.value;
  const ext = fileExtension(state.activeFile.name).toLowerCase();
  const words = `${formatNumber(countCharacters(content))} từ`;
  elements.documentMeta.textContent = ext && ext !== "md"
    ? `${words} · ${ext.toUpperCase()}`
    : words;
}

function updateCursorPosition() {
  const content = elements.editorInput.value;
  const caret = elements.editorInput.selectionStart || 0;
  const before = content.slice(0, caret);
  const lines = before.split("\n");
  updateActiveGutterLine(lines.length);
  elements.cursorPosition.textContent = `Dòng ${lines.length}, Cột ${[...lines.at(-1)].length + 1}`;
}

function updateActiveGutterLine(currentLine) {
  const prevActive = elements.lineNumbersGutter.querySelector(".gutter-line.active");
  if (prevActive && prevActive.dataset.line === String(currentLine)) return;
  if (prevActive) prevActive.classList.remove("active");
  const target = elements.lineNumbersGutter.querySelector(`.gutter-line[data-line='${currentLine}']`);
  if (target) target.classList.add("active");
}

let lineMirror = null;
function getLineMirror() {
  if (!lineMirror) {
    lineMirror = document.createElement("div");
    lineMirror.className = "editor-line-mirror";
    document.body.appendChild(lineMirror);
  }
  return lineMirror;
}

function updateLineNumbers() {
  if (!state.showLineNumbers || elements.editorContainer.hidden) return;
  const input = elements.editorInput;
  const text = input.value;
  const lines = text.split("\n");
  const count = lines.length;

  const style = window.getComputedStyle(input);
  const mirror = getLineMirror();
  mirror.style.fontFamily = style.fontFamily;
  mirror.style.fontSize = style.fontSize;
  mirror.style.fontWeight = style.fontWeight;
  mirror.style.fontStyle = style.fontStyle;
  // Dùng line-height không đơn vị giống textarea để tránh lệch dòng trên văn bản dài.
  mirror.style.lineHeight = String(parseFloat(style.lineHeight) / parseFloat(style.fontSize));
  mirror.style.letterSpacing = style.letterSpacing;
  mirror.style.wordSpacing = style.wordSpacing;
  mirror.style.textTransform = style.textTransform;
  mirror.style.textIndent = style.textIndent;
  mirror.style.whiteSpace = "pre-wrap";
  mirror.style.wordBreak = style.wordBreak;
  mirror.style.overflowWrap = "break-word";
  mirror.style.tabSize = style.tabSize || "4";

  const padLeft = parseFloat(style.paddingLeft) || 0;
  const padRight = parseFloat(style.paddingRight) || 0;
  const innerWidth = input.clientWidth - padLeft - padRight;
  if (innerWidth <= 0) return;
  mirror.style.width = `${innerWidth}px`;

  mirror.innerHTML = lines.map((line) => `<div>${escapeHtml(line) || "&#8203;"}</div>`).join("");

  const caret = input.selectionStart || 0;
  const beforeCaret = text.slice(0, caret);
  const activeLineIndex = beforeCaret.split("\n").length - 1;

  elements.lineNumbersGutter.style.paddingTop = style.paddingTop;
  elements.lineNumbersGutter.style.paddingBottom = style.paddingBottom;
  elements.lineNumbersGutter.style.lineHeight = style.lineHeight;
  const children = mirror.children;
  const rows = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const isActive = i === activeLineIndex ? " active" : "";
    const row = document.createElement("div");
    row.className = `gutter-line${isActive}`;
    row.dataset.line = String(i + 1);
    row.textContent = String(i + 1);
    row.style.height = `${children[i].getBoundingClientRect().height}px`;
    rows.append(row);
  }
  elements.lineNumbersGutter.replaceChildren(rows);
  elements.lineNumbersGutter.scrollTop = input.scrollTop;
}

let lineNumbersFrame = null;
function scheduleLineNumbers() {
  if (lineNumbersFrame !== null) return;
  lineNumbersFrame = window.requestAnimationFrame(() => {
    lineNumbersFrame = null;
    updateLineNumbers();
  });
}

function setLineNumbersVisible(visible) {
  state.showLineNumbers = visible;
  elements.editorBody.classList.toggle("show-line-numbers", visible);
  elements.lineNumbersButton.setAttribute("aria-pressed", String(visible));
  scheduleLineNumbers();
  syncViewState();
}

function viewStateKey() {
  return `story_dashboard_view:${state.workspace.workspace.path}`;
}

function syncViewState() {
  if (!state.restored) return;
  const saved = {
    view: state.activeView,
    file: state.activeFile?.path || null,
    mode: state.mode,
    showLineNumbers: state.showLineNumbers,
  };
  try {
    localStorage.setItem(viewStateKey(), JSON.stringify(saved));
  } catch {}
  const url = new URL(window.location.href);
  url.searchParams.set("view", saved.view);
  if (saved.file) {
    url.searchParams.set("file", saved.file);
    url.searchParams.set("mode", saved.mode);
  } else {
    url.searchParams.delete("file");
    url.searchParams.delete("mode");
  }
  window.history.replaceState(null, "", url);
}

function readingPane() {
  return state.mode === "preview" ? elements.previewPane : elements.editorInput;
}

function saveReadingPosition() {
  if (!state.restored || !state.activeFile) return;
  const pane = readingPane();
  if (!pane.clientHeight) return;
  const position = { file: state.activeFile.path, mode: state.mode, top: pane.scrollTop };
  if (state.mode === "edit") {
    position.start = pane.selectionStart;
    position.end = pane.selectionEnd;
  }
  try { sessionStorage.setItem(viewStateKey(), JSON.stringify(position)); } catch {}
}

window.addEventListener("pagehide", saveReadingPosition);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    saveReadingPosition();
  } else if (document.visibilityState === "visible" && state.workspace) {
    void syncActiveFileIfChanged({ source: "sse" });
  }
});

window.addEventListener("focus", () => {
  if (!state.workspace || !state.activeFile) return;
  const now = Date.now();
  if (now - state.lastFocusCheckMs < 1500) return;
  state.lastFocusCheckMs = now;
  void syncActiveFileIfChanged({ source: "sse" });
});

function restoreReadingPosition() {
  let position;
  try { position = JSON.parse(sessionStorage.getItem(viewStateKey())); } catch {}
  const file = state.activeFile;
  if (!file || position?.file !== file.path || position.mode !== state.mode) return;
  const pane = readingPane();
  // Chờ focus và số dòng ổn định rồi mới khôi phục vị trí cuộn.
  window.requestAnimationFrame(() => {
    if (state.activeFile !== file || readingPane() !== pane) return;
    if (state.mode === "edit" && Number.isInteger(position.start) && Number.isInteger(position.end)) {
      pane.setSelectionRange(position.start, position.end);
      updateCursorPosition();
    }
    if (Number.isFinite(position.top)) pane.scrollTop = position.top;
  });
}

async function restoreViewState() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(viewStateKey())) || {};
  } catch {}
  const params = new URLSearchParams(window.location.search);
  // Liên kết trực tiếp ưu tiên hơn tệp mở lần trước.
  const linked = ["view", "file", "mode"].some((key) => params.has(key));
  const file = linked ? params.get("file") : saved.file;
  const mode = (linked ? params.get("mode") : saved.mode) === "preview" ? "preview" : "edit";
  const requestedView = linked ? params.get("view") : saved.view;
  // Mặc định mở tab Dự án viết nếu có dự án, ngược lại mở Kho phân tích.
  const defaultView = state.workspace.projects.length ? "projects" : "libraries";
  const view = ["libraries", "projects"].includes(requestedView)
    ? requestedView
    : typeof file === "string" ? deduceViewForPath(file) : defaultView;
  setLineNumbersVisible(saved.showLineNumbers !== false);
  setMode(mode);
  if (typeof file === "string" && file) await openFile(file, { force: true });
  setActiveView(view);
  state.restored = true;
  restoreReadingPosition();
  syncViewState();
}

// Đọc số chương từ tên file để điều hướng trước/sau và chuyển nhanh giữa chương/dàn ý.
function chapterNumbers(directory, name) {
  const match = directory.endsWith("/chuong") || directory === "chuong"
    ? /^chuong-(\d+).*\.(?:md|txt)$/i.exec(name)
    : directory.endsWith("/dan-y") || directory === "dan-y"
      ? /^dan-y-chuong-(\d+)(?:[-–—~](\d+))?.*\.(?:md|txt)$/i.exec(name)
      : null;
  if (!match) return null;
  const start = Number(match[1]);
  const end = Number(match[2] || match[1]);
  return Number.isSafeInteger(end) && end >= start ? { start, end } : null;
}

const chapterDirectoryCache = new Map();

async function readChapterDirectory(directory) {
  const chapters = [];
  const params = new URLSearchParams({ path: directory });
  do {
    const page = await requestJson(`/api/tree?${params}`);
    for (const entry of page.entries) {
      const numbers = entry.editable && chapterNumbers(directory, entry.name);
      if (numbers) chapters.push({ ...numbers, path: entry.path, name: entry.name });
    }
    if (!page.nextCursor) break;
    params.set("cursor", page.nextCursor);
  } while (true);
  return chapters.sort((a, b) => a.start - b.start || a.end - b.end || a.name.localeCompare(b.name));
}

async function getChapterDirectory(directory) {
  let pending = chapterDirectoryCache.get(directory);
  if (!pending) {
    pending = readChapterDirectory(directory);
    chapterDirectoryCache.set(directory, pending);
  }
  try {
    return { chapters: await pending, pending };
  } catch {
    if (chapterDirectoryCache.get(directory) === pending) {
      chapterDirectoryCache.delete(directory);
    }
    return { chapters: null, pending };
  }
}

function setChapterNavLink(link, target, label) {
  if (!link) return;
  if (!target) {
    link.hidden = true;
    delete link.dataset.path;
    return;
  }
  const params = new URLSearchParams({ file: target.path, mode: state.mode });
  link.href = `?${params}`;
  link.dataset.path = target.path;
  link.textContent = label;
  link.title = target.name;
  link.hidden = false;
}

function refreshChapterNavHrefs() {
  for (const link of [elements.prevChapter, elements.pairChapter, elements.nextChapter]) {
    if (link && !link.hidden && link.dataset.path) {
      link.href = `?${new URLSearchParams({ file: link.dataset.path, mode: state.mode })}`;
    }
  }
}

function findWorkspaceNode(targetPath) {
  function walk(nodes) {
    for (const node of nodes || []) {
      if (node.path === targetPath) return node;
      if (node.type === "directory" && node.children?.length) {
        const found = walk(node.children);
        if (found) return found;
      }
    }
    return null;
  }
  return walk(state.workspace?.projects) || walk(state.workspace?.libraries);
}

async function siblingDirectoryExists(directory, siblingDir) {
  const parentDir = directory.includes("/") ? directory.slice(0, directory.lastIndexOf("/")) : ".";
  const parentNode = findWorkspaceNode(parentDir);
  if (parentNode?.loaded) {
    return parentNode.children.some((entry) => entry.type === "directory" && entry.path === siblingDir);
  }
  try {
    const page = await requestJson(`/api/tree?path=${encodeURIComponent(parentDir)}`);
    return page.entries.some((entry) => entry.type === "directory" && entry.path === siblingDir);
  } catch {
    return false;
  }
}

async function updateChapterNav() {
  const file = state.activeFile;
  setChapterNavLink(elements.prevChapter, null, "");
  setChapterNavLink(elements.pairChapter, null, "");
  setChapterNavLink(elements.nextChapter, null, "");
  if (!file) return;

  const slash = file.path.lastIndexOf("/");
  const directory = slash >= 0 ? file.path.slice(0, slash) : "";
  const current = chapterNumbers(directory, file.name);
  if (!current) return;

  const isBodyDir = directory.endsWith("/chuong") || directory === "chuong";
  const siblingDir = isBodyDir
    ? (directory === "chuong" ? "dan-y" : `${directory.slice(0, -6)}dan-y`)
    : (directory === "dan-y" ? "chuong" : `${directory.slice(0, -5)}chuong`);

  const hasSibling = await siblingDirectoryExists(directory, siblingDir);
  if (state.activeFile !== file) return;

  const [{ chapters, pending }, siblingResult] = await Promise.all([
    getChapterDirectory(directory),
    hasSibling ? getChapterDirectory(siblingDir) : Promise.resolve({ chapters: null }),
  ]);
  if (state.activeFile !== file || !chapters) return;

  // Chương trước: ưu tiên chương liền kề phía trước có số kết thúc lớn nhất
  const prevCandidates = chapters
    .filter((chapter) => chapter.path !== file.path && chapter.end < current.start)
    .sort((a, b) => a.end - b.end || a.start - b.start);
  const prev = prevCandidates.at(-1) ||
    chapters
      .filter((chapter) => chapter.path !== file.path && chapter.start < current.start)
      .sort((a, b) => a.start - b.start || a.end - b.end)
      .at(-1) ||
    null;

  // Chương sau: hỗ trợ cả dàn ý đơn chương và dải chương
  const following = current.end + 1;
  const next = chapters.find((chapter) => chapter.start <= following && chapter.end >= following) ||
    chapters.find((chapter) => chapter.start > current.end) ||
    null;
  if (!next && chapterDirectoryCache.get(directory) === pending) {
    // Không cache khi ở chương cuối để lần sau thấy chương mới tạo.
    chapterDirectoryCache.delete(directory);
  }

  // Chuyển nhanh giữa bản thảo chương và dàn ý chương
  let pair = null;
  if (siblingResult.chapters?.length) {
    pair = siblingResult.chapters.find(
      (chapter) => chapter.start <= current.start && chapter.end >= current.start,
    ) || (
      !isBodyDir
        ? siblingResult.chapters.find(
            (chapter) => chapter.start >= current.start && chapter.start <= current.end,
          )
        : null
    );
  }

  setChapterNavLink(elements.prevChapter, prev, "← Chương trước");
  setChapterNavLink(elements.pairChapter, pair, isBodyDir ? "Xem dàn ý" : "Xem bản thảo");
  setChapterNavLink(elements.nextChapter, next, "Chương sau →");
}

function expandParentDirs(filePath) {
  if (!filePath) return;
  const parts = filePath.split("/");
  let current = "";
  // Khi gốc workspace chính là dự án, node đầu tiên có path "."
  state.expandedDirs.add(".");
  state.collapsedDirs.delete(".");
  for (let i = 0; i < parts.length - 1; i++) {
    current = current ? `${current}/${parts[i]}` : parts[i];
    state.expandedDirs.add(current);
    state.collapsedDirs.delete(current);
  }
}

function deduceViewForPath(filePath) {
  if (!state.workspace || !filePath) return state.activeView;
  const containsFile = ({ path }) => path === "." || filePath.startsWith(`${path}/`);
  if (state.workspace.libraries.some(containsFile)) {
    return "libraries";
  }
  if (state.workspace.projects.some(containsFile)) {
    return "projects";
  }
  return state.activeView;
}

async function openFile(path, { force = false, selection, preserveScrollTop } = {}) {
  if (state.loadingFile || state.deleting || (!force && !confirmDiscard())) return;
  state.loadingFile = true;
  syncActionAvailability();
  elements.fileTree.setAttribute("aria-busy", "true");
  try {
    const file = await requestJson(`/api/file?path=${encodeURIComponent(path)}`);
    const normalized = normalizeEol(file.content);
    file.eol = detectEol(file.content);
    file.content = normalized;
    const sameFile = state.activeFile?.path === file.path;
    const { selectionStart, selectionEnd } = selection || elements.editorInput;
    state.activeFile = file;
    state.dismissedExternalVersion = null;
    hideExternalUpdateBanner();
    void updateChapterNav();
    state.originalContent = normalized;
    elements.editorInput.value = normalized;
    if (sameFile) {
      const safeStart = Math.min(selectionStart || 0, normalized.length);
      const safeEnd = Math.min(selectionEnd || 0, normalized.length);
      elements.editorInput.setSelectionRange(safeStart, safeEnd);
    } else {
      elements.editorInput.setSelectionRange(0, 0);
      // Cuộn về đầu khi mở tệp mới ở cả hai chế độ.
      delete elements.editorInput.dataset.documentPath;
      delete elements.previewPane.dataset.documentPath;
    }
    elements.editorTitle.textContent = file.name;
    renderBreadcrumbs(file.path);
    setDirty(false);
    state.revealTreePath = file.path;
    expandParentDirs(file.path);
    setActiveView(deduceViewForPath(file.path));
    updateDocumentMeta();
    updateCursorPosition();
    elements.editorEmpty.hidden = true;
    elements.editorWorkspace.hidden = false;
    document.body.classList.add("document-open");
    setMode(state.mode);
    if (sameFile && Number.isFinite(preserveScrollTop)) {
      const pane = readingPane();
      pane.scrollTop = preserveScrollTop;
      if (state.mode === "edit" && elements.lineNumbersGutter) {
        elements.lineNumbersGutter.scrollTop = preserveScrollTop;
      }
    }
    syncActiveRow();
    syncViewState();
    scheduleLineNumbers();
    if (state.mode === "edit") window.requestAnimationFrame(() => elements.editorInput.focus());
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    state.loadingFile = false;
    syncActionAvailability();
    elements.fileTree.removeAttribute("aria-busy");
  }
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function inlineMarkdown(value) {
  const codeSpans = [];
  let placeholderPrefix = "\u0000CODE";
  while (value.includes(placeholderPrefix)) {
    placeholderPrefix += "X";
  }
  const masked = value.replace(/`([^`]+)`/g, (_, code) => {
    const index = codeSpans.push(`<code>${code}</code>`) - 1;
    return `${placeholderPrefix}${index}\u0000`;
  });
  const formatted = masked
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "<em>$1</em>");
  return codeSpans.reduce(
    (result, html, index) => result.replace(`${placeholderPrefix}${index}\u0000`, () => html),
    formatted,
  );
}

function markdownTableCells(line) {
  const cells = [];
  let cell = "";
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === "\\" && (line[i + 1] === "\\" || line[i + 1] === "|")) {
      // Cặp backslash kép không escape dấu phân cột phía sau.
      cell += line[i + 1] === "|" ? "|" : "\\\\";
      i++;
    } else if (char === "|") {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += char;
    }
  }
  if (!cells.length) return null;
  cells.push(cell.trim());
  if (!cells[0] && line.trimStart().startsWith("|")) cells.shift();
  if (!cells.at(-1) && line.trimEnd().endsWith("|")) cells.pop();
  return cells;
}

function markdownToSafeHtml(markdown) {
  const lines = escapeHtml(markdown).replaceAll("\r\n", "\n").split("\n");
  const output = [];
  let inCode = false;
  let codeLines = [];
  let codeStartLine = 1;
  let listType = null;

  const closeList = () => {
    if (listType) output.push(`</${listType}>`);
    listType = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;
    if (line.trim().startsWith("```")) {
      closeList();
      if (inCode) {
        output.push(`<div class="preview-code-block" data-line="${codeStartLine}"><pre><code>${codeLines.join("\n")}</code></pre></div>`);
        codeLines = [];
      } else {
        codeStartLine = lineNum;
      }
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      output.push(`<h${level} data-line="${lineNum}">${inlineMarkdown(heading[2])}</h${level}>`);
    } else if (unordered || ordered) {
      const nextType = unordered ? "ul" : "ol";
      if (listType !== nextType) {
        closeList();
        listType = nextType;
        output.push(`<${listType}>`);
      }
      output.push(`<li data-line="${lineNum}">${inlineMarkdown((unordered || ordered)[1])}</li>`);
    } else if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      closeList();
      output.push(`<hr data-line="${lineNum}">`);
    } else if (line.startsWith("&gt; ")) {
      closeList();
      output.push(`<blockquote data-line="${lineNum}">${inlineMarkdown(line.slice(5))}</blockquote>`);
    } else if (line.trim()) {
      closeList();
      const header = markdownTableCells(line);
      const divider = markdownTableCells(lines[i + 1] ?? "");
      if (header?.length && header.length === divider?.length
        && divider.every((cell) => /^:?-+:?$/.test(cell))) {
        const alignments = divider.map((cell) => cell.endsWith(":")
          ? (cell.startsWith(":") ? "center" : "right") : "left");
        const tableRow = (cells, tag, sourceLine) => `<tr>${header.map((_, column) =>
          `<${tag}${tag === "th" ? ' scope="col"' : ""} data-align="${alignments[column]}"${column === 0 ? ` data-line="${sourceLine}"` : ""}>${inlineMarkdown(cells[column] ?? "")}</${tag}>`,
        ).join("")}</tr>`;
        output.push(`<div class="preview-table" tabindex="0" role="region" aria-label="Bảng"><table><thead>${tableRow(header, "th", lineNum)}</thead><tbody>`);
        i++; // Dòng phân cách chỉ định dạng cột.
        while (i + 1 < lines.length) {
          const nextLine = lines[i + 1];
          if (/^\s*(?:#{1,6}\s|[-*+]\s|\d+[.)]\s|&gt;\s|```)/.test(nextLine)) break;
          const cells = markdownTableCells(nextLine);
          if (!cells?.length) break;
          i++;
          output.push(tableRow(cells, "td", i + 1));
        }
        output.push("</tbody></table></div>");
      } else {
        output.push(`<p data-line="${lineNum}">${inlineMarkdown(line)}</p>`);
      }
    } else {
      closeList();
    }
  }
  if (inCode) output.push(`<div class="preview-code-block" data-line="${codeStartLine}"><pre><code>${codeLines.join("\n")}</code></pre></div>`);
  closeList();
  return output.join("");
}

function codeDocumentToSafeHtml(raw, fileName = "") {
  let formatted = raw.replaceAll("\r\n", "\n");
  if (fileExtension(fileName).toLowerCase() === "json") {
    try {
      formatted = JSON.stringify(JSON.parse(formatted), null, 2);
    } catch {}
  }
  const lines = escapeHtml(formatted).split("\n");
  const rows = lines
    .map((line, index) => `<span class="code-line" data-line="${index + 1}">${line}</span>`)
    .join("");
  return `<pre class="preview-code-document" aria-label="Xem trước mã"><code>${rows}</code></pre>`;
}

function renderPreviewContent() {
  const markdown = isMarkdownFile(state.activeFile);
  elements.previewPane.classList.toggle("is-code-document", !markdown);
  elements.previewPane.setAttribute("aria-label", markdown ? "Xem trước Markdown" : "Xem trước tệp");
  elements.previewPane.innerHTML = markdown
    ? markdownToSafeHtml(elements.editorInput.value)
    : codeDocumentToSafeHtml(elements.editorInput.value, state.activeFile?.name);
}

function lineStartOffset(content, lineNumber) {
  const target = Math.max(1, Math.floor(Number(lineNumber) || 1));
  if (target === 1) return 0;
  let currentLine = 1;
  for (let i = 0; i < content.length; i += 1) {
    if (content[i] === "\n") {
      currentLine += 1;
      if (currentLine === target) return i + 1;
    }
  }
  return content.length;
}

function jumpEditorToLine(lineNumber) {
  const input = elements.editorInput;
  const text = input.value;
  const totalLines = text.split("\n").length;
  const targetLine = Math.max(1, Math.min(totalLines, Math.floor(Number(lineNumber) || 1)));
  const offset = lineStartOffset(text, targetLine);
  input.focus();
  if (typeof input.setSelectionRange === "function") {
    input.setSelectionRange(offset, offset);
  }
  updateCursorPosition();
  window.requestAnimationFrame(() => {
    if (state.mode !== "edit") return;
    if (state.showLineNumbers) updateLineNumbers();
    const gutterLine = elements.lineNumbersGutter?.querySelector?.(`.gutter-line[data-line='${targetLine}']`);
    let lineTop;
    if (gutterLine && Number.isFinite(gutterLine.offsetTop)) {
      lineTop = gutterLine.offsetTop;
    } else {
      const style = window.getComputedStyle(input);
      const lineHeight = parseFloat(style.lineHeight) || 28;
      const padTop = parseFloat(style.paddingTop) || 0;
      lineTop = padTop + (targetLine - 1) * lineHeight;
    }
    const desiredTop = Math.max(0, lineTop - Math.max(0, (input.clientHeight || 0) / 2));
    if (typeof input.scrollTo === "function") {
      input.scrollTo({ top: desiredTop, behavior: "smooth" });
    } else {
      input.scrollTop = desiredTop;
      if (elements.lineNumbersGutter) {
        elements.lineNumbersGutter.scrollTop = desiredTop;
      }
    }
  });
}

function setMode(mode, { targetLine } = {}) {
  state.mode = mode;
  refreshChapterNavHrefs();
  elements.modeButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
  });
  const previewing = mode === "preview";
  elements.editorContainer.hidden = previewing;
  elements.previewPane.hidden = !previewing;
  if (elements.cursorPosition) {
    elements.cursorPosition.hidden = previewing;
  }
  const pane = previewing ? elements.previewPane : elements.editorInput;
  if (state.activeFile && pane.dataset.documentPath !== state.activeFile.path) {
    pane.dataset.documentPath = state.activeFile.path;
    if (!(mode === "edit" && Number.isFinite(targetLine))) {
      pane.scrollTop = 0;
      pane.scrollLeft = 0;
    }
  }
  if (previewing) {
    renderPreviewContent();
  } else if (Number.isFinite(targetLine)) {
    jumpEditorToLine(targetLine);
  } else {
    window.requestAnimationFrame(() => elements.editorInput.focus());
  }
  scheduleLineNumbers();
  syncViewState();
}

async function copyTextToClipboard(text) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand?.("copy");
    area.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

let conflictSelection;

async function saveFile({ force = false } = {}) {
  if (!state.activeFile || (!state.dirty && !force) || state.saving || state.deleting) return;
  // Chụp lại định danh và nội dung trước khi gửi request lưu.
  
  const file = state.activeFile;
  const sent = elements.editorInput.value;
  setSaving(true);
  try {
    const body = {
      path: file.path,
      content: applyEol(sent, file.eol),
      expectedVersion: file.version,
    };
    if (force) body.force = true;
    const saved = await requestJson("/api/file", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    file.mtimeMs = saved.mtimeMs;
    file.version = saved.version;
    file.size = saved.size;
    showToast(force ? `Đã ghi đè "${file.name}"` : `Đã lưu "${file.name}"`);
    if (state.activeFile !== file) return;
    state.originalContent = sent;
    state.dismissedExternalVersion = null;
    hideExternalUpdateBanner();
    // Chữ gõ thêm trong lúc đang lưu vẫn là thay đổi chưa lưu.
    setDirty(elements.editorInput.value !== sent);
    updateDocumentMeta();
  } catch (error) {
    if (state.activeFile !== file) {
      showToast(`Lưu "${file.name}" thất bại: ${error.message}`, "error");
      return;
    }
    setDirty(true);
    if (error instanceof ApiError && error.status === 409) {
      // Lưu vị trí con trỏ trước khi hộp thoại xung đột mở.
      conflictSelection = {
        selectionStart: elements.editorInput.selectionStart || 0,
        selectionEnd: elements.editorInput.selectionEnd || 0,
        scrollTop: elements.editorInput.scrollTop || 0,
      };
      document.body.classList.add("conflict-open");
      elements.conflictDialog.showModal();
      // Không đặt focus mặc định vào nút Ghi đè; ưu tiên nút Sao chép.
      window.requestAnimationFrame(() => elements.copyConflictButton?.focus());
    } else {
      showToast(error.message, "error");
    }
  } finally {
    setSaving(false);
  }
}

async function deleteFile() {
  if (!state.activeFile || state.saving || state.deleting) return;
  const file = state.activeFile;
  const warning = state.dirty
    ? `"${file.name}" còn thay đổi chưa lưu. Xóa sẽ gỡ vĩnh viễn tệp trên đĩa và không thể hoàn tác. Bạn chắc chắn muốn xóa?`
    : `Bạn chắc chắn muốn xóa vĩnh viễn "${file.name}"? Hành động này không thể hoàn tác.`;
  if (!window.confirm(warning)) return;

  state.deleting = true;
  syncActionAvailability();
  try {
    await requestJson("/api/file", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: file.path,
        expectedVersion: file.version,
      }),
    });
    if (state.activeFile === file) {
      state.activeFile = null;
      state.originalContent = "";
      elements.editorInput.value = "";
      elements.editorWorkspace.hidden = true;
      elements.editorEmpty.hidden = false;
      renderEmptyQuickOpen();
      document.body.classList.remove("document-open");
      hideExternalUpdateBanner();
      setDirty(false);
      syncViewState();
    }
    await loadWorkspace();
    showToast(`Đã xóa "${file.name}"`);
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    state.deleting = false;
    syncActionAvailability();
  }
}

async function searchWorkspace(query, sequence) {
  state.searching = true;
  renderTree();
  try {
    const result = await requestJson(
      `/api/search?q=${encodeURIComponent(query)}&scope=${encodeURIComponent(state.activeView)}`,
    );
    if (sequence !== state.searchSequence) return;
    state.searchResults = result.results;
    state.searchTruncation = result.truncated
      ? {
          ...(result.truncation || {
            byResults: true,
            byNodes: false,
            byDepth: false,
            byReadError: false,
          }),
          scanErrors: result.scanErrors || [],
          limits: result.limits,
        }
      : null;
  } catch (error) {
    if (sequence !== state.searchSequence) return;
    state.searchResults = [];
    state.searchTruncation = null;
    showToast(error.message, "error");
  } finally {
    if (sequence === state.searchSequence) {
      state.searching = false;
      renderTree();
    }
  }
}

function scheduleSearch() {
  window.clearTimeout(state.searchTimer);
  const query = state.filter.trim();
  state.searchSequence += 1;
  const sequence = state.searchSequence;
  if (!query) {
    state.searching = false;
    state.searchResults = [];
    state.searchTruncation = null;
    renderTree();
    return;
  }
  state.searching = true;
  renderTree();
  state.searchTimer = window.setTimeout(() => searchWorkspace(query, sequence), 180);
}

function setActiveView(view) {
  state.activeView = view;
  elements.archiveTabs.forEach((tab) => {
    const selected = tab.dataset.view === view;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  });
  elements.treePanel.setAttribute(
    "aria-labelledby",
    view === "libraries" ? "librariesTab" : "projectsTab",
  );
  if (state.filter.trim()) {
    scheduleSearch();
  } else {
    renderTree();
  }
  syncViewState();
}

elements.archiveTabs.forEach((tab) => {
  tab.addEventListener("click", () => setActiveView(tab.dataset.view));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const current = elements.archiveTabs.indexOf(event.currentTarget);
    const next = elements.archiveTabs.at(
      (current + direction + elements.archiveTabs.length) % elements.archiveTabs.length,
    );
    setActiveView(next.dataset.view);
    next.focus();
  });
});

elements.treeSearch.addEventListener("input", (event) => {
  state.filter = event.currentTarget.value;
  scheduleSearch();
});

elements.treeSearch.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.currentTarget.value = "";
    state.filter = "";
    scheduleSearch();
  }
});

elements.refreshButton.addEventListener("click", () => loadWorkspace({ announce: true }));

elements.themeButton.addEventListener("click", () => {
  themeChoice = effectiveTheme() === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(THEME_KEY, themeChoice);
  } catch {}
  applyTheme();
});

systemDark.addEventListener("change", applyTheme);
elements.mobileBackButton.addEventListener("click", () => {
  saveReadingPosition();
  document.body.classList.remove("document-open");
  state.revealTreePath = state.activeFile?.path;
  // Không tự focus ô tìm kiếm trên mobile để tránh bàn phím che cây thư mục.
  window.requestAnimationFrame(() => {
    revealCurrentRow();
  });
});

for (const link of [elements.prevChapter, elements.pairChapter, elements.nextChapter]) {
  if (!link) continue;
  link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!state.saving && link.dataset.path) void openFile(link.dataset.path);
  });
}

elements.saveButton.addEventListener("click", () => saveFile());
elements.deleteButton.addEventListener("click", deleteFile);

elements.loadExternalButton?.addEventListener("click", async () => {
  if (!state.activeFile) return;
  if (state.dirty && !window.confirm("Tải bản trên đĩa sẽ bỏ các thay đổi chưa lưu hiện tại. Tiếp tục?")) {
    return;
  }
  const latest = state.pendingExternalFile;
  if (latest && latest.path === state.activeFile.path) {
    applyExternalFileUpdate(latest, { hintLabel: "Đã tải bản trên đĩa" });
  } else {
    const prevTop = readingPane().scrollTop;
    await openFile(state.activeFile.path, { force: true, preserveScrollTop: prevTop });
  }
});

elements.dismissExternalButton?.addEventListener("click", () => {
  if (state.pendingExternalFile?.version) {
    state.dismissedExternalVersion = state.pendingExternalFile.version;
  }
  hideExternalUpdateBanner();
});

elements.editorInput.addEventListener("input", () => {
  setDirty(elements.editorInput.value !== state.originalContent);
  updateDocumentMeta();
  updateCursorPosition();
  scheduleLineNumbers();
});

elements.editorInput.addEventListener("scroll", () => {
  elements.lineNumbersGutter.scrollTop = elements.editorInput.scrollTop;
}, { passive: true });

elements.lineNumbersButton.addEventListener("click", () => {
  setLineNumbersVisible(!state.showLineNumbers);
});

new ResizeObserver(scheduleLineNumbers).observe(elements.editorInput);
document.fonts.ready.then(scheduleLineNumbers);

["click", "keyup", "select"].forEach((eventName) => {
  elements.editorInput.addEventListener(eventName, updateCursorPosition);
});

elements.modeButtons.forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
});

elements.previewPane.addEventListener("dblclick", (event) => {
  if (!state.activeFile || state.mode !== "preview") return;
  if (event.target?.closest?.("a, button")) return;
  const selected = window.getSelection?.()?.toString().trim() || "";
  if (selected.length > 12) return;
  const lineEl = event.target?.closest?.("[data-line]");
  const line = lineEl ? Number(lineEl.dataset.line) : 1;
  setMode("edit", { targetLine: Number.isFinite(line) && line >= 1 ? line : 1 });
});

elements.closeConflictButton?.addEventListener("click", () => {
  elements.conflictDialog.close("cancel");
});

elements.copyConflictButton?.addEventListener("click", async () => {
  const copied = await copyTextToClipboard(elements.editorInput.value);
  showToast(copied ? "Đã sao chép thay đổi của bạn" : "Sao chép thất bại, hãy bôi đen và sao chép thủ công", copied ? "success" : "error");
});

elements.reloadConflictButton?.addEventListener("click", () => {
  elements.conflictDialog.close("reload");
});

elements.forceSaveConflictButton?.addEventListener("click", () => {
  elements.conflictDialog.close("force-save");
});

elements.conflictDialog.addEventListener("close", () => {
  document.body.classList.remove("conflict-open");
  const action = elements.conflictDialog.returnValue;
  if (action === "reload" && state.activeFile) {
    openFile(state.activeFile.path, {
      force: true,
      selection: conflictSelection,
      preserveScrollTop: conflictSelection?.scrollTop,
    });
  } else if (action === "force-save" && state.activeFile) {
    void saveFile({ force: true });
  } else if (state.activeFile && state.mode === "edit" && conflictSelection) {
    window.requestAnimationFrame(() => {
      elements.editorInput.focus();
      const max = elements.editorInput.value.length;
      elements.editorInput.setSelectionRange(
        Math.min(conflictSelection.selectionStart, max),
        Math.min(conflictSelection.selectionEnd, max),
      );
      elements.editorInput.scrollTop = conflictSelection.scrollTop;
    });
  }
});

document.addEventListener("keydown", (event) => {
  const modifier = event.metaKey || event.ctrlKey;
  if (modifier && event.key.toLocaleLowerCase() === "s") {
    event.preventDefault();
    saveFile();
  }
  if (modifier && event.key.toLocaleLowerCase() === "k") {
    event.preventDefault();
    elements.treeSearch.focus();
    elements.treeSearch.select();
  }
  if (modifier && event.key.toLocaleLowerCase() === "e" && state.activeFile) {
    event.preventDefault();
    setMode(state.mode === "edit" ? "preview" : "edit");
  }
});

window.addEventListener("beforeunload", (event) => {
  if (state.dirty) {
    event.preventDefault();
    event.returnValue = "";
  }
});

loadWorkspace();

window.addEventListener("load", () => {
  const desk = document.querySelector(".desk");
  const shell = document.querySelector(".app-shell");
  const divider = document.querySelector("#paneDivider");
  const panel = document.querySelector("#archivePanel");
  const key = "vi-story-creator.directory-width-ratio";
  let ratio;
  try { ratio = Number(localStorage.getItem(key)); } catch {}
  if (ratio > 0 && ratio < 1) shell.style.setProperty("--directory-width", ratio * 100 + "%");

  function updateValue() {
    const width = desk.clientWidth;
    if (width <= 0 || !divider.offsetWidth) return;
    divider.setAttribute("aria-valuemin", Math.round(18000 / width));
    divider.setAttribute("aria-valuemax", Math.round(100 * (width - 330) / width));
    divider.setAttribute("aria-valuenow", Math.round(100 * panel.offsetWidth / width));
  }

  function resize(pixels) {
    const width = desk.clientWidth;
    ratio = Math.max(180, Math.min(width - 330, pixels)) / width;
    shell.style.setProperty("--directory-width", ratio * 100 + "%");
    updateValue();
  }

  function persist() {
    try { localStorage.setItem(key, String(ratio)); } catch {}
  }

  let grabOffset = 0;
  divider.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    grabOffset = event.clientX - divider.getBoundingClientRect().left;
    divider.setPointerCapture(event.pointerId);
    divider.dataset.dragging = "";
  });
  divider.addEventListener("pointermove", (event) => {
    if (divider.hasPointerCapture(event.pointerId)) {
      resize(event.clientX - desk.getBoundingClientRect().left - grabOffset);
    }
  });
  divider.addEventListener("lostpointercapture", () => {
    delete divider.dataset.dragging;
    if (ratio > 0) persist();
  });
  divider.addEventListener("keydown", (event) => {
    const step = event.shiftKey ? 64 : 16;
    const widths = { ArrowLeft: panel.offsetWidth - step, ArrowRight: panel.offsetWidth + step,
      Home: 180, End: desk.clientWidth - 330 };
    if (!Object.hasOwn(widths, event.key)) return;
    event.preventDefault();
    resize(widths[event.key]);
    persist();
  });
  new ResizeObserver(updateValue).observe(desk);
});
