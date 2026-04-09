import { deserialize } from 'simple-modeling/dsl/deserializer';
import { serialize } from 'simple-modeling/dsl/serializer';
import { Model } from 'simple-modeling/model/model';
import { reorderChild } from 'simple-modeling/model/annotations';
import { DomainConfig, DragCallbacks } from './domains/domain-config';
import { uiDomain } from './domains/ui-domain';
import { geometryDomain } from './domains/geometry-domain';
import { stateMachineDomain } from './domains/statemachine-domain';

// --- All registered domains ---
const domains: DomainConfig[] = [uiDomain, geometryDomain, stateMachineDomain];

// --- DOM refs ---
const tabsEl = document.getElementById('domain-tabs')!;
const editorEl = document.getElementById('dsl-editor') as HTMLTextAreaElement;
const previewEl = document.getElementById('preview-content')!;
const statusEl = document.getElementById('editor-status')!;
const formatEl = document.getElementById('preview-format')!;
const errorBar = document.getElementById('error-bar')!;

// --- State ---
let activeDomain: DomainConfig | null = null;
let currentModel: Model | null = null;
let lastGoodHtml: string = '';
let updateTimer: ReturnType<typeof setTimeout> | null = null;

// --- Tab rendering ---
function renderTabs(): void {
  tabsEl.innerHTML = '';
  for (const domain of domains) {
    const btn = document.createElement('button');
    btn.className = `domain-tab${domain === activeDomain ? ' active' : ''}`;
    btn.textContent = domain.label;
    btn.addEventListener('click', () => switchDomain(domain));
    tabsEl.appendChild(btn);
  }
}

// --- Domain switching ---
function switchDomain(domain: DomainConfig): void {
  // Detach old drag handler
  if (activeDomain?.dragHandler) {
    activeDomain.dragHandler.detach(previewEl);
  }

  activeDomain = domain;
  editorEl.value = domain.sampleText;
  formatEl.textContent = domain.transformer.outputFormat.toUpperCase();
  errorBar.textContent = '';
  renderTabs();
  updatePreview();

  // Attach new drag handler
  if (domain.dragHandler) {
    domain.dragHandler.attach(previewEl, createDragCallbacks());
  }
}

// --- DSL -> Model -> Preview pipeline ---
function updatePreview(): void {
  if (!activeDomain) return;

  const text = editorEl.value;

  try {
    currentModel = deserialize(text, activeDomain.metamodel, activeDomain.dsl);
    const result = activeDomain.transformer.transform(currentModel);

    if (activeDomain.previewIsHtml) {
      previewEl.innerHTML = result.content;
      lastGoodHtml = result.content;
    } else {
      previewEl.innerHTML = `<pre>${escapeHtml(result.content)}</pre>`;
      lastGoodHtml = previewEl.innerHTML;
    }

    const nodeCount = currentModel.nodes.size;
    const edgeCount = currentModel.edges.size;
    statusEl.textContent = `${nodeCount} nodes, ${edgeCount} edges`;
    statusEl.style.color = '';
    errorBar.textContent = '';

  } catch (err) {
    // Show error but keep last good preview
    const msg = err instanceof Error ? err.message : String(err);
    errorBar.textContent = `Parse error: ${msg}`;
    statusEl.textContent = 'error';
    statusEl.style.color = 'var(--red)';

    // Keep last good preview visible
    if (lastGoodHtml) {
      previewEl.innerHTML = lastGoodHtml;
    }
  }
}

// --- Drag callbacks: model mutation -> re-serialize -> update editor ---
function createDragCallbacks(): DragCallbacks {
  return {
    onPropertyChange(nodeId: string, property: string, value: unknown) {
      if (!currentModel || !activeDomain) return;
      try {
        currentModel.updateNodeProperty(nodeId, property, value);
        const newText = serialize(currentModel, activeDomain.dsl);
        editorEl.value = newText;
        // Re-render preview from the mutated model (skip re-parse for responsiveness)
        const result = activeDomain.transformer.transform(currentModel);
        if (activeDomain.previewIsHtml) {
          previewEl.innerHTML = result.content;
          lastGoodHtml = result.content;
        }
        errorBar.textContent = '';
      } catch (err) {
        // Ignore drag errors
      }
    },
    onReorder(parentId: string, childId: string, newPosition: number) {
      if (!currentModel || !activeDomain) return;
      try {
        const parent = currentModel.getNode(parentId);
        reorderChild(parent, childId, newPosition);
        const newText = serialize(currentModel, activeDomain.dsl);
        editorEl.value = newText;
        updatePreview();
      } catch (err) {
        // Ignore reorder errors
      }
    },
  };
}

// --- Editor input: debounced update ---
editorEl.addEventListener('input', () => {
  if (updateTimer) clearTimeout(updateTimer);
  updateTimer = setTimeout(updatePreview, 150);
});

// --- Tab key inserts 2 spaces ---
editorEl.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const start = editorEl.selectionStart;
    const end = editorEl.selectionEnd;
    editorEl.value = editorEl.value.substring(0, start) + '  ' + editorEl.value.substring(end);
    editorEl.selectionStart = editorEl.selectionEnd = start + 2;
    // Trigger update
    if (updateTimer) clearTimeout(updateTimer);
    updateTimer = setTimeout(updatePreview, 150);
  }
});

// --- Resizable divider ---
const divider = document.getElementById('divider')!;
const editorPanel = document.getElementById('editor-panel')!;
const previewPanel = document.getElementById('preview-panel')!;

let resizing = false;
divider.addEventListener('mousedown', (e) => {
  resizing = true;
  e.preventDefault();
});
document.addEventListener('mousemove', (e) => {
  if (!resizing) return;
  const mainEl = document.getElementById('main')!;
  const rect = mainEl.getBoundingClientRect();
  const pct = ((e.clientX - rect.left) / rect.width) * 100;
  const clamped = Math.max(20, Math.min(80, pct));
  editorPanel.style.flex = `0 0 ${clamped}%`;
  previewPanel.style.flex = `0 0 ${100 - clamped}%`;
});
document.addEventListener('mouseup', () => { resizing = false; });

// --- Utility ---
function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// --- Boot ---
switchDomain(domains[0]);
