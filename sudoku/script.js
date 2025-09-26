/**
 * Sudoku game - generator, solver, validator, and UI.
 * Pure JS, no dependencies.
 */

const DIFFICULTY_REMOVALS = {
  easy: [36, 45],    // keep 45-36 clues
  medium: [30, 36],  // keep 36-30 clues
  hard: [24, 30],    // keep 30-24 clues
};

function deepCopyBoard(board) {
  return board.map(row => row.slice());
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function coordsToBox(row, col) {
  return Math.floor(row / 3) * 3 + Math.floor(col / 3);
}

class Sudoku {
  constructor() {
    this.size = 9;
    this.boxSize = 3;
  }

  isSafe(board, row, col, num) {
    for (let i = 0; i < 9; i++) {
      if (board[row][i] === num) return false;
      if (board[i][col] === num) return false;
    }
    const startRow = row - (row % 3);
    const startCol = col - (col % 3);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (board[startRow + r][startCol + c] === num) return false;
      }
    }
    return true;
  }

  findEmpty(board) {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c] === 0) return [r, c];
      }
    }
    return null;
  }

  solve(board) {
    const pos = this.findEmpty(board);
    if (!pos) return true;
    const [row, col] = pos;

    const nums = shuffle([1,2,3,4,5,6,7,8,9]);
    for (const num of nums) {
      if (this.isSafe(board, row, col, num)) {
        board[row][col] = num;
        if (this.solve(board)) return true;
        board[row][col] = 0;
      }
    }
    return false;
  }

  countSolutions(board, limit = 2) {
    // Backtracking solution counter with early exit when count >= limit
    let count = 0;
    const dfs = () => {
      if (count >= limit) return; // prune
      const pos = this.findEmpty(board);
      if (!pos) { count += 1; return; }
      const [row, col] = pos;
      for (let num = 1; num <= 9; num++) {
        if (this.isSafe(board, row, col, num)) {
          board[row][col] = num;
          dfs();
          board[row][col] = 0;
          if (count >= limit) return;
        }
      }
    };
    dfs();
    return count;
  }

  generateFullBoard() {
    const board = Array.from({ length: 9 }, () => Array(9).fill(0));

    // Start with a random first row to increase variability
    const firstRow = shuffle([1,2,3,4,5,6,7,8,9]);
    board[0] = firstRow.slice();

    // Fill remaining with solver
    this.solve(board);
    return board;
  }

  makePuzzle(difficulty = "medium") {
    const full = this.generateFullBoard();
    const puzzle = deepCopyBoard(full);

    // Determine target number of clues to keep based on difficulty range
    const [minKeep, maxKeep] = DIFFICULTY_REMOVALS[difficulty] || DIFFICULTY_REMOVALS["medium"];
    const targetKeep = Math.floor(Math.random() * (maxKeep - minKeep + 1)) + minKeep;
    const targetRemove = 81 - targetKeep;

    // Random positions
    const cells = shuffle([...Array(81).keys()]);

    let removed = 0;
    for (const idx of cells) {
      if (removed >= targetRemove) break;
      const r = Math.floor(idx / 9);
      const c = idx % 9;
      const bak = puzzle[r][c];
      puzzle[r][c] = 0;

      // Ensure uniqueness by checking solution count <= 1
      const tmp = deepCopyBoard(puzzle);
      const solutions = this.countSolutions(tmp, 2);
      if (solutions !== 1) {
        // revert removal if multiple solutions or none
        puzzle[r][c] = bak;
      } else {
        removed += 1;
      }
    }

    return { puzzle, solution: full };
  }
}

/* UI Logic */

const boardEl = document.getElementById("board");
const timerEl = document.getElementById("timer");
const movesEl = document.getElementById("moves");
const difficultyEl = document.getElementById("difficulty");
const newGameBtn = document.getElementById("newGameBtn");
const checkBtn = document.getElementById("checkBtn");
const solveBtn = document.getElementById("solveBtn");

let currentPuzzle = null;
let currentSolution = null;
let fixed = new Set();
let selectedCell = null;
let timerInterval = null;
let startTime = null;
let moves = 0;

function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const s = String(totalSeconds % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function startTimer() {
  stopTimer();
  startTime = Date.now();
  timerInterval = setInterval(() => {
    const elapsed = Date.now() - startTime;
    timerEl.textContent = formatTime(elapsed);
  }, 250);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function resetMoves() {
  moves = 0;
  movesEl.textContent = String(moves);
}

function incMoves() {
  moves += 1;
  movesEl.textContent = String(moves);
}

function createBoard() {
  boardEl.innerHTML = "";
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.row = String(r);
      cell.dataset.col = String(c);
      cell.dataset.box = String(coordsToBox(r, c));

      const input = document.createElement("input");
      input.type = "text";
      input.inputMode = "numeric";
      input.pattern = "[1-9]";
      input.maxLength = 1;
      input.autocomplete = "off";
      input.spellcheck = false;

      input.addEventListener("focus", () => selectCell(cell));
      input.addEventListener("click", () => selectCell(cell));
      input.addEventListener("keydown", (e) => {
        // Allow navigation keys
        const navKeys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab", "Backspace", "Delete"];
        if (navKeys.includes(e.key)) return;

        // Only allow 1-9
        if (!/[1-9]/.test(e.key)) {
          e.preventDefault();
        }
      });
      input.addEventListener("input", (e) => {
        const val = input.value.replace(/[^1-9]/g, "");
        input.value = val;
        handleInput(cell, val);
      });

      cell.appendChild(input);
      boardEl.appendChild(cell);
    }
  }
}

function renderPuzzle(puzzle) {
  fixed = new Set();
  const cells = boardEl.querySelectorAll(".cell");
  cells.forEach((cell, i) => {
    const r = Math.floor(i / 9);
    const c = i % 9;
    const v = puzzle[r][c];
    const input = cell.querySelector("input");
    cell.classList.remove("fixed", "error", "selected", "highlight", "box-highlight");
    input.value = v ? String(v) : "";
    input.readOnly = !!v;
    input.placeholder = v ? "" : "";
    if (v) {
      cell.classList.add("fixed");
      fixed.add(`${r},${c}`);
    }
  });
  clearHighlights();
}

function selectCell(cell) {
  clearHighlights();
  selectedCell = cell;
  cell.classList.add("selected");
  const r = Number(cell.dataset.row);
  const c = Number(cell.dataset.col);
  highlightRowColBox(r, c);
}

function clearHighlights() {
  boardEl.querySelectorAll(".cell").forEach(cell => {
    cell.classList.remove("selected", "highlight", "box-highlight");
  });
}

function highlightRowColBox(row, col) {
  const cells = boardEl.querySelectorAll(".cell");
  cells.forEach(cell => {
    const r = Number(cell.dataset.row);
    const c = Number(cell.dataset.col);
    const b = Number(cell.dataset.box);
    const selBox = coordsToBox(row, col);
    if (r === row || c === col) {
      cell.classList.add("highlight");
    }
    if (b === selBox) {
      cell.classList.add("box-highlight");
    }
  });
}

function getBoardFromInputs() {
  const board = Array.from({ length: 9 }, () => Array(9).fill(0));
  const cells = boardEl.querySelectorAll(".cell");
  cells.forEach((cell, i) => {
    const r = Math.floor(i / 9);
    const c = i % 9;
    const v = cell.querySelector("input").value;
    board[r][c] = v ? Number(v) : 0;
  });
  return board;
}

function validateConflicts() {
  // Clear previous errors
  boardEl.querySelectorAll(".cell").forEach(cell => cell.classList.remove("error"));

  const board = getBoardFromInputs();

  // For each filled cell, check conflicts in row/col/box
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = board[r][c];
      if (!val) continue;

      // Check row
      for (let cc = 0; cc < 9; cc++) {
        if (cc !== c && board[r][cc] === val) {
          markError(r, c);
          markError(r, cc);
        }
      }

      // Check column
      for (let rr = 0; rr < 9; rr++) {
        if (rr !== r && board[rr][c] === val) {
          markError(r, c);
          markError(rr, c);
        }
      }

      // Check box
      const sr = r - (r % 3);
      const sc = c - (c % 3);
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const rr = sr + dr;
          const cc = sc + dc;
          if ((rr !== r || cc !== c) && board[rr][cc] === val) {
            markError(r, c);
            markError(rr, cc);
          }
        }
      }
    }
  }
}

function markError(r, c) {
  const idx = r * 9 + c;
  const cell = boardEl.children[idx];
  cell.classList.add("error");
}

function handleInput(cell, val) {
  const r = Number(cell.dataset.row);
  const c = Number(cell.dataset.col);

  // Ignore changes to fixed cells
  if (fixed.has(`${r},${c}`)) {
    const input = cell.querySelector("input");
    input.value = currentPuzzle[r][c] ? String(currentPuzzle[r][c]) : "";
    return;
  }

  incMoves();
  validateConflicts();
}

function checkSolution() {
  const board = getBoardFromInputs();

  // If any conflicts, it's not valid
  boardEl.querySelectorAll(".cell").forEach(cell => cell.classList.remove("error"));
  validateConflicts();
  const anyError = boardEl.querySelector(".cell.error");
  if (anyError) {
    alert("There are conflicts on the board. Fix them first.");
    return;
  }

  // Compare to solution if fully filled
  const isComplete = board.every(row => row.every(v => v >= 1 && v <= 9));
  if (!isComplete) {
    alert("The board is not complete yet.");
    return;
  }

  const matches = board.every((row, r) => row.every((v, c) => v === currentSolution[r][c]));
  if (matches) {
    stopTimer();
    alert(`Correct! Completed in ${timerEl.textContent} with ${moves} moves.`);
  } else {
    alert("Some numbers are incorrect. Keep trying.");
  }
}

function solvePuzzle() {
  // Fill with solution values, keeping fixed style consistent
  const cells = boardEl.querySelectorAll(".cell");
  cells.forEach((cell, i) => {
    const r = Math.floor(i / 9);
    const c = i % 9;
    const input = cell.querySelector("input");
    input.value = String(currentSolution[r][c]);
    cell.classList.remove("error");
  });
  stopTimer();
}

function newGame() {
  const diff = difficultyEl.value;
  const sdk = new Sudoku();
  const { puzzle, solution } = sdk.makePuzzle(diff);
  currentPuzzle = puzzle;
  currentSolution = solution;
  renderPuzzle(puzzle);
  resetMoves();
  startTimer();
}

function init() {
  createBoard();
  newGame();

  newGameBtn.addEventListener("click", newGame);
  checkBtn.addEventListener("click", checkSolution);
  solveBtn.addEventListener("click", solvePuzzle);

  // Keyboard navigation between cells
  boardEl.addEventListener("keydown", (e) => {
    const keys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
    if (!keys.includes(e.key)) return;

    const active = document.activeElement;
    if (!active || active.tagName !== "INPUT") return;

    const cell = active.parentElement;
    const r = Number(cell.dataset.row);
    const c = Number(cell.dataset.col);

    let nr = r, nc = c;
    if (e.key === "ArrowUp") nr = Math.max(0, r - 1);
    if (e.key === "ArrowDown") nr = Math.max(0, Math.min(8, r + 1));
    if (e.key === "ArrowLeft") nc = Math.max(0, c - 1);
    if (e.key === "ArrowRight") nc = Math.max(0, Math.min(8, c + 1));

    const idx = nr * 9 + nc;
    const nextCell = boardEl.children[idx];
    const nextInput = nextCell.querySelector("input");
    nextInput.focus();
    e.preventDefault();
  });
}

document.addEventListener("DOMContentLoaded", init);