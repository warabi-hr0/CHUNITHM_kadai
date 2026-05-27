const songGrid = document.getElementById("songGrid");
const template = document.getElementById("songCardTemplate");
const searchInput = document.getElementById("searchInput");
const difficultyFilter = document.getElementById("difficultyFilter");
const sortSelect = document.getElementById("sortSelect");
const displayModeSelect = document.getElementById("displayModeSelect");
const summary = document.getElementById("summary");

const STORAGE_KEY = "rhythmTaskScores";
const SSS_BORDER_SCORE = 1007500;

let songs = [];

function loadSavedScores() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch (error) {
    console.warn("保存済みスコアの読み込みに失敗しました。", error);
    return {};
  }
}

function saveScore(songId, score) {
  const savedScores = loadSavedScores();
  savedScores[songId] = score;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(savedScores));
}

function getRank(score) {
  return Number(score) >= SSS_BORDER_SCORE ? "SSS" : "";
}

async function init() {
  const response = await fetch("songs.json");
  const data = await response.json();
  const savedScores = loadSavedScores();

  songs = (data.songs ?? []).map(song => ({
    ...song,
    currentScore: savedScores[song.id] ?? song.currentScore ?? 0
  }));

  setupDifficultyFilter();
  render();

  searchInput.addEventListener("input", render);
  difficultyFilter.addEventListener("change", render);
  sortSelect.addEventListener("change", render);
  displayModeSelect.addEventListener("change", render);
}

function setupDifficultyFilter() {
  const difficulties = [...new Set(songs.map(song => song.difficulty))]
    .sort((a, b) => Number(b) - Number(a));

  for (const difficulty of difficulties) {
    const option = document.createElement("option");
    option.value = difficulty;
    option.textContent = difficulty;
    difficultyFilter.appendChild(option);
  }
}

function getFilteredSongs() {
  const keyword = searchInput.value.trim().toLowerCase();
  const selectedDifficulty = difficultyFilter.value;
  const displayMode = displayModeSelect.value;

  return songs
    .filter(song => {
      const matchesKeyword =
        song.scoreTitle.toLowerCase().includes(keyword) ||
        song.memo.toLowerCase().includes(keyword) ||
        song.difficulty.includes(keyword);

      const matchesDifficulty =
        selectedDifficulty === "all" || song.difficulty === selectedDifficulty;

      const matchesDisplayMode =
        displayMode === "all" || Number(song.currentScore || 0) < SSS_BORDER_SCORE;

      return matchesKeyword && matchesDifficulty && matchesDisplayMode;
    })
    .sort((a, b) => {
      switch (sortSelect.value) {
        case "title-asc":
          return a.scoreTitle.localeCompare(b.scoreTitle, "ja");
        case "score-desc":
          return b.currentScore - a.currentScore;
        case "score-asc":
          return a.currentScore - b.currentScore;
        case "difficulty-desc":
        default:
          return Number(b.difficulty) - Number(a.difficulty);
      }
    });
}

function render() {
  const filteredSongs = getFilteredSongs();
  songGrid.innerHTML = "";

  renderSummary(filteredSongs);

  if (filteredSongs.length === 0) {
    songGrid.innerHTML = '<p class="empty">該当する課題曲がありません。</p>';
    return;
  }

  for (const song of filteredSongs) {
    const card = template.content.cloneNode(true);

    const thumb = card.querySelector(".thumb");
    const fallback = card.querySelector(".thumb-fallback");

    thumb.src = song.thumbnailUrl;
    thumb.alt = `${song.scoreTitle} のサムネイル`;
    thumb.addEventListener("load", () => {
      fallback.style.display = "none";
    });
    thumb.addEventListener("error", () => {
      thumb.style.display = "none";
      fallback.style.display = "grid";
    });

    card.querySelector(".difficulty").textContent = `Lv. ${song.difficulty}`;
    card.querySelector(".song-title").textContent = song.scoreTitle;
    card.querySelector(".memo").textContent = song.memo;

    const scoreInput = card.querySelector(".score-input");
    scoreInput.value = song.currentScore;
    scoreInput.inputMode = "numeric";

    const rank = getRank(song.currentScore);
    if (rank) {
      const rankBadge = document.createElement("span");
      rankBadge.className = "rank-badge rank-sss";
      rankBadge.textContent = rank;
      card.querySelector(".song-topline").appendChild(rankBadge);
    }

    scoreInput.addEventListener("input", event => {
      const score = Number(event.target.value || 0);
      song.currentScore = score;
      saveScore(song.id, score);

      // 入力中に render() するとカードが再生成され、画面が勝手にスクロールするため、
      // ここでは集計だけ更新する。
      renderSummary(getFilteredSongs());
    });

    scoreInput.addEventListener("change", () => {
      // SSS非表示モード中だけ、入力確定後に一覧を更新する。
      // これにより、SSS到達曲は入力後に自然に一覧から消える。
      if (displayModeSelect.value === "hide-sss") {
        render();
      }
    });

    songGrid.appendChild(card);
  }
}

function renderSummary(targetSongs) {
  const total = targetSongs.length;
  const playedSongs = targetSongs.filter(song => Number(song.currentScore || 0) > 0);
  const sssCount = songs.filter(song => Number(song.currentScore || 0) >= SSS_BORDER_SCORE).length;

  const averageScore = playedSongs.length === 0
    ? 0
    : Math.round(
        playedSongs.reduce((sum, song) => sum + Number(song.currentScore || 0), 0) / playedSongs.length
      );

  const difficultyCounts = targetSongs.reduce((acc, song) => {
    acc[song.difficulty] = (acc[song.difficulty] ?? 0) + 1;
    return acc;
  }, {});

  const difficultyText = Object.entries(difficultyCounts)
    .sort((a, b) => Number(b[0]) - Number(a[0]))
    .map(([difficulty, count]) => `Lv.${difficulty}: ${count}曲`)
    .join(" / ");

  summary.innerHTML = `
    <div class="summary-pill">表示中 <strong>${total}</strong> 曲</div>
    <div class="summary-pill">プレイ済み <strong>${playedSongs.length}</strong> 曲</div>
    <div class="summary-pill">平均スコア <strong>${averageScore.toLocaleString()}</strong></div>
    <div class="summary-pill">SSS達成 <strong>${sssCount}</strong> 曲</div>
    <div class="summary-pill">${difficultyText || "難易度なし"}</div>
  `;
}

init().catch(error => {
  console.error(error);
  songGrid.innerHTML = '<p class="empty">songs.json の読み込みに失敗しました。ローカルで開く場合は、VS Code の Live Server などを使ってください。</p>';
});
