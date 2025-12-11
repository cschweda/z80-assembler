/**
 * @fileoverview Main UI initialization and event handling
 * 
 * This is the main entry point for the browser-based Z80 assembler UI.
 * It initializes the assembler, sets up DOM element references, wires up
 * event handlers, and manages the interaction between the user interface
 * and the assembler core.
 * 
 * Features:
 * - Source code editor with keyboard shortcuts
 * - One-click assembly with results display
 * - TRS-80 DEBUG-style memory dump output
 * - Symbol table display
 * - Error and warning reporting
 * - Example program loader
 * - Status notifications
 * 
 * @module main
 * @requires ./assembler
 * @requires ./utils/formatter
 * @requires ./ui/examples
 */

import { Z80Assembler } from './assembler.js';
import { formatMemoryDump, formatSymbolTable, formatErrors, formatWarnings, formatBytes } from './utils/formatter.js';
import { initExamplesDropdown, getExampleById } from './ui/examples.js';

/**
 * Main assembler instance
 * Shared across all assembly operations
 * @type {Z80Assembler}
 */
const assembler = new Z80Assembler();

/**
 * DOM element references
 * Cached at startup for performance
 */
const sourceEditor = document.getElementById('source-editor');     // Textarea for source code
const outputDump = document.getElementById('output-dump');         // Memory dump display
const symbolTable = document.getElementById('symbol-table');       // Symbol table display
const errorsDisplay = document.getElementById('errors');           // Error messages
const warningsDisplay = document.getElementById('warnings');       // Warning messages
const assembleBtn = document.getElementById('assemble-btn');       // Assemble button
const exportBtn = document.getElementById('export-btn');            // Export button
const exampleSelect = document.getElementById('example-select');   // Example dropdown
const statusDisplay = document.getElementById('status');           // Status bar
const charCounter = document.getElementById('char-counter');       // Character counter
const lineNumbers = document.getElementById('line-numbers');       // Line numbers display
const errorsContainer = document.getElementById('errors-container'); // Errors container for clickable errors

// Character limit for source code (8000 chars - enough for complex programs)
const MAX_SOURCE_LENGTH = 8000;

/**
 * Assembles the current source code and updates the UI with results
 * 
 * Main assembly function that:
 * 1. Validates source code is present
 * 2. Invokes the assembler
 * 3. Displays formatted results (bytecode, symbols, errors)
 * 4. Updates status indicators
 * 
 * On success, displays:
 * - TRS-80 DEBUG-style memory dump
 * - Symbol table with addresses
 * - Any warnings generated
 * 
 * On failure, displays:
 * - Error messages with line/column numbers
 * - Any warnings generated
 * 
 * @private
 * @example
 * // Called when user clicks "Assemble" button or presses Ctrl+Enter
 * assemble();
 */
function assemble() {
  const source = sourceEditor.value;
  
  if (!source.trim()) {
    updateStatus('No source code to assemble', 'error');
    return;
  }

  updateStatus('Assembling...', 'info');
  
  const result = assembler.assemble(source);

  // Update output
  if (result.success) {
    updateStatus(`Success! Generated ${result.bytes.length} bytes`, 'success');
    
    // Memory dump
    outputDump.textContent = formatMemoryDump(result.bytes, result.startAddress);
    
    // Symbol table
    symbolTable.textContent = formatSymbolTable(result.symbolTable);
    
    // Errors (should be none)
    displayErrors(result.errors);
    
    // Warnings
    warningsDisplay.textContent = formatWarnings(result.warnings);
    
    // Store result for export
    window.lastAssemblyResult = result;
  } else {
    updateStatus(`Assembly failed: ${result.errors.length} error(s)`, 'error');
    
    // Show errors with clickable links
    displayErrors(result.errors);
    warningsDisplay.textContent = formatWarnings(result.warnings);
    
    // Clear outputs
    outputDump.textContent = 'Assembly failed. See errors below.';
    symbolTable.textContent = 'No symbols (assembly failed)';
    
    // Clear export result
    window.lastAssemblyResult = null;
  }
  
  // Update line numbers highlighting for errors
  updateLineNumberErrors(result.errors);
}

/**
 * Updates the status display with a message and visual indicator
 * 
 * Changes the status bar text and applies appropriate CSS class for
 * visual feedback (info, success, error).
 * 
 * @private
 * @param {string} message - Status message to display
 * @param {'info'|'success'|'error'} [type='info'] - Status type for styling
 * 
 * @example
 * updateStatus('Assembling...', 'info');
 * updateStatus('Success! Generated 10 bytes', 'success');
 * updateStatus('Assembly failed: 2 error(s)', 'error');
 */
function updateStatus(message, type = 'info') {
  statusDisplay.textContent = `Status: ${message}`;
  statusDisplay.className = `status status-${type}`;
}

/**
 * Updates the character counter display
 * 
 * Shows remaining characters and applies visual styling based on
 * how close to the limit the user is.
 * 
 * @private
 */
function updateCharCounter() {
  const current = sourceEditor.value.length;
  const remaining = MAX_SOURCE_LENGTH - current;
  const percent = (current / MAX_SOURCE_LENGTH) * 100;
  
  // Update counter text
  charCounter.textContent = `(${current.toLocaleString()} / ${MAX_SOURCE_LENGTH.toLocaleString()} chars)`;
  
  // Update styling based on usage
  charCounter.className = 'char-counter';
  if (percent >= 95) {
    charCounter.classList.add('char-counter-danger');
  } else if (percent >= 80) {
    charCounter.classList.add('char-counter-warning');
  }
  
  // Prevent typing beyond limit
  if (current >= MAX_SOURCE_LENGTH) {
    sourceEditor.value = sourceEditor.value.substring(0, MAX_SOURCE_LENGTH);
  }
}

/**
 * Loads an example program into the source editor
 * 
 * Populates the editor with the example's source code and clears
 * all previous assembly outputs. Updates status to indicate which
 * example was loaded.
 * 
 * @private
 * @param {Object} example - Example program object
 * @param {string} example.name - Name of the example
 * @param {string} example.source - Z80 assembly source code
 * 
 * @example
 * // Typically called by the example dropdown
 * loadExample({
 *   name: 'Add 2+2',
 *   source: '.ORG $4200\nLD A, 2\n...'
 * });
 */
function loadExample(example) {
  sourceEditor.value = example.source;
  updateCharCounter(); // Update counter after loading
  updateStatus(`Loaded: ${example.name}`, 'info');
  
  // Clear previous assembly outputs
  outputDump.textContent = '';
  symbolTable.textContent = '';
  errorsDisplay.textContent = '';
  warningsDisplay.textContent = '';
}

/**
 * UI Initialization
 * Sets up event handlers and initial state
 */

// Initialize example program dropdown
initExamplesDropdown(exampleSelect, loadExample);

// Wire up assemble button click handler
assembleBtn.addEventListener('click', assemble);

/**
 * Keyboard shortcut: Ctrl+Enter to assemble
 * Allows quick assembly without clicking the button
 */
sourceEditor.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'Enter') {
    e.preventDefault();
    assemble();
  }
});

// Character counter: update on input
sourceEditor.addEventListener('input', updateCharCounter);

// Handle paste to truncate if needed
sourceEditor.addEventListener('paste', (e) => {
  const paste = (e.clipboardData || window.clipboardData).getData('text');
  const current = sourceEditor.value;
  const selectionStart = sourceEditor.selectionStart;
  const selectionEnd = sourceEditor.selectionEnd;
  
  // Calculate new length after paste
  const newLength = current.length - (selectionEnd - selectionStart) + paste.length;
  
  if (newLength > MAX_SOURCE_LENGTH) {
    e.preventDefault();
    // Truncate paste to fit
    const available = MAX_SOURCE_LENGTH - (current.length - (selectionEnd - selectionStart));
    const truncated = paste.substring(0, available);
    const newValue = current.substring(0, selectionStart) + truncated + current.substring(selectionEnd);
    sourceEditor.value = newValue;
    sourceEditor.setSelectionRange(selectionStart + truncated.length, selectionStart + truncated.length);
    updateCharCounter();
    updateStatus(`Paste truncated to fit ${MAX_SOURCE_LENGTH} character limit`, 'info');
  } else {
    // Let default paste happen, then update counter
    setTimeout(updateCharCounter, 0);
  }
});

/**
 * Updates line numbers display
 * 
 * Generates line numbers based on current source code line count
 * and highlights error lines.
 * 
 * @private
 */
function updateLineNumbers() {
  const lines = sourceEditor.value.split('\n').length;
  const scrollTop = sourceEditor.scrollTop;
  
  let html = '';
  for (let i = 1; i <= lines; i++) {
    html += `<div class="line-number" data-line="${i}">${i}</div>`;
  }
  lineNumbers.innerHTML = html;
  lineNumbers.scrollTop = scrollTop;
}

/**
 * Updates line number highlighting for errors
 * 
 * @private
 * @param {Array<Object>} errors - Array of error objects with line numbers
 */
function updateLineNumberErrors(errors) {
  // Clear previous error highlights
  lineNumbers.querySelectorAll('.error-line').forEach(el => {
    el.classList.remove('error-line');
  });
  
  // Highlight error lines
  errors.forEach(error => {
    const lineNum = error.line || 1;
    const lineEl = lineNumbers.querySelector(`[data-line="${lineNum}"]`);
    if (lineEl) {
      lineEl.classList.add('error-line');
    }
  });
}

/**
 * Displays errors with clickable line navigation
 * 
 * @private
 * @param {Array<Object>} errors - Array of error objects
 */
function displayErrors(errors) {
  if (errors.length === 0) {
    errorsDisplay.textContent = 'No errors.';
    return;
  }
  
  // Create clickable error lines
  const errorHtml = errors.map((error, index) => {
    const line = error.line || 1;
    const col = error.column || 1;
    const message = error.message || 'Unknown error';
    return `<div class="error-line" data-error-line="${line}" data-error-col="${col}" data-error-index="${index}">Line ${line}, Col ${col}: ${escapeHtml(message)}</div>`;
  }).join('\n');
  
  errorsDisplay.innerHTML = errorHtml;
  
  // Add click handlers
  errorsDisplay.querySelectorAll('.error-line').forEach(el => {
    el.addEventListener('click', () => {
      const line = parseInt(el.dataset.errorLine);
      jumpToLine(line);
    });
  });
}

/**
 * Jumps to a specific line in the editor
 * 
 * @private
 * @param {number} line - Line number to jump to (1-based)
 */
function jumpToLine(line) {
  const lines = sourceEditor.value.split('\n');
  if (line < 1 || line > lines.length) return;
  
  // Calculate position
  let pos = 0;
  for (let i = 0; i < line - 1; i++) {
    pos += lines[i].length + 1; // +1 for newline
  }
  
  // Set cursor position
  sourceEditor.focus();
  sourceEditor.setSelectionRange(pos, pos);
  
  // Scroll into view
  sourceEditor.scrollTop = sourceEditor.scrollHeight * (line - 1) / lines.length;
  
  // Highlight briefly
  const lineEl = lineNumbers.querySelector(`[data-line="${line}"]`);
  if (lineEl) {
    lineEl.style.backgroundColor = 'rgba(255, 51, 51, 0.4)';
    setTimeout(() => {
      lineEl.style.backgroundColor = '';
    }, 1000);
  }
}

/**
 * Escapes HTML to prevent XSS
 * 
 * @private
 * @param {string} text - Text to escape
 * @returns {string} Escaped HTML
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Exports bytecode in various formats
 * 
 * @private
 */
function exportBytecode() {
  const result = window.lastAssemblyResult;
  if (!result || !result.success || result.bytes.length === 0) {
    updateStatus('No bytecode to export. Assemble first.', 'error');
    return;
  }
  
  // Create export menu
  const format = prompt('Export format:\n1. Binary (.bin)\n2. Hex dump (.hex)\n3. Intel HEX (.ihex)\n\nEnter 1, 2, or 3:');
  
  if (!format) return;
  
  let blob;
  let filename;
  let mimeType;
  
  switch (format.trim()) {
    case '1':
      // Binary
      blob = new Blob([result.bytes], { type: 'application/octet-stream' });
      filename = 'output.bin';
      mimeType = 'application/octet-stream';
      break;
      
    case '2':
      // Hex dump
      const hexDump = formatMemoryDump(result.bytes, result.startAddress);
      blob = new Blob([hexDump], { type: 'text/plain' });
      filename = 'output.hex';
      mimeType = 'text/plain';
      break;
      
    case '3':
      // Intel HEX
      const intelHex = generateIntelHex(result.bytes, result.startAddress);
      blob = new Blob([intelHex], { type: 'text/plain' });
      filename = 'output.ihex';
      mimeType = 'text/plain';
      break;
      
    default:
      updateStatus('Invalid format. Use 1, 2, or 3.', 'error');
      return;
  }
  
  // Download
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  updateStatus(`Exported ${result.bytes.length} bytes as ${filename}`, 'success');
}

/**
 * Generates Intel HEX format
 * 
 * @private
 * @param {Uint8Array} bytes - Bytecode array
 * @param {number} startAddress - Starting address
 * @returns {string} Intel HEX formatted string
 */
function generateIntelHex(bytes, startAddress) {
  let hex = '';
  const recordSize = 16;
  
  for (let i = 0; i < bytes.length; i += recordSize) {
    const recordBytes = bytes.slice(i, Math.min(i + recordSize, bytes.length));
    const address = startAddress + i;
    const count = recordBytes.length;
    
    // Calculate checksum
    let checksum = count + (address & 0xFF) + ((address >> 8) & 0xFF);
    let record = `:${count.toString(16).padStart(2, '0').toUpperCase()}${(address & 0xFFFF).toString(16).padStart(4, '0').toUpperCase()}00`;
    
    for (const byte of recordBytes) {
      const hexByte = byte.toString(16).padStart(2, '0').toUpperCase();
      record += hexByte;
      checksum += byte;
    }
    
    checksum = (~checksum + 1) & 0xFF;
    record += checksum.toString(16).padStart(2, '0').toUpperCase() + '\n';
    hex += record;
  }
  
  // End of file record
  hex += ':00000001FF\n';
  
  return hex;
}

// Wire up export button
exportBtn.addEventListener('click', exportBytecode);

// Update line numbers on input and scroll
sourceEditor.addEventListener('input', () => {
  updateLineNumbers();
  updateCharCounter();
});

sourceEditor.addEventListener('scroll', () => {
  lineNumbers.scrollTop = sourceEditor.scrollTop;
});

// Set initial status message and character counter
updateStatus('Ready', 'info');
updateCharCounter();
updateLineNumbers();

